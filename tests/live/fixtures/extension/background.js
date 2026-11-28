let clicks = 0;

chrome.action.onClicked.addListener(async () => {
  clicks += 1;
  await chrome.action.setBadgeText({ text: String(clicks) });
  await chrome.action.setPopup({ popup: 'popup.html' });
});
