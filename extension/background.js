// Chrome only adds content scripts to pages opened after the extension loads.
// After an install or update, also run them in the tabs that are already open,
// so new features and garlands show up without reloading every page.
chrome.runtime.onInstalled.addListener(async () => {
  for (const { matches, js } of chrome.runtime.getManifest().content_scripts) {
    const tabs = await chrome.tabs.query({ url: matches, discarded: false });
    for (const tab of tabs) {
      chrome.scripting
        .executeScript({ target: { tabId: tab.id }, files: js })
        .catch(() => {}); // pages Chrome protects, such as the Web Store
    }
  }
});
