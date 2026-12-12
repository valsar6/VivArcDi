let clicks = 0;

chrome.action.onClicked.addListener(async () => {
  clicks += 1;
  await chrome.action.setBadgeText({ text: String(clicks) });
  await chrome.action.setPopup({ popup: 'popup.html' });
});

chrome.runtime.onMessageExternal.addListener((message, _sender, reply) => {
  if (message === 'arm') {
    chrome.action.setPopup({ popup: 'popup.html' }).then(() => reply(true));
    return true;
  }
  if (message !== 'reset') {
    return false;
  }
  clicks = 0;
  Promise.all([chrome.action.setPopup({ popup: '' }), chrome.action.setBadgeText({ text: '' })]).then(() => reply(true));
  return true;
});
