// Context Menu registration for right-click scanning
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'jobverify-scan-selection',
    title: 'Verify selected job text with JobVerify AI',
    contexts: ['selection']
  })
})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'jobverify-scan-selection' && info.selectionText) {
    chrome.action.openPopup()
  }
})
