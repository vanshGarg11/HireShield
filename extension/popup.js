const API_BASE = 'http://localhost:3001'
const WEB_APP_URL = 'https://hire-shield-seven.vercel.app'

async function getAuthToken() {
  return await chrome.storage.local.get('authToken').then(r => r.authToken)
}

async function saveAuthToken(token) {
  await chrome.storage.local.set({ authToken: token })
}

function showToast(message) {
  const toast = document.createElement('div')
  toast.className = 'toast'
  toast.textContent = message
  document.body.appendChild(toast)
  setTimeout(() => toast.remove(), 3000)
}

document.addEventListener('DOMContentLoaded', () => {
  const textInput = document.getElementById('job-text-input')
  const btnScan = document.getElementById('btn-scan')
  const btnGrab = document.getElementById('btn-grab-selection')
  const loadingEl = document.getElementById('scan-loading')
  const resultBox = document.getElementById('result-box')
  const stampEl = document.getElementById('verdict-stamp')
  const confEl = document.getElementById('confidence-score')
  const summaryEl = document.getElementById('result-summary')
  const flagsEl = document.getElementById('red-flags-container')
  const loginBtn = document.getElementById('login-btn')
  const authStatus = document.getElementById('auth-status')
  const authFooterStatus = document.getElementById('auth-footer-status')

  // Load any pending text captured by floating Scan button
  chrome.storage.local.get('jobverify_pending_text', (res) => {
    if (res?.jobverify_pending_text && textInput) {
      textInput.value = res.jobverify_pending_text
      chrome.storage.local.remove('jobverify_pending_text')
    }
  })

  // Check auth status on load (auto-sync if web app tab is open)
  checkAuthStatus(true)

  async function trySyncFromWebApp(silent = false) {
    try {
      const tabs = await chrome.tabs.query({
        url: ['https://hire-shield-seven.vercel.app/*', '*://localhost:5173/*', '*://127.0.0.1:5173/*']
      })

      if (tabs && tabs.length > 0) {
        const [{ result: webToken }] = await chrome.scripting.executeScript({
          target: { tabId: tabs[0].id },
          func: () => window.localStorage.getItem('token')
        })

        if (webToken) {
          await saveAuthToken(webToken)
          if (!silent) showToast('✓ Synced with HireShield Web App!')
          return webToken
        }
      }
    } catch (err) {
      if (!silent) console.warn('Auto-sync probe error:', err)
    }
    return null
  }

  async function checkAuthStatus(attemptAutoSync = false) {
    let token = await getAuthToken()
    if (!token && attemptAutoSync) {
      token = await trySyncFromWebApp(true)
    }
    const updateBadge = (el, text, cls) => {
      if (!el) return
      el.textContent = text
      el.className = cls
    }
    if (token) {
      updateBadge(authStatus, 'Connected', 'auth-status connected')
      updateBadge(authFooterStatus, 'Account Synced', 'auth-status connected')
      if (loginBtn) {
        loginBtn.textContent = 'Disconnect'
        loginBtn.style.display = 'inline-flex'
      }
    } else {
      updateBadge(authStatus, 'Ready (Guest)', 'auth-status disconnected')
      updateBadge(authFooterStatus, 'Guest Mode', 'auth-status disconnected')
      if (loginBtn) {
        loginBtn.textContent = 'Sync Web App'
        loginBtn.style.display = 'inline-flex'
      }
    }
  }

  // Handle Sync / Login button
  if (loginBtn) {
    loginBtn.addEventListener('click', async () => {
      const currentToken = await getAuthToken()
      if (currentToken) {
        await chrome.storage.local.remove('authToken')
        showToast('Logged out of extension session')
        checkAuthStatus(false)
        return
      }

      const synced = await trySyncFromWebApp(false)
      if (synced) {
        checkAuthStatus(false)
        return
      }

      showToast('Opening HireShield Web App...')
      chrome.tabs.create({ url: WEB_APP_URL })
    })
  }

  // Grab text from active browser tab
  btnGrab.addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (!tab.id) return

      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => window.getSelection().toString()
      })

      if (result && result.trim()) {
        textInput.value = result.trim()
      } else {
        alert('No text selected on current page. Highlight a job description and try again!')
      }
    } catch {
      alert('Could not access page text. Please paste the job description manually.')
    }
  })

  // Scan text
  btnScan.addEventListener('click', async () => {
    const text = textInput.value.trim()
    if (!text) {
      alert('Please paste or grab job description text first.')
      return
    }

    loadingEl.classList.remove('hidden')
    resultBox.classList.add('hidden')

    try {
      const token = await getAuthToken()
      const headers = {
        'Content-Type': 'application/json'
      }
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }

      const res = await fetch(`${API_BASE}/api/scan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          inputText: text,
          inputType: 'text',
          has_company_logo: 0,
          has_questions: 0,
          telecommuting: 0,
          salary_range_present: 0
        })
      })

      const data = await res.json()

      loadingEl.classList.add('hidden')
      resultBox.classList.remove('hidden')

      if (!res.ok) {
        throw new Error(data.error || 'Scan failed')
      }

      const verdict = data.verdict || 'safe'
      const confidence = Math.round(Number(data.confidence) || 75)
      const riskScoreRow = document.getElementById('risk-score-row')
      const aiSummaryBox = document.getElementById('ai-summary-box')
      const disclaimerEl = document.getElementById('result-disclaimer')

      const verdictLabel =
        data.verdict_label ||
        (verdict === 'risky' ? 'Likely Fake' : verdict === 'caution' ? 'Suspicious' : 'Likely Genuine')
      stampEl.textContent = verdictLabel.toUpperCase()
      stampEl.className = `verdict-stamp ${verdict}`
      confEl.textContent = `${confidence}% Confidence`

      if (riskScoreRow) {
        if (typeof data.risk_score === 'number') {
          riskScoreRow.innerHTML = `<span>Risk Score: ${Math.round(data.risk_score)}/100</span><span>${data.employer_verified ? 'Domain Checked' : 'Company Not Verified'}</span>`
          riskScoreRow.classList.remove('hidden')
        } else {
          riskScoreRow.classList.add('hidden')
        }
      }

      if (verdict === 'risky') {
        summaryEl.textContent = 'High fraud risk detected. Contains scam markers or suspicious payment/contact requests.'
      } else if (verdict === 'caution') {
        summaryEl.textContent = 'Mixed or incomplete signals found. Verify the employer independently.'
      } else if (data.employer_verified) {
        summaryEl.textContent = 'No scam triggers found and corporate domain resolved.'
      } else {
        summaryEl.textContent = 'No scam triggers found in text, but employer domain was not verified.'
      }

      if (aiSummaryBox) {
        if (data.ai_analysis && data.ai_analysis.summary) {
          aiSummaryBox.textContent = `AI Explanation: ${data.ai_analysis.summary}`
          aiSummaryBox.classList.remove('hidden')
        } else {
          aiSummaryBox.classList.add('hidden')
        }
      }

      if (disclaimerEl) {
        disclaimerEl.textContent = data.disclaimer || 'Risk estimate based on ML and heuristic signals, not proof.'
        disclaimerEl.classList.remove('hidden')
      }

      flagsEl.innerHTML = ''
      const redFlags = data.red_flags || []
      if (redFlags.length > 0) {
        redFlags.forEach(flag => {
          const pill = document.createElement('span')
          pill.className = 'flag-pill'
          pill.textContent = flag.replaceAll('_', ' ')
          flagsEl.appendChild(pill)
        })
      } else {
        const pill = document.createElement('span')
        pill.className = 'flag-pill safe'
        pill.textContent = 'No red flags detected'
        flagsEl.appendChild(pill)
      }
    } catch (err) {
      // Local heuristic fallback if server is not running
      loadingEl.classList.add('hidden')
      resultBox.classList.remove('hidden')

      const lower = text.toLowerCase()
      const riskyWords = ['western union', 'wire transfer', 'registration fee', 'cashier check', 'money order', 'telegram', 'whatsapp']
      const hits = riskyWords.filter(w => lower.includes(w))
      const isFake = hits.length > 0

      stampEl.textContent = isFake ? 'LIKELY FAKE' : 'OFFLINE CHECK (NO ML)'
      stampEl.className = `verdict-stamp ${isFake ? 'risky' : 'caution'}`
      confEl.textContent = isFake ? '85% (Offline Heuristic)' : '60% (Backend Offline)'
      summaryEl.textContent = isFake
        ? `Found ${hits.length} high-risk scam triggers in text.`
        : 'Backend offline: no obvious fee/wire triggers found, but ML & domain checks did not run.'

      const riskScoreRow = document.getElementById('risk-score-row')
      const aiSummaryBox = document.getElementById('ai-summary-box')
      const disclaimerEl = document.getElementById('result-disclaimer')
      if (riskScoreRow) riskScoreRow.classList.add('hidden')
      if (aiSummaryBox) aiSummaryBox.classList.add('hidden')
      if (disclaimerEl) disclaimerEl.classList.add('hidden')

      flagsEl.innerHTML = ''
      hits.forEach(f => {
        const pill = document.createElement('span')
        pill.className = 'flag-pill'
        pill.textContent = `Trigger: "${f}"`
        flagsEl.appendChild(pill)
      })
    }
  })
})
