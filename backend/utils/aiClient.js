/**
 * Multi-Provider Hybrid AI Client (Gemini + Groq + OpenAI)
 * Uses native fetch with strict timeouts and automatic provider failover.
 * Falls back gracefully to null so ML + Rule Engine always remain operational.
 */

const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
const DEFAULT_GROQ_MODEL = 'llama-3.1-8b-instant';
const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

let cachedGroqModel = null;

const discoverGroqModel = async (apiKey) => {
  if (cachedGroqModel) return cachedGroqModel;
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` }
    });
    if (!res.ok) return null;
    const data = await res.json();
    const ids = (data?.data || [])
      .map((m) => m?.id)
      .filter((id) => id && !/whisper|guard|tts|audio|vision|prompt-guard/i.test(id));
    const preferred =
      ids.find((id) => /llama.*70b/i.test(id)) ||
      ids.find((id) => /llama.*8b/i.test(id)) ||
      ids.find((id) => /llama|qwen|mixtral|gemma/i.test(id)) ||
      ids[0] ||
      null;
    if (preferred) {
      cachedGroqModel = preferred;
      console.log(`[AI CLIENT] Auto-selected active Groq model: ${preferred}`);
    }
    return preferred;
  } catch {
    return null;
  }
};

const getGeminiKey = () => (process.env.GEMINI_API_KEY || '').trim();
const getGroqKey = () => (process.env.GROQ_API_KEY || '').trim();
const getOpenAiKey = () => (process.env.OPENAI_API_KEY || '').trim();

const isAiEnabled = () => Boolean(getGeminiKey() || getGroqKey() || getOpenAiKey());

const getModel = () => {
  if (getGroqKey()) return (process.env.GROQ_MODEL || cachedGroqModel || DEFAULT_GROQ_MODEL).trim();
  if (getOpenAiKey() && !getGeminiKey()) return (process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL).trim();
  return (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
};

const callOpenAiCompatible = async ({
  url,
  apiKey,
  model,
  providerLabel,
  prompt,
  systemInstruction,
  temperature,
  maxOutputTokens,
  timeoutMs,
  responseMimeType
}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const messages = [];
  if (systemInstruction) {
    messages.push({ role: 'system', content: String(systemInstruction) });
  }
  messages.push({ role: 'user', content: String(prompt) });

  const body = {
    model,
    messages,
    temperature,
    max_tokens: maxOutputTokens,
    ...(responseMimeType === 'application/json' ? { response_format: { type: 'json_object' } } : {})
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(`[AI CLIENT] ${providerLabel} HTTP ${res.status}:`, errText.slice(0, 200));
      return null;
    }

    const data = await res.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch (err) {
    if (err.name === 'AbortError') {
      console.warn(`[AI CLIENT] ${providerLabel} request timed out`);
    } else {
      console.warn(`[AI CLIENT] ${providerLabel} request error:`, err.message);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
};

const callGemini = async ({
  prompt,
  systemInstruction,
  temperature,
  maxOutputTokens,
  timeoutMs,
  responseMimeType
}) => {
  const apiKey = getGeminiKey();
  if (!apiKey) return null;

  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const body = {
    contents: [{ role: 'user', parts: [{ text: String(prompt) }] }],
    generationConfig: {
      temperature,
      maxOutputTokens: Math.max(maxOutputTokens, 1200),
      ...(model.includes('2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      ...(responseMimeType ? { responseMimeType } : {})
    }
  };

  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: String(systemInstruction) }] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(`[AI CLIENT] Gemini HTTP ${res.status}:`, errText.slice(0, 200));
      return null;
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return null;
    return parts.map((p) => p?.text || '').join('').trim() || null;
  } catch (err) {
    if (err.name === 'AbortError') {
      console.warn('[AI CLIENT] Gemini request timed out');
    } else {
      console.warn('[AI CLIENT] Gemini request error:', err.message);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
};

const generateText = async ({
  prompt,
  systemInstruction = '',
  temperature = 0.25,
  maxOutputTokens = 700,
  timeoutMs = 20000,
  responseMimeType
}) => {
  if (!prompt || !isAiEnabled()) return null;

  // 1. Try Groq first if configured (ultra-fast, high availability)
  if (getGroqKey()) {
    const groqKey = getGroqKey();
    const initialModel = (process.env.GROQ_MODEL || cachedGroqModel || DEFAULT_GROQ_MODEL).trim();
    let groqOut = await callOpenAiCompatible({
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: groqKey,
      model: initialModel,
      providerLabel: 'Groq',
      prompt,
      systemInstruction,
      temperature,
      maxOutputTokens,
      timeoutMs,
      responseMimeType
    });
    if (!groqOut && !process.env.GROQ_MODEL) {
      const discovered = await discoverGroqModel(groqKey);
      if (discovered && discovered !== initialModel) {
        groqOut = await callOpenAiCompatible({
          url: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: groqKey,
          model: discovered,
          providerLabel: 'Groq',
          prompt,
          systemInstruction,
          temperature,
          maxOutputTokens,
          timeoutMs,
          responseMimeType
        });
      }
    }
    if (groqOut) return groqOut;
  }

  // 2. Try Gemini
  if (getGeminiKey()) {
    const geminiOut = await callGemini({
      prompt,
      systemInstruction,
      temperature,
      maxOutputTokens,
      timeoutMs,
      responseMimeType
    });
    if (geminiOut) return geminiOut;
  }

  // 3. Try OpenAI
  if (getOpenAiKey()) {
    const openAiOut = await callOpenAiCompatible({
      url: 'https://api.openai.com/v1/chat/completions',
      apiKey: getOpenAiKey(),
      model: (process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL).trim(),
      providerLabel: 'OpenAI',
      prompt,
      systemInstruction,
      temperature,
      maxOutputTokens,
      timeoutMs,
      responseMimeType
    });
    if (openAiOut) return openAiOut;
  }

  return null;
};

const generateJson = async (options) => {
  const raw = await generateText({
    ...options,
    responseMimeType: 'application/json'
  });
  if (!raw) return null;

  try {
    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    return JSON.parse(cleaned);
  } catch (err) {
    console.warn('[AI CLIENT] Failed to parse JSON from AI:', err.message);
    return null;
  }
};

module.exports = {
  isAiEnabled,
  getModel,
  generateText,
  generateJson
};
