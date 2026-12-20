/**
 * @OnlyCurrentDoc
 *
 * Boxit: the part that lives inside your Google Sheet.
 *
 * It receives saves from the phone app and writes them as rows in the "Saves" tab.
 * Screenshots go into a Drive folder called "Boxit uploads".
 * Agents (Claude etc.) read the sheet directly and add weekly reports to the "Reports" tab.
 *
 * One-time setup: paste this file into Extensions > Apps Script, run `setup`, then deploy as a web app.
 * Full steps are in README.md.
 */

const SAVES = 'Saves';
const REPORTS = 'Reports';
const COLS = [
  'id', 'saved_at', 'kind', 'source', 'url', 'title', 'description', 'author',
  'image_url', 'note', 'shared_text', 'file_id', 'file_type', 'file_link',
];
const REPORT_COLS = ['created_at', 'title', 'markdown'];
const MAX_CELL = 45000; // a Sheets cell holds 50,000 characters
const MAX_VIEW_BYTES = 8 * 1024 * 1024;

// ---------- setup ----------

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Boxit')
    .addItem('Set up', 'setup')
    .addItem('Show my key', 'showKey')
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  ensureSheet_(ss, SAVES, COLS);
  ensureSheet_(ss, REPORTS, REPORT_COLS);
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('KEY')) {
    props.setProperty('KEY', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  }
  if (!props.getProperty('FOLDER_ID')) {
    props.setProperty('FOLDER_ID', DriveApp.createFolder('Boxit uploads').getId());
  }
  showKey();
}

function showKey() {
  const key = PropertiesService.getScriptProperties().getProperty('KEY');
  const message = key ? 'Your Boxit key (keep it private):\n\n' + key : 'Run "Set up" first.';
  Logger.log(message);
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (err) {
    // Run from the script editor: the key is in the Execution log instead.
  }
}

function ensureSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  // Plain text everywhere, so Sheets never reinterprets a link or a date.
  sheet.getRange(1, 1, sheet.getMaxRows(), headers.length).setNumberFormat('@');
  return sheet;
}

// ---------- web app entry points ----------

function doGet() {
  return ContentService.createTextOutput('Boxit is running.');
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    const key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || typeof req.key !== 'string' || req.key !== key) {
      out = { ok: false, error: 'bad_key' };
    } else {
      out = Object.assign({ ok: true }, route_(req));
    }
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function route_(req) {
  switch (req.action) {
    case 'ping': return { name: SpreadsheetApp.getActive().getName() };
    case 'save': return save_(req);
    case 'enrich': return enrich_(req);
    case 'list': return list_(req);
    case 'note': return note_(req);
    case 'delete': return delete_(req);
    case 'file': return file_(req);
    case 'reports': return reports_();
    case 'report': return report_(req);
    default: throw new Error('unknown_action');
  }
}

// ---------- helpers ----------

function savesSheet_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(SAVES);
  if (!sheet) throw new Error('not_set_up');
  return sheet;
}

/** Text that is safe to put in a cell: trimmed, capped, and never treated as a formula. */
function cell_(value, max) {
  if (value === null || value === undefined) return '';
  let s = String(value).trim().slice(0, max || MAX_CELL);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function plain_(value) {
  if (value instanceof Date) return value.toISOString();
  return value === null || value === undefined ? '' : String(value);
}

function rowToItem_(row) {
  const item = {};
  COLS.forEach(function (col, i) { item[col] = plain_(row[i]); });
  return item;
}

function itemToRow_(item) {
  return COLS.map(function (col) { return cell_(item[col]); });
}

function allItems_() {
  const sheet = savesSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, COLS.length).getValues()
    .map(rowToItem_)
    .filter(function (item) { return item.id; });
}

function findRow_(sheet, id) {
  const last = sheet.getLastRow();
  if (last < 2 || !id) return 0;
  const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}

function extractUrl_() {
  for (let i = 0; i < arguments.length; i++) {
    const match = String(arguments[i] || '').match(/https?:\/\/[^\s<>"']+/i);
    if (match) return match[0].replace(/[),.;!?\]]+$/, '');
  }
  return '';
}

