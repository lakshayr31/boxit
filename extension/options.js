const $ = (id) => document.getElementById(id);

function report(text, ok) {
  $('result').textContent = text;
  $('result').className = `small ${ok ? 'ok' : 'bad'}`;
  $('result').hidden = false;
}

async function load() {
  const config = await BoxitApi.getConfig();
  $('url').value = config.url;
  $('key').value = config.key;
  $('app-url').value = config.appUrl || BoxitApi.DEFAULT_APP_URL;
  if (config.url && config.key) $('save').textContent = 'Save changes';
}

$('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const config = {
    url: $('url').value.trim(),
    key: $('key').value.trim(),
    appUrl: $('app-url').value.trim() || BoxitApi.DEFAULT_APP_URL,
  };
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(config.url)) {
    report('That does not look like a web app URL. It should end in /exec.', false);
    return;
  }
  $('save').disabled = true;
  try {
    const reply = await BoxitApi.call('ping', {}, config);
    await BoxitApi.setConfig(config);
    report(`Connected to "${reply.name}". Click the Boxit icon on any page to save it.`, true);
    $('save').textContent = 'Save changes';
  } catch (err) {
    report(
      err.message === 'bad_key'
        ? 'The key does not match. Copy it again from the sheet.'
        : 'Could not reach your sheet. Check the URL and your connection.',
      false
    );
  }
  $('save').disabled = false;
});

load();
