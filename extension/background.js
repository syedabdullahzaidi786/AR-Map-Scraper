// Clicking the extension action opens the side panel.
chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch(function (error) { console.error(error); });
