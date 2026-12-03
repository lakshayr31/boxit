// Service worker: receives what Android's share menu sends, and keeps the app opening offline.
importScripts('core.js');

const SHELL = `boxit-shell-${Boxit.version}`;
const SHELL_FILES = [
  './', 'index.html', 'tokens.css', 'styles.css', 'fonts/bricolage-grotesque.woff2', 'fonts/instrument-sans.woff2', 'core.js', 'app.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    // 'reload' skips the browser's own cache, so a new version never installs stale files.
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(SHELL_FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('boxit-shell-') && k !== SHELL).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function receiveShare(event) {
  try {
    const form = await event.request.formData();
    const files = form
      .getAll('media')
      .filter((f) => typeof f !== 'string' && f.size > 0)
      .map((f) => ({ name: f.name, type: f.type, blob: f }));
    const clientId = Boxit.newId();
    await Boxit.queue({
      client_id: clientId,
      title: form.get('title'),
      text: form.get('text'),
      url: form.get('url'),
      files,
    });
    // Upload straight away, even if you switch back to the other app immediately.
    event.waitUntil(Boxit.flush().then((r) => r.settled).catch(() => {}));
    if (self.registration.sync) self.registration.sync.register('boxit-flush').catch(() => {});
    return Response.redirect(`./?shared=1&id=${clientId}&n=${files.length}`, 303);
  } catch {
    return Response.redirect('./?shared=0', 303);
  }
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.method === 'POST' && url.pathname.endsWith('/share')) {
    event.respondWith(receiveShare(event));
    return;
  }

  if (event.request.method === 'GET') {
    // Open instantly from the copy on the phone, and refresh that copy in the background.
    // An update to the app therefore shows up the second time you open it.
    event.respondWith(
      caches.open(SHELL).then(async (cache) => {
        const cached = await cache.match(event.request, { ignoreSearch: true });
        const fresh = fetch(event.request.url, { cache: 'no-cache' })
          .then((res) => {
            if (res.ok) cache.put(event.request.url.split('?')[0], res.clone()).catch(() => {});
            return res;
          })
          .catch(() => null);
        if (cached) {
          event.waitUntil(fresh);
          return cached;
        }
        return (await fresh) || Response.error();
      })
    );
  }
});

// Android wakes the worker when the connection comes back.
self.addEventListener('sync', (event) => {
  if (event.tag === 'boxit-flush') event.waitUntil(Boxit.flush().then((r) => r.settled));
});