function host_(url) {
  const match = String(url).match(/^https?:\/\/([^\/?#:]+)/i);
  return match ? match[1].toLowerCase().replace(/^www\./, '') : '';
}

function detectSource_(url) {
  const host = host_(url);
  const table = [
    [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, 'youtube'],
    [/(^|\.)instagram\.com$/, 'instagram'],
    [/(^|\.)twitter\.com$|(^|\.)x\.com$/, 'x'],
    [/(^|\.)reddit\.com$|(^|\.)redd\.it$/, 'reddit'],
    [/(^|\.)linkedin\.com$|(^|\.)lnkd\.in$/, 'linkedin'],
    [/(^|\.)tiktok\.com$/, 'tiktok'],
    [/(^|\.)github\.com$/, 'github'],
    [/(^|\.)spotify\.com$/, 'spotify'],
  ];
  for (let i = 0; i < table.length; i++) if (table[i][0].test(host)) return table[i][1];
  return 'web';
}

function fallbackTitle_(url) {
  const path = String(url).replace(/^https?:\/\/[^\/?#]+/i, '').split(/[?#]/)[0];
  return (host_(url) + (path === '/' ? '' : path)).slice(0, 120);
}

function safeId_(id) {
  return /^[A-Za-z0-9-]{8,60}$/.test(String(id || '')) ? String(id) : Utilities.getUuid();
}

// ---------- save ----------

function save_(req) {
  const baseId = safeId_(req.client_id);
  const now = new Date().toISOString();
  const title = String(req.title || '').trim();
  const text = String(req.text || '').trim();
  const url = String(req.url || '').trim();
  const files = (req.files || []).filter(function (f) { return f && f.data; });
  const items = [];

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = savesSheet_();

    if (files.length) {
      const caption = [title, text, url].filter(Boolean).join('\n');
      files.forEach(function (f, i) {
        const id = files.length > 1 ? baseId + '-' + i : baseId;
        if (findRow_(sheet, id)) return; // already saved; the phone is retrying
        const type = String(f.type || 'application/octet-stream').toLowerCase();
        const blob = Utilities.newBlob(Utilities.base64Decode(f.data), type, f.name || 'shared-file');
        const file = DriveApp.getFolderById(
          PropertiesService.getScriptProperties().getProperty('FOLDER_ID')
        ).createFile(blob);
        items.push({
          id: id, saved_at: now, kind: type.indexOf('image/') === 0 ? 'image' : 'file',
          source: 'upload', title: f.name || '',
          note: i === 0 ? [String(req.note || '').trim(), caption].filter(Boolean).join('\n') : '',
          file_id: file.getId(), file_type: type, file_link: file.getUrl(),
        });
      });
    } else if (!findRow_(sheet, baseId)) {
      const link = extractUrl_(url, text, title);
      if (link) {
        const leftover = text && text !== link ? text.replace(link, '').trim() : '';
        items.push({
          id: baseId, saved_at: now, kind: 'link', source: detectSource_(link), url: link,
          title: title && title !== link ? title.slice(0, 300) : fallbackTitle_(link),
          description: leftover.length > 3 ? leftover.slice(0, 600) : '',
          note: String(req.note || ''),
          shared_text: [title, text, url].filter(Boolean).join('\n').slice(0, 4000),
        });
      } else if (req.note || text || title) {
        const body = [text || title, String(req.note || '').trim()].filter(Boolean).join('\n\n');
        items.push({
          id: baseId, saved_at: now, kind: 'note', source: 'note',
          title: title && title !== body ? title.slice(0, 300) : '',
          note: body.slice(0, 8000),
        });
      }
    }

    if (items.length) {
      const rows = items.map(itemToRow_);
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, COLS.length).setValues(rows);
    }
  } finally {
    lock.releaseLock();
  }
  return { saved: items.length, items: items.map(function (i) { return rowToItem_(itemToRow_(i)); }) };
}

// ---------- link previews (title, description, thumbnail) ----------

function decode_(s) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (_, d) { return String.fromCodePoint(Number(d)); })
    .replace(/&([a-z]+);/gi, function (m, n) { return named[n.toLowerCase()] || m; });
}

function meta_(html, key) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (let i = 0; i < tags.length; i++) {
    const name = tags[i].match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i);
    if (!name || name[1].toLowerCase() !== key) continue;
    const content = tags[i].match(/\bcontent\s*=\s*"([^"]*)"|\bcontent\s*=\s*'([^']*)'/i);
    const value = content && (content[1] || content[2]);
    if (value) return decode_(value).replace(/\s+/g, ' ').trim();
  }
  return '';
}

// Some sites answer a robot with their sign-in page instead of the post. Instagram does this
// on and off. A sign-in page must never be stored as if it were the post.
function isWall_(found) {
  if (!found) return true;
  const title = String(found.title || '').trim();
  return /^(log ?in|sign ?up|sign in)\b[^a-z]*(instagram|facebook|threads)?$/i.test(title) ||
    /^(instagram|facebook)$/i.test(title) ||
    /^welcome back to instagram/i.test(String(found.description || '')) ||
    /static\.cdninstagram\.com\/rsrc\.php/.test(String(found.image_url || ''));
}

