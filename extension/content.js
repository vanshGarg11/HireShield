// JobVerify Content Script
// In-page analysis and helper tools on job boards

console.log('[JobVerify AI] Extension content script active on job portal.')

// Auto-detect job description on page load
function extractJobText() {
  const selectors = [
    // LinkedIn
    '.description__text',
    '.show-more-less-html__markup',
    '.jobs-description__content',
    '.jobs-box__html-content',
    // Indeed
    '#jobDescriptionText',
    '.jobsearch-jobDescriptionText',
    // Glassdoor
    '.jobDescriptionContent',
    '.desc',
    // Naukri
    '.job-desc',
    '.jd-sec',
    '.job-description',
    // Generic
    '[data-testid="job-description"]',
    '.job-description',
    '.description',
    '.job-desc'
  ]

  for (const selector of selectors) {
    const el = document.querySelector(selector)
    if (el && el.innerText && el.innerText.trim().length > 50) {
      return el.innerText.trim()
    }
  }
  return null
}

// Inject floating scan button on job pages
function injectScanButton() {
  if (document.getElementById('jobverify-float-btn')) return

  const btn = document.createElement('button')
  btn.id = 'jobverify-float-btn'
  btn.innerHTML = '🛡️ Scan with HireShield'
  btn.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 999999;
    padding: 10px 16px;
    background: linear-gradient(135deg, #4f46e5, #7c3aed);
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(79, 70, 229, 0.4);
    transition: all 0.2s;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  `
  btn.addEventListener('mouseenter', () => btn.style.transform = 'scale(1.05)')
  btn.addEventListener('mouseleave', () => btn.style.transform = 'scale(1)')

  btn.addEventListener('click', () => {
    const text = extractJobText()
    if (text) {
      // Store text and open popup
      chrome.storage.local.set({ jobverify_pending_text: text }, () => {
        chrome.runtime.sendMessage({ action: 'open_popup_with_text', text })
      })
    } else {
      alert('Could not auto-detect job description. Please select text manually and use the extension popup.')
    }
  })

  document.body.appendChild(btn)
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'get_page_text') {
    const text = extractJobText()
    sendResponse({ text: text || '' })
  }
})

// Initialize on page load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(injectScanButton, 1500)
  })
} else {
  setTimeout(injectScanButton, 1500)
}

// Also try on navigation (SPA navigation)
let lastUrl = location.href
new MutationObserver(() => {
  const url = location.href
  if (url !== lastUrl) {
    lastUrl = url
    setTimeout(injectScanButton, 1500)
  }
}).observe(document, { subtree: true, childList: true })

console.log('[JobVerify AI] Content script initialized.')