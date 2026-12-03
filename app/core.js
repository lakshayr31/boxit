// Shared by the page and the service worker: on-phone storage, the connection to your
// Google Sheet, and the upload queue.
const Boxit = (() => {
  // Bump this with every release. The app shows it, and the worker uses it to refresh its files.
  const VERSION = '1.2.0';
  const MAX_FILE_BYTES = 20 * 1024 * 1024;

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('boxit', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('kv');
        req.result.createObjectStore('pending', { keyPath: 'id', autoIncrement: true });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function withStore(store, mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => (db.close(), resolve(req ? req.result : undefined));
      tx.onerror = tx.onabort = () => (db.close(), reject(tx.error));
    });
  }

  const kvGet = (key) => withStore('kv', 'readonly', (s) => s.get(key));
  const kvSet = (key, value) => withStore('kv', 'readwrite', (s) => s.put(value, key));
  const kvDelete = (key) => withStore('kv', 'readwrite', (s) => s.delete(key));
  const pendingAll = () => withStore('pending', 'readonly', (s) => s.getAll());
  const pendingDelete = (id) => withStore('pending', 'readwrite', (s) => s.delete(id));

  function newId() {
    return crypto.randomUUID
      ? crypto.randomUUID()
      : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  }

  /** Queue something to save. It is kept on the phone until the sheet confirms it. */
  function queue({ title, text, url, files, client_id }) {
    return withStore('pending', 'readwrite', (s) =>
      s.add({
        client_id: client_id || newId(),
        title: title || '',
        text: text || '',
        url: url || '',
        files: files || [],
        queued_at: Date.now(),
      })
    );
  }

  /** One request to the script inside your sheet. */
  async function call(action, payload = {}, config) {
    const cfg = config || (await kvGet('config'));
    if (!cfg) throw new Error('not_connected');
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

  async function toBase64(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  }

  // Tells every open Boxit window (and the worker) about an item the sheet has just confirmed.
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('boxit') : null;
  const announce = (item) => channel && channel.postMessage({ type: 'item', item });

  async function flushNow() {
    let saved = 0;
    const followUps = [];
    for (const entry of await pendingAll()) {
      try {
        if (entry.op === 'note') {
          // A note written for something that had already reached the sheet.
          await call('note', { id: entry.item_id, note: entry.note, append: true }).catch((err) => {
            if (err.message !== 'not_found') throw err;
          });
          await pendingDelete(entry.id);
          continue;
        }
        const files = [];
        for (const f of entry.files || []) {
          if (f.blob.size > MAX_FILE_BYTES) continue; // too big for the sheet's script
          files.push({ name: f.name, type: f.type, data: await toBase64(f.blob) });
        }
        if ((entry.files || []).length && !files.length) {
          await pendingDelete(entry.id);
          continue;
        }
        const result = await call('save', {
          client_id: entry.client_id,
          title: entry.title,
          text: entry.text,
          url: entry.url,
          note: entry.note || '',
          files,
        });
        await pendingDelete(entry.id);
        saved += 1;
        for (const item of result.items || []) {
          announce(item);
          if (item.kind === 'link') {
            // Title and thumbnail are looked up afterwards, so the save itself stays quick.
            followUps.push(
              call('enrich', { id: item.id })
                .then((r) => r.enriched && r.item && announce(r.item))
                .catch(() => {})
            );
          }
        }
      } catch (err) {
        if (err.message === 'bad_key' || err.message === 'not_connected') break;
        // Offline or Google is slow: leave it queued for the next try.
      }
    }
    return { sent: saved, settled: Promise.all(followUps) };
  }

  /**
   * Upload everything queued. Safe to call from the page and the worker at the same time.
   * Resolves as soon as the saves are in the sheet, with { sent, settled }; `settled` resolves
   * later, once titles and thumbnails have been looked up.
   */
  function locked(fn) {
    return typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('boxit-flush', fn)
      : fn();
  }
  const flush = () => locked(flushNow);

  /**
   * Attach a note to something you just shared. If the share is still waiting on the phone the
   * note travels with it; if it has already reached the sheet the note follows it there.
   */
  function addNote(clientId, itemId, note) {
    return locked(async () => {
      const waiting = (await pendingAll()).find((p) => !p.op && p.client_id === clientId);
      if (waiting) {
        waiting.note = note;
        await withStore('pending', 'readwrite', (s) => s.put(waiting));
      } else {
        await withStore('pending', 'readwrite', (s) =>
          s.add({ op: 'note', item_id: itemId, note, queued_at: Date.now() })
        );
      }
      return flushNow();
    });
  }

  return { version: VERSION, kvGet, kvSet, kvDelete, pendingAll, queue, call, flush, addNote, newId };
})();