function readPage_(url) {
  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  const type = String(res.getHeaders()['Content-Type'] || '');
  if (res.getResponseCode() !== 200 || type.indexOf('html') === -1) return '';
  return res.getContentText().slice(0, 600000);
}

function fromMeta_(html) {
  if (!html) return null;
  const titleTag = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  let image = meta_(html, 'og:image') || meta_(html, 'twitter:image');
  if (image.indexOf('//') === 0) image = 'https:' + image;
  return {
    title: meta_(html, 'og:title') || meta_(html, 'twitter:title') ||
      (titleTag ? decode_(titleTag[1]).replace(/\s+/g, ' ').trim() : ''),
    description: meta_(html, 'og:description') || meta_(html, 'description'),
    author: meta_(html, 'author') || meta_(html, 'og:site_name'),
    image_url: /^https:\/\//i.test(image) ? image : '',
  };
}

function text_(html) {
  return decode_(String(html).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}

// Instagram's "embed" page is the one it gives other websites to show a post. It usually
// opens without signing in, and carries the picture, who posted it and the caption.
function fromInstagramEmbed_(html) {
  if (!html) return null;
  const img = html.match(/<img\b[^>]*class="[^"]*EmbeddedMediaImage[^"]*"[^>]*>/i);
  const src = img && img[0].match(/\bsrc="([^"]+)"/i);
  const user = html.match(/class="[^"]*\bUsername\b[^"]*"[^>]*>([\s\S]*?)<\/(?:a|span)>/i) ||
    html.match(/class="[^"]*CaptionUsername[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
  const captionBlock = html.match(/<div class="Caption"[^>]*>([\s\S]*?)<div class="CaptionComments"/i) ||
    html.match(/<div class="Caption"[^>]*>([\s\S]*?)<\/div>/i);
  const author = user ? text_(user[1]) : '';
  let caption = captionBlock ? text_(captionBlock[1]) : '';
  if (author && caption.indexOf(author) === 0) caption = caption.slice(author.length).trim();
  const image = src ? decode_(src[1]) : '';
  if (!image && !caption) return null;
  return {
    title: author ? author + ' on Instagram: "' + caption.slice(0, 200) + '"' : '',
    description: caption,
    author: 'Instagram',
    image_url: /^https:\/\//i.test(image) ? image : '',
  };
}

function lookUp_(url, source) {
  if (source === 'youtube') {
    const res = UrlFetchApp.fetch(
      'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url),
      { muteHttpExceptions: true, followRedirects: true }
    );
    if (res.getResponseCode() === 200) {
      const data = JSON.parse(res.getContentText());
      return { title: data.title, author: data.author_name, image_url: data.thumbnail_url };
    }
  }
  if (source === 'instagram') {
    // Drop the tracking part of the link, try the post, then the embed page.
    const post = String(url).match(/^https?:\/\/[^\/]+\/(?:[^\/]+\/)?(p|reel|reels|tv)\/([\w-]+)/i);
    const clean = post ? 'https://www.instagram.com/' + post[1].replace('reels', 'reel') + '/' + post[2] + '/' : url;
    let found = null;
    try { found = fromMeta_(readPage_(clean)); } catch (err) { found = null; }
    if (!isWall_(found) && found.image_url) return found;
    if (post) {
      try {
        const embedded = fromInstagramEmbed_(readPage_(clean + 'embed/captioned/'));
        if (embedded && !isWall_(embedded)) return embedded;
      } catch (err) { /* fall through */ }
    }
    return isWall_(found) ? null : found;
  }
  const found = fromMeta_(readPage_(url));
  return isWall_(found) ? null : found;
}

// Instagram's picture links stop working after a few days, so keep our own copy in Drive.
function keepPicture_(imageUrl, id) {
  try {
    const res = UrlFetchApp.fetch(imageUrl, { muteHttpExceptions: true, followRedirects: true });
    if (res.getResponseCode() !== 200) return null;
    const blob = res.getBlob();
    const type = String(blob.getContentType() || '').toLowerCase();
    if (type.indexOf('image/') !== 0 || blob.getBytes().length > MAX_VIEW_BYTES) return null;
    blob.setName('preview-' + id);
    const file = DriveApp.getFolderById(
      PropertiesService.getScriptProperties().getProperty('FOLDER_ID')
    ).createFile(blob);
    return { file_id: file.getId(), file_type: type };
  } catch (err) {
    return null;
  }
}

function enrich_(req) {
  const sheet = savesSheet_();
  let row = findRow_(sheet, req.id);
  if (!row) return { enriched: false };
  let item = rowToItem_(sheet.getRange(row, 1, 1, COLS.length).getValues()[0]);
  if (item.kind !== 'link' || !item.url) return { enriched: false };

  let found = null;
  try {
    found = lookUp_(item.url, item.source);
  } catch (err) {
    found = null; // the site refused or timed out; the link is saved either way
  }
  const wasWall = isWall_({ title: item.title, description: item.description, image_url: item.image_url });
  if (!found && !wasWall) return { enriched: false };

  let kept = null;
  if (found && found.image_url && item.source === 'instagram' && !item.file_id) {
    kept = keepPicture_(found.image_url, safeId_(req.id));
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    row = findRow_(sheet, req.id); // rows may have moved while we were fetching
    if (!row) return { enriched: false };
    item = rowToItem_(sheet.getRange(row, 1, 1, COLS.length).getValues()[0]);
    if (wasWall) {
      // An earlier try stored the sign-in page. Wipe that, whatever happens next.
      item.title = fallbackTitle_(item.url);
      item.description = '';
      item.author = '';
      item.image_url = '';
    }
    if (found) {
      if (found.title) item.title = found.title.slice(0, 300);
      if (found.description) item.description = found.description.slice(0, 600);
      if (found.author) item.author = found.author.slice(0, 120);
      if (found.image_url) item.image_url = found.image_url.slice(0, 2000);
      if (kept) {
        item.file_id = kept.file_id;
        item.file_type = kept.file_type;
      }
    }
    sheet.getRange(row, 1, 1, COLS.length).setValues([itemToRow_(item)]);
  } finally {
    lock.releaseLock();
  }
  return { enriched: Boolean(found), item: item };
}

// ---------- read, edit, delete ----------

function list_(req) {
  let items = allItems_();
  if (req.since) items = items.filter(function (i) { return i.saved_at >= req.since; });
  items.sort(function (a, b) { return a.saved_at < b.saved_at ? 1 : a.saved_at > b.saved_at ? -1 : 0; });
  const limit = Math.min(Math.max(Number(req.limit) || 500, 1), 2000);
  return { items: items.slice(0, limit) };
}

function note_(req) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = savesSheet_();
    const row = findRow_(sheet, req.id);
    if (!row) throw new Error('not_found');
    const range = sheet.getRange(row, COLS.indexOf('note') + 1);
    let note = String(req.note || '').trim();
    // A note added right after sharing is added to what is there, never written over it.
    if (req.append) {
      const existing = plain_(range.getValue()).trim();
      // The phone sends a note again if it never heard back, so the same note must not land twice.
      const already = existing === note || existing.slice(-(note.length + 2)) === '\n\n' + note;
      if (existing && note && !already) note = existing + '\n\n' + note;
      else if (existing) note = existing;
    }
    range.setValue(cell_(note, 8000));
  } finally {
    lock.releaseLock();
  }
  return {};
}

