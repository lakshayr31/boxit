// Service worker: receives what Android's share menu sends, and keeps the app opening offline.
importScripts('core.js');

const SHELL = 'boxit-shell-v3';
const SHELL_FILES = [
  './', 'index.html', 'tokens.css', 'styles.css', 'fonts/bricolage-grotesque.woff2', 'fonts/instrument-sans.woff2', 'core.js', 'app.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then((cache) => cache.addAll(SHELL_FILES)).then(() => self.skipWaiting())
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
    event.waitUntil(Boxit.flush().catch(() => {}));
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
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || Response.error()))
    );
  }
});

// Android wakes the worker when the connection comes back.
self.addEventListener('sync', (event) => {
  if (event.tag === 'boxit-flush') event.waitUntil(Boxit.flush());
});
