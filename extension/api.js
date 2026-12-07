// Talks to the script inside your Boxit Google Sheet. Shared by the popup, the settings
// page and the background worker.
const BoxitApi = (() => {
  // Where the Boxit app lives, for the "Open Boxit" link. Change it in Settings.
  const DEFAULT_APP_URL = 'https://lakshayr31.github.io/boxit/app/';

  const getConfig = () => chrome.storage.local.get({ url: '', key: '', appUrl: DEFAULT_APP_URL });
  const setConfig = (config) => chrome.storage.local.set(config);

  async function call(action, payload = {}, config) {
    const cfg = config || (await getConfig());
    if (!cfg.url || !cfg.key) throw new Error('not_connected');
    // A plain-text body keeps this a "simple" request, which Apps Script requires.
    const res = await fetch(cfg.url, {
      method: 'POST',
      body: JSON.stringify({ key: cfg.key, action, ...payload }),
      redirect: 'follow',
    });
    if (!res.ok) throw new Error('http_' + res.status);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'failed');
    return data;
  }

  const isWebPage = (url) => /^https?:\/\//i.test(url || '');

  /** Save a link. Resolves once the row is in the sheet. */
  async function saveLink({ url, title, note }) {
    if (!isWebPage(url)) throw new Error('not_a_web_page');
    const id = crypto.randomUUID();
    await call('save', { client_id: id, url, title: title || '', note: note || '' });
    return id;
  }

  /** Title, description and thumbnail are looked up after the save, so saving stays quick. */
  const enrich = (id) => call('enrich', { id }).catch(() => {});

  /** Save a picture (a PNG data URL) as a screenshot, with the page it came from as the caption. */
  async function saveScreenshot({ dataUrl, title, url }) {
    const id = crypto.randomUUID();
    const name = ((title || 'Screenshot').replace(/[^\w \-]+/g, '').trim().slice(0, 60) || 'Screenshot') + '.png';
    await call('save', {
      client_id: id,
      title: title || '',
      url: url || '',
      files: [{ name, type: 'image/png', data: dataUrl.split(',')[1] }],
    });
    return id;
  }

  const addNote = (id, note) => call('note', { id, note, append: true });
  const remove = (id) => call('delete', { id });

  return { DEFAULT_APP_URL, getConfig, setConfig, call, isWebPage, saveLink, enrich, saveScreenshot, addNote, remove };
})();