function delete_(req) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = savesSheet_();
    const row = findRow_(sheet, req.id);
    if (!row) throw new Error('not_found');
    const fileId = plain_(sheet.getRange(row, COLS.indexOf('file_id') + 1).getValue());
    sheet.deleteRow(row);
    if (fileId) {
      try { DriveApp.getFileById(fileId).setTrashed(true); } catch (err) { /* already gone */ }
    }
  } finally {
    lock.releaseLock();
  }
  return {};
}

/** Sends one saved screenshot back to the phone app. Only files this app stored can be read. */
function file_(req) {
  const known = allItems_().some(function (i) { return i.file_id && i.file_id === req.file_id; });
  if (!known) throw new Error('not_found');
  const blob = DriveApp.getFileById(req.file_id).getBlob();
  const bytes = blob.getBytes();
  if (bytes.length > MAX_VIEW_BYTES) throw new Error('too_large');
  return { type: blob.getContentType(), data: Utilities.base64Encode(bytes) };
}

// ---------- reports (written by your agent, straight into the Reports tab) ----------

function reportRows_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(REPORTS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, REPORT_COLS.length).getValues()
    .map(function (row, i) {
      return {
        id: i + 2, created_at: plain_(row[0]), title: plain_(row[1]), markdown: plain_(row[2]),
      };
    })
    .filter(function (r) { return r.title || r.markdown; });
}

function reports_() {
  return {
    reports: reportRows_().reverse().map(function (r) {
      return { id: r.id, created_at: r.created_at, title: r.title };
    }),
  };
}

function report_(req) {
  const report = reportRows_().filter(function (r) { return r.id === Number(req.id); })[0];
  if (!report) throw new Error('not_found');
  return { report: report };
}
