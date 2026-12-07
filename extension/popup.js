// The popup saves the page the moment it opens, then offers a note, a screenshot and Undo.
const $ = (id) => document.getElementById(id);
const ask = (message) => chrome.runtime.sendMessage(message);

const MESSAGES = {
  bad_key: 'Your sheet did not accept the key. Check it in Settings.',
  not_connected: 'Boxit is not connected to your sheet yet.',
};
const explain = (error) => MESSAGES[error] || 'Could not reach your sheet. Check your connection and try again.';

function setStatus(text, state) {
  $('status').textContent = text;
  $('status').className = `status ${state || ''}`.trim();
}

function showProblem(text) {
  $('problem').textContent = text;
  $('problem').hidden = !text;
}

async function start() {
  const config = await BoxitApi.getConfig();
  $('open-app').href = config.appUrl || BoxitApi.DEFAULT_APP_URL;

  if (!config.url || !config.key) {
    $('connect').hidden = false;
    $('connect-button').addEventListener('click', () => chrome.runtime.openOptionsPage());
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !BoxitApi.isWebPage(tab.url)) {
    $('blocked').hidden = false;
    return;
  }

  $('saver').hidden = false;
  $('page-title').textContent = tab.title || tab.url;
  $('page-host').textContent = new URL(tab.url).hostname.replace(/^www\./, '');

  const saved = await ask({ type: 'save-page', url: tab.url, title: tab.title });
  if (!saved || !saved.ok) {
    setStatus('Not saved', 'failed');
    showProblem(explain(saved && saved.error));
    return;
  }
  let pageId = saved.id;
  setStatus('Saved', 'done');
  for (const id of ['note', 'note-button', 'shot', 'undo']) $(id).disabled = false;
  $('note').focus();

  $('note-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const note = $('note').value.trim();
    if (!note || !pageId) return;
    $('note-button').disabled = true;
    const result = await ask({ type: 'note', id: pageId, note });
    if (result && result.ok) {
      $('note').value = '';
      setStatus('Saved with your note', 'done');
      showProblem('');
    } else {
      showProblem(explain(result && result.error));
    }
    $('note-button').disabled = false;
  });

  $('shot').addEventListener('click', async () => {
    $('shot').disabled = true;
    $('shot').textContent = 'Saving screenshot…';
    const result = await ask({ type: 'screenshot', url: tab.url, title: tab.title });
    $('shot').textContent = result && result.ok ? 'Screenshot saved' : 'Save a screenshot too';
    $('shot').disabled = Boolean(result && result.ok);
    showProblem(result && result.ok ? '' : explain(result && result.error));
  });

  $('undo').addEventListener('click', async () => {
    if (!pageId) return;
    $('undo').disabled = true;
    const result = await ask({ type: 'undo', id: pageId });
    if (result && result.ok) {
      pageId = null;
      setStatus('Removed', '');
      for (const id of ['note', 'note-button']) $(id).disabled = true;
    } else {
      $('undo').disabled = false;
      showProblem(explain(result && result.error));
    }
  });
}

start();
