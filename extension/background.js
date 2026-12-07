// Background worker: does the saving, so a save finishes even if the popup is closed straight
// away, and handles the right-click menu and the keyboard shortcut.
importScripts('api.js');

const MENUS = [
  { id: 'boxit-page', title: 'Save this page to Boxit', contexts: ['page'] },
  { id: 'boxit-link', title: 'Save this link to Boxit', contexts: ['link'] },
  { id: 'boxit-selection', title: 'Save the selected text to Boxit', contexts: ['selection'] },
];

chrome.runtime.onInstalled.addListener((details) => {
  chrome.contextMenus.removeAll(() => MENUS.forEach((menu) => chrome.contextMenus.create(menu)));
  if (details.reason === 'install') chrome.runtime.openOptionsPage();
});

// A tick or a "!" on the toolbar button, for saves made without opening the popup.
async function flash(ok) {
  await chrome.action.setBadgeBackgroundColor({ color: ok ? '#17804f' : '#d93a3f' });
  await chrome.action.setBadgeText({ text: ok ? '✓' : '!' });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2500);
}

async function quickSave(what) {
  try {
    const id = await BoxitApi.saveLink(what);
    await flash(true);
    await BoxitApi.enrich(id);
  } catch (err) {
    await flash(false);
    if (err.message === 'not_connected') chrome.runtime.openOptionsPage();
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'boxit-link') {
    quickSave({ url: info.linkUrl, title: '' });
  } else if (info.menuItemId === 'boxit-selection') {
    const quote = (info.selectionText || '').trim().slice(0, 4000);
    quickSave({ url: info.pageUrl || (tab && tab.url), title: tab && tab.title, note: quote ? `“${quote}”` : '' });
  } else {
    quickSave({ url: (tab && tab.url) || info.pageUrl, title: tab && tab.title });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'save-page') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) quickSave({ url: tab.url, title: tab.title });
});

// Requests from the popup.
const HANDLERS = {
  async 'save-page'({ url, title }) {
    const id = await BoxitApi.saveLink({ url, title });
    BoxitApi.enrich(id); // keeps running after the reply
    return { id };
  },
  async screenshot({ url, title }) {
    const dataUrl = await chrome.tabs.captureVisibleTab({ format: 'png' });
    return { id: await BoxitApi.saveScreenshot({ dataUrl, title, url }) };
  },
  async note({ id, note }) {
    await BoxitApi.addNote(id, note);
    return {};
  },
  async undo({ id }) {
    await BoxitApi.remove(id);
    return {};
  },
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handler = message && HANDLERS[message.type];
  if (!handler) return false;
  handler(message)
    .then((result) => sendResponse({ ok: true, ...result }))
    .catch((err) => sendResponse({ ok: false, error: err.message || 'failed' }));
  return true; // the reply comes later
});
