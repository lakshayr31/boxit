// Boxit front end. No framework, no build step. Your Google Sheet is the database.

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of [].concat(children)) if (child) node.append(child);
  return node;
};

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- icons (one consistent 24px line set) ----------

const ICONS = {
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM20 20l-3.6-3.6',
  plus: 'M12 5v14M5 12h14',
  saved: 'M7 4h10a1 1 0 0 1 1 1v15l-6-4l-6 4V5a1 1 0 0 1 1-1z',
  report: 'M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h4',
  pencil: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  open: 'M14 5h5v5M19 5l-8 8M11 7H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  next: 'M9 6l6 6l-6 6',
  back: 'M15 6l-6 6l6 6',
  clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z',
};
const SOLID_ICONS = {
  flame: 'M12.4 2.2c.5 3.4 4.8 5.6 4.8 10.6a5.2 5.2 0 0 1-10.4 0c0-2.1.9-3.7 2.2-4.9.1 1.5.8 2.5 1.8 2.8-.4-3 .3-6 1.6-8.5z',
  play: 'M9.5 7.5v9l7.5-4.5z',
  more: 'M5 10.2a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 0 0 0-3.6zM12 10.2a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 0 0 0-3.6zM19 10.2a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 0 0 0-3.6z',
};

function icon(name, className = '') {
  const solid = name in SOLID_ICONS;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `icon ${solid ? 'solid' : ''} ${className}`.trim());
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', solid ? SOLID_ICONS[name] : ICONS[name]);
  svg.append(path);
  return svg;
}

// ---------- toast, sheets, confetti ----------

let toastTimer;
function toast(message, hold = 2600, tick = false) {
  const node = $('toast');
  node.replaceChildren(tick ? icon('check') : '', message);
  node.hidden = true;
  void node.offsetWidth; // restart the entrance animation
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (node.hidden = true), hold);
}

function hideAnimated(node) {
  if (node.hidden) return;
  if (reducedMotion) {
    node.hidden = true;
    return;
  }
  node.classList.add('closing');
  setTimeout(() => {
    node.hidden = true;
    node.classList.remove('closing');
  }, 220);
}

let modalSheet = null;
function openSheet(sheet, { modal = true } = {}) {
  sheet.classList.remove('closing');
  sheet.hidden = false;
  if (modal) {
    modalSheet = sheet;
    $('scrim').classList.remove('closing');
    $('scrim').hidden = false;
  }
}
function closeSheet(sheet) {
  hideAnimated(sheet);
  if (modalSheet === sheet) {
    modalSheet = null;
    hideAnimated($('scrim'));
  }
}
$('scrim').addEventListener('click', () => modalSheet && closeSheet(modalSheet));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && modalSheet) closeSheet(modalSheet);
});

function confetti() {
  if (reducedMotion) return;
  const colours = ['var(--spark)', 'var(--primary)', 'var(--text)'];
  const box = $('confetti');
  const pieces = Array.from({ length: 28 }, (_, i) => {
    const piece = document.createElement('i');
    const angle = (i / 28) * Math.PI * 2;
    const distance = 120 + Math.random() * 160;
    piece.style.background = colours[i % colours.length];
    piece.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    piece.style.setProperty('--dy', `${Math.sin(angle) * distance + 140}px`);
    piece.style.setProperty('--rot', `${Math.random() * 720 - 360}deg`);
    piece.style.animationDelay = `${Math.random() * 90}ms`;
    return piece;
  });
  box.replaceChildren(...pieces);
  setTimeout(() => box.replaceChildren(), 1500);
}

// ---------- connecting this phone to the sheet ----------

function showConnect() {
  $('app').hidden = true;
  $('connect').hidden = false;
  $('connect-version').textContent = `Boxit v${Boxit.version}`;
  document.body.classList.add('connecting');
}

$('connect-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const error = $('connect-error');
  const button = event.target.querySelector('button');
  error.hidden = true;
  const config = { url: $('connect-url').value.trim(), key: $('connect-key').value.trim() };
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(config.url) && location.hostname !== 'localhost') {
    error.textContent = 'That does not look like a web app URL. It should end in /exec.';
    error.hidden = false;
    return;
  }
  button.disabled = true;
  button.textContent = 'Connecting…';
  try {
    await Boxit.call('ping', {}, config);
  } catch (err) {
    error.textContent =
      err.message === 'bad_key'
        ? 'The key does not match. Copy it again from the sheet (Boxit menu → Show my key).'
        : 'Could not reach your sheet. Check the URL, and that the web app is deployed for "Anyone".';
    error.hidden = false;
    button.disabled = false;
    button.textContent = 'Connect';
    return;
  }
  await Boxit.kvSet('config', config);
  location.reload();
});

async function disconnect() {
  await Boxit.kvDelete('config');
  await Boxit.kvDelete('feed');
  location.reload();
}

// ---------- streaks, the week, and stamps ----------

const dayKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shiftDay = (d, by) => {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + by);
  return copy;
};

function computeStats(items) {
  const perDay = new Map();
  const dated = [];
  for (const item of items) {
    const date = new Date(item.saved_at);
    if (isNaN(date)) continue;
    const key = dayKey(date);
    perDay.set(key, (perDay.get(key) || 0) + 1);
    dated.push({ key, source: item.source });
  }

  const today = new Date();
  const todayKey = dayKey(today);
  const savedToday = perDay.has(todayKey);

  // A streak survives until the end of today, so yesterday still counts before you save.
  let streak = 0;
  let cursor = savedToday ? today : shiftDay(today, -1);
  while (perDay.has(dayKey(cursor))) {
    streak += 1;
    cursor = shiftDay(cursor, -1);
  }

  let best = 0;
  let run = 0;
  let previous = null;
  for (const key of [...perDay.keys()].sort()) {
    const date = new Date(`${key}T00:00:00`);
    run = previous && Math.round((date - previous) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }

  const monday = shiftDay(today, -((today.getDay() + 6) % 7));
  const week = [];
  const weekKeys = new Set();
  let weekCount = 0;
  for (let i = 0; i < 7; i++) {
    const date = shiftDay(monday, i);
    const key = dayKey(date);
    const count = perDay.get(key) || 0;
    weekKeys.add(key);
    weekCount += count;
    week.push({
      name: date.toLocaleDateString(undefined, { weekday: 'narrow' }),
      fullName: date.toLocaleDateString(undefined, { weekday: 'long' }),
      count,
      today: key === todayKey,
      future: key > todayKey,
    });
  }
  const weekSources = new Set(dated.filter((d) => weekKeys.has(d.key)).map((d) => d.source)).size;

  return {
    total: items.length, streak, savedToday, best, week, weekCount, weekSources,
    todayCount: perDay.get(todayKey) || 0,
  };
}

const STAMPS = [
  { id: 'first', mark: '1', name: 'First save', need: 'Save one thing', test: (s) => s.total >= 1 },
  { id: 'ten', mark: '10', name: 'Ten saved', need: 'Save 10 things', test: (s) => s.total >= 10 },
  { id: 'fifty', mark: '50', name: 'Fifty saved', need: 'Save 50 things', test: (s) => s.total >= 50 },
  { id: 'hundred', mark: '100', name: 'A hundred saved', need: 'Save 100 things', test: (s) => s.total >= 100 },
  { id: 'streak3', mark: '3d', name: '3-day streak', need: 'Save 3 days running', test: (s) => s.best >= 3 },
  { id: 'streak7', mark: '7d', name: '7-day streak', need: 'Save 7 days running', test: (s) => s.best >= 7 },
  { id: 'streak30', mark: '30d', name: '30-day streak', need: 'Save 30 days running', test: (s) => s.best >= 30 },
  { id: 'mix', mark: '×4', name: 'Wide net', need: '4 sources in one week', test: (s) => s.weekSources >= 4 },
];

let earned = null; // ids of stamps already awarded; null until loaded from the phone
let stats = computeStats([]);
let lastTodayCount = null;

async function updateProgress({ celebrate }) {
  stats = computeStats(state.items);
  if (earned === null) earned = new Set((await Boxit.kvGet('earned')) || []);

  const fresh = STAMPS.filter((s) => s.test(stats) && !earned.has(s.id));
  if (fresh.length) {
    fresh.forEach((s) => earned.add(s.id));
    await Boxit.kvSet('earned', [...earned]);
    if (celebrate) {
      confetti();
      toast(`New stamp: ${fresh[fresh.length - 1].name}`, 3800);
    }
  }

  const grew = lastTodayCount !== null && stats.todayCount > lastTodayCount;
  lastTodayCount = stats.todayCount;
  renderWeek(grew);
  renderStreak(grew);
}

function renderStreak(pop) {
  const pill = $('streak');
  pill.className = `streak-pill ${stats.streak > 0 ? 'lit' : ''} ${pop ? 'pop' : ''}`.trim();
  pill.setAttribute(
    'aria-label',
    stats.streak > 0 ? `${stats.streak}-day streak. Show your progress.` : 'No streak yet. Show your progress.'
  );
  pill.replaceChildren(icon('flame'), String(stats.streak));
}

function renderWeek(pop) {
  const n = stats.weekCount;
  const headline = n === 0 ? 'Nothing saved yet this week' : `${n} saved this week`;
  let sub;
  if (stats.streak >= 2 && stats.savedToday) sub = `${stats.streak}-day streak. Today is stamped.`;
  else if (stats.streak >= 1 && !stats.savedToday) sub = `${stats.streak}-day streak. Save something today to keep it.`;
  else if (stats.savedToday) sub = 'Today is stamped. Save tomorrow to start a streak.';
  else sub = "Share something to fill today's stamp.";

  $('week').setAttribute('aria-label', `${headline}. ${sub} Show your progress.`);
  $('week').replaceChildren(
    el('span', { class: 'week-headline', text: headline }),
    el('span', { class: 'week-sub', text: sub }),
    el(
      'span',
      { class: 'week-days' },
      stats.week.map((day) =>
        el(
          'span',
          {
            class: ['week-day', day.count && 'done', day.today && 'today', day.future && 'future', day.today && pop && 'pop']
              .filter(Boolean)
              .join(' '),
          },
          [el('span', { text: day.name }), el('span', { class: 'stamp', text: day.count ? String(day.count) : '' })]
        )
      )
    )
  );
}

function openProgress() {
  const sheet = $('progress');
  const days = (n) => (n === 1 ? 'day' : 'days');
  sheet.replaceChildren(
    el('div', { class: 'sheet-head' }, [
      el('h2', { text: 'Your box so far' }),
      el('button', { class: 'btn btn-quiet', type: 'button', 'aria-label': 'Close', onclick: () => closeSheet(sheet) }, [icon('close')]),
    ]),
    el('div', { class: 'stats' }, [
      el('div', { class: 'stat' }, [el('b', { text: String(stats.total) }), el('span', { text: 'saved in all' })]),
      el('div', { class: 'stat' }, [el('b', { text: String(stats.streak) }), el('span', { text: `${days(stats.streak)}, current streak` })]),
      el('div', { class: 'stat' }, [el('b', { text: String(stats.best) }), el('span', { text: `${days(stats.best)}, longest streak` })]),
    ]),
    el('h2', { text: 'Stamps' }),
    el(
      'div',
      { class: 'badges' },
      STAMPS.map((stamp) => {
        const has = earned && earned.has(stamp.id);
        return el('div', { class: `badge ${has ? 'earned' : ''}`.trim() }, [
          el('div', { class: 'badge-mark', text: stamp.mark }),
          el('span', { text: has ? stamp.name : stamp.need }),
        ]);
      })
    )
  );
  openSheet(sheet);
}

$('week').addEventListener('click', openProgress);
$('streak').addEventListener('click', openProgress);

// ---------- feed ----------

const FILTERS = [
  { label: 'All', test: () => true },
  { label: 'YouTube', test: (i) => i.source === 'youtube' },
  { label: 'Instagram', test: (i) => i.source === 'instagram' },
  { label: 'Web', test: (i) => i.source === 'web' },
  { label: 'Screenshots', test: (i) => i.kind === 'image' },
  { label: 'Notes', test: (i) => i.kind === 'note' },
];

const SOURCE_NAMES = {
  youtube: 'YouTube', instagram: 'Instagram', x: 'X', reddit: 'Reddit', linkedin: 'LinkedIn',
  tiktok: 'TikTok', github: 'GitHub', spotify: 'Spotify', upload: 'Screenshot', note: 'Note',
};

const state = { items: [], pending: [], filter: 0, query: '', loaded: false, detailId: null, feedScroll: 0 };
const fresh = new Map(); // items the sheet confirmed moments ago: id -> { item, at }
const pendingBlobs = new Map(); // screenshots still uploading: id -> image data
const justSaved = new Set(); // ids that should land with the save animation, once

// ---------- instant feedback: show a save before the sheet has confirmed it ----------

function pendingToItems(entry) {
  if (entry.op) return [];
  const at = new Date(entry.queued_at || Date.now()).toISOString();
  const files = entry.files || [];
  if (files.length) {
    const caption = [entry.note, entry.title, entry.text, entry.url].filter(Boolean).join('\n');
    return files.map((f, i) => ({
      id: files.length > 1 ? `${entry.client_id}-${i}` : entry.client_id,
      saved_at: at, kind: (f.type || '').startsWith('image/') ? 'image' : 'file', source: 'upload',
      title: f.name || '', note: i === 0 ? caption : '', pending: true, blob: f.blob,
    }));
  }
  const match = [entry.url, entry.text, entry.title]
    .map((v) => String(v || '').match(/https?:\/\/[^\s<>"']+/i))
    .find(Boolean);
  if (match) {
    const url = match[0].replace(/[),.;!?\]]+$/, '');
    let host = '';
    let path = '';
    try {
      const parsed = new URL(url);
      host = parsed.hostname.replace(/^www\./, '');
      path = parsed.pathname === '/' ? '' : parsed.pathname;
    } catch {
      /* keep the raw link */
    }
    const source = /(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(host)
      ? 'youtube'
      : /(^|\.)instagram\.com$/.test(host) ? 'instagram' : 'web';
    return [{
      id: entry.client_id, saved_at: at, kind: 'link', source, url,
      title: entry.title && entry.title !== url ? entry.title : (host + path).slice(0, 120) || url,
      note: entry.note || '', pending: true,
    }];
  }
  const body = [entry.text || entry.title, entry.note].filter(Boolean).join('\n\n');
  return body
    ? [{ id: entry.client_id, saved_at: at, kind: 'note', source: 'note', note: body, pending: true }]
    : [];
}

async function refreshPending() {
  const entries = await Boxit.pendingAll().catch(() => []);
  state.pending = entries.flatMap(pendingToItems);
  for (const item of state.pending) if (item.blob) pendingBlobs.set(item.id, item.blob);
}

// The worker or this page announces each item the moment the sheet confirms it.
async function onConfirmed(item) {
  fresh.set(item.id, { item, at: Date.now() });
  // Keep showing the screenshot we already have instead of downloading it back from Drive.
  if (item.file_id && pendingBlobs.has(item.id)) {
    try {
      const cache = await caches.open('boxit-files');
      await cache.put(`./_file/${encodeURIComponent(item.file_id)}`, new Response(pendingBlobs.get(item.id)));
    } catch {
      /* it will be fetched from Drive instead */
    }
    pendingBlobs.delete(item.id);
  }
  const index = state.items.findIndex((i) => i.id === item.id);
  if (index >= 0) state.items[index] = item;
  else state.items.unshift(item);
  state.pending = state.pending.filter((p) => p.id !== item.id);
  Boxit.kvSet('feed', state.items);
  renderFeed();
  updateProgress({ celebrate: true });
}

if (typeof BroadcastChannel !== 'undefined') {
  new BroadcastChannel('boxit').addEventListener('message', (event) => {
    if (event.data && event.data.type === 'item' && event.data.item) onConfirmed(event.data.item);
  });
}

function renderChips() {
  $('chips').replaceChildren(
    ...FILTERS.map((filter, index) =>
      el('button', {
        class: 'chip',
        type: 'button',
        'aria-pressed': String(index === state.filter),
        text: filter.label,
        onclick: () => {
          state.filter = index;
          renderChips();
          renderFeed();
        },
      })
    )
  );
}

// On a wide screen a few saves per day would leave the grid mostly empty, so group by week.
const wideScreen = window.matchMedia('(min-width: 900px)');

function weekLabel(date) {
  const monday = (d) => {
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
    return m;
  };
  const weeksAgo = Math.round((monday(new Date()) - monday(date)) / (7 * 24 * 3600 * 1000));
  if (weeksAgo <= 0) return 'This week';
  if (weeksAgo === 1) return 'Last week';
  return `Week of ${monday(date).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`;
}

function dayLabel(date) {
  const start = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((start(new Date()) - start(date)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    weekday: 'long', day: 'numeric', month: 'long',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
}

function sourceLabel(item) {
  if (item.kind === 'file') return 'File';
  if (SOURCE_NAMES[item.source]) return SOURCE_NAMES[item.source];
  try {
    return new URL(item.url).hostname.replace(/^www\./, '');
  } catch {
    return 'Link';
  }
}

const safeLink = (url) => (/^https?:\/\//i.test(url || '') ? url : null);

// Screenshots live in your Drive. Fetch each once, then keep a copy on the phone.
// So are the pictures of Instagram posts, because Instagram's own picture links expire.
async function loadScreenshot(img, fileId) {
  try {
    const cache = await caches.open('boxit-files');
    const cacheKey = `./_file/${encodeURIComponent(fileId)}`;
    let res = await cache.match(cacheKey);
    if (!res) {
      const { type, data } = await Boxit.call('file', { file_id: fileId });
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      res = new Response(new Blob([bytes], { type }));
      await cache.put(cacheKey, res.clone());
    }
    img.src = URL.createObjectURL(await res.blob());
  } catch {
    img.dispatchEvent(new Event('error'));
    img.remove();
  }
}

const lazyShots = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      lazyShots.unobserve(entry.target);
      loadScreenshot(entry.target, entry.target.dataset.file);
    }
  },
  { rootMargin: '400px' }
);

// What to print large on a card that has no picture to show.
function posterWord(item) {
  if (item.kind === 'file') return (item.title || '').split('.').pop().toUpperCase().slice(0, 5) || 'File';
  if (item.source === 'instagram') return /\/reels?\//.test(item.url || '') ? 'Reel' : 'Post';
  if (item.source === 'reddit') return 'r/';
  if (item.source === 'x') return 'Post';
  try {
    return new URL(item.url).hostname.replace(/^www\./, '');
  } catch {
    return sourceLabel(item);
  }
}

// Some sites hand a robot their sign-in page instead of the post.
const isSignInPage = (item) =>
  /^(log ?in|sign ?up|sign in)\b[^a-z]*(instagram|facebook|threads)?$/i.test((item.title || '').trim()) ||
  /^welcome back to instagram/i.test(item.description || '');

// Clean wording for the screen. Social sites put the author and the whole caption into the
// page title ('Name on Instagram: "caption…"'); split that up, and keep any title short.
function present(item) {
  let title = (item.title || '').trim();
  let author = (item.author || '').trim();
  let description = (item.description || '').trim();

  // No preview yet (or a sign-in page was stored in its place): say what it is, plainly.
  if (isSignInPage(item) || (item.source === 'instagram' && /^instagram\.com\//.test(title))) {
    if (isSignInPage(item)) description = '';
    title = item.source === 'instagram' ? `Instagram ${posterWord(item).toLowerCase()}` : '';
    author = '';
  }

  // "1,204 likes, 33 comments - name on December 1, 2026: "caption"" -> caption
  description = description.replace(/^[\d.,KkMm]+ likes?, [\d.,KkMm]+ comments? - .*?: /, '').replace(/^["“]|["”]\.?$/g, '');

  const social = title.match(/^(.{1,80}?) on (Instagram|X|Twitter|Threads|TikTok|LinkedIn|Facebook): ["“]([\s\S]*?)["”]?$/);
  if (social) {
    author = social[1].trim();
    if (social[3].trim().length > description.length) description = social[3].trim();
    title = `${item.source === 'instagram' ? posterWord(item) : 'Post'} by ${author}`;
  } else if (title.length > 110) {
    if (!description) description = title;
    const cut = title.slice(0, 90);
    title = cut.slice(0, Math.max(cut.lastIndexOf(' '), 40)).replace(/[\s,;:.\-–]+$/, '') + '…';
  }
  // A site name repeated as the author adds nothing next to the platform pill.
  if (author.toLowerCase() === sourceLabel(item).toLowerCase() || (author && title.includes(author))) author = '';
  return { title, author, description };
}

function card(item) {
  const when = new Date(item.saved_at);
  const shown = present(item);
  const openUrl = safeLink(item.url) || safeLink(item.file_link);
  const node = el('article', { class: `card card--${item.kind}` });
  if (justSaved.has(item.id)) {
    justSaved.delete(item.id);
    node.classList.add('is-new');
  }
  if (item.pending) node.classList.add('pending');

  const timeText = item.pending
    ? 'Saving…'
    : isNaN(when) ? ''
    : wideScreen.matches
      ? when.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
      : when.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const actions = el('div', { class: 'actions', hidden: true });
  const moreButton = el(
    'button',
    { class: 'more', type: 'button', 'aria-label': 'More actions', 'aria-expanded': 'false' },
    [icon('more')]
  );
  moreButton.addEventListener('click', () => {
    actions.hidden = !actions.hidden;
    moreButton.setAttribute('aria-expanded', String(!actions.hidden));
  });

  // One tap anywhere on the card opens the full view of the save.
  const opener = item.pending
    ? ''
    : el('button', {
        class: 'card-open', type: 'button',
        'aria-label': `Open details: ${shown.title || item.note || sourceLabel(item)}`.slice(0, 120),
        onclick: () => openDetail(item),
      });

  if (item.kind === 'note') {
    // Your own words: no picture, just the text on marigold.
    node.append(opener);
    if (item.title) node.append(el('h3', { class: 'title note-title', text: item.title }));
    node.append(
      el('p', { class: 'note plain', text: item.note || '' }),
      el('div', { class: 'note-meta' }, [
        el('span', { class: 'grow', text: 'Note' }),
        el('span', { class: item.pending ? 'saving' : '', text: timeText }),
        !item.pending && moreButton,
      ])
    );
  } else {
    // The picture fills the card; title and details sit on it over a black fade.
    const poster = el('div', { class: `poster ${item.source}` });
    const noPicture = () => {
      poster.classList.add('no-image');
      poster.querySelector('.poster-img')?.remove();
      poster.querySelector('.scrim-image')?.remove();
    };
    let picture = null;
    if (item.kind === 'image' && item.pending && item.blob) {
      picture = el('img', { class: 'poster-img shot', alt: 'Screenshot', src: URL.createObjectURL(item.blob) });
    } else if (item.kind === 'image' && item.file_id) {
      picture = el('img', { class: 'poster-img shot', alt: 'Screenshot', 'data-file': item.file_id });
      lazyShots.observe(picture);
    } else if (item.kind === 'link' && item.file_id) {
      picture = el('img', { class: 'poster-img', alt: '', 'data-file': item.file_id });
      picture.addEventListener('error', noPicture);
      lazyShots.observe(picture);
    } else if (item.kind === 'link' && safeLink(item.image_url)) {
      picture = el('img', {
        class: 'poster-img', src: item.image_url, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer',
      });
      picture.addEventListener('error', noPicture);
    }
    if (picture) poster.append(picture, el('div', { class: 'scrim-image' }));
    else poster.classList.add('no-image');

    const titleText = item.kind === 'image' ? '' : shown.title || 'Untitled';
    poster.append(
      opener,
      el('span', { class: 'poster-big', 'aria-hidden': 'true', text: posterWord(item) }),
      item.source === 'youtube' && picture ? icon('play', 'play') : '',
      el('span', { class: `pill ${item.source}` }, [el('span', { text: sourceLabel(item) })]),
      !item.pending && moreButton,
      el('div', { class: 'poster-text' }, [
        titleText && el('h3', { class: 'title', text: titleText }),
        el('p', { class: 'sub' }, [
          shown.author && el('span', { class: 'by', text: shown.author }),
          el('span', { class: item.pending ? 'saving' : '', text: timeText }),
        ]),
      ])
    );
    node.append(poster);
    if (item.note) node.append(el('p', { class: 'note', text: item.note }));
  }

  if (item.pending) return node; // actions appear once the sheet has it

  const editor = el('div', { class: 'note-edit', hidden: true });
  const deleteButton = el('button', { class: 'act danger', type: 'button', 'aria-label': 'Delete' }, [icon('trash'), 'Delete']);
  let armTimer;
  const disarm = () => {
    deleteButton.classList.remove('armed');
    deleteButton.replaceChildren(icon('trash'), 'Delete');
  };
  deleteButton.addEventListener('click', async () => {
    if (!deleteButton.classList.contains('armed')) {
      deleteButton.classList.add('armed');
      deleteButton.replaceChildren(icon('trash'), 'Tap again to delete');
      armTimer = setTimeout(disarm, 3000);
      return;
    }
    clearTimeout(armTimer);
    deleteButton.disabled = true;
    try {
      await Boxit.call('delete', { id: item.id });
      state.items = state.items.filter((i) => i.id !== item.id);
      fresh.delete(item.id);
      Boxit.kvSet('feed', state.items);
      node.classList.add('leaving');
      setTimeout(() => node.remove(), reducedMotion ? 0 : 220);
      updateProgress({ celebrate: false });
      toast('Deleted');
    } catch {
      deleteButton.disabled = false;
      disarm();
      toast('Could not delete that');
    }
  });

  actions.append(
    openUrl
      ? el('a', { class: 'act open', href: openUrl, target: '_blank', rel: 'noopener noreferrer' }, [icon('open'), 'Open'])
      : '',
    el('button', { class: 'act', type: 'button', onclick: () => openEditor(editor, item) }, [
      icon('pencil'),
      item.kind === 'note' ? 'Edit' : item.note ? 'Edit note' : 'Add note',
    ]),
    deleteButton
  );
  node.append(actions, editor);
  return node;
}

function openEditor(editor, item) {
  if (!editor.hidden) {
    editor.hidden = true;
    return;
  }
  const area = el('textarea', { class: 'field', 'aria-label': 'Note', placeholder: 'Why did this catch your eye?' });
  area.value = item.note || '';
  const save = el('button', { class: 'btn btn-primary', type: 'button', text: 'Save note' });
  save.addEventListener('click', async () => {
    save.disabled = true;
    try {
      await Boxit.call('note', { id: item.id, note: area.value });
      item.note = area.value.trim();
      Boxit.kvSet('feed', state.items);
      renderFeed();
      if (state.detailId === item.id) renderDetail(item);
      toast('Note saved', 2200, true);
    } catch {
      save.disabled = false;
      toast('Could not save the note');
    }
  });
  editor.replaceChildren(
    area,
    el('div', { class: 'row' }, [
      el('button', { class: 'btn btn-outline', type: 'button', text: 'Cancel', onclick: () => (editor.hidden = true) }),
      save,
    ])
  );
  editor.hidden = false;
  area.focus();
}

function renderFeed() {
  const feed = $('feed');
  const known = new Set(state.items.map((i) => i.id));
  const all = state.pending.filter((p) => !known.has(p.id)).concat(state.items);
  if (!state.loaded && !all.length) {
    feed.replaceChildren(...[0, 1, 2].map(() => el('div', { class: 'skeleton' })));
    return;
  }

  const query = state.query.toLowerCase();
  const items = all.filter(
    (item) =>
      FILTERS[state.filter].test(item) &&
      (!query ||
        [item.title, item.description, item.note, item.url, item.shared_text, item.author].some((v) =>
          (v || '').toLowerCase().includes(query)
        ))
  );

  const nodes = [];
  if (!items.length) {
    const filtered = state.filter !== 0 || query;
    nodes.push(
      el('div', { class: 'empty' }, [
        el('div', { class: 'empty-stamp' }, [icon(filtered ? 'search' : 'plus')]),
        el('h2', { text: filtered ? 'Nothing matches' : 'Nothing saved yet' }),
        el('p', {
          text: filtered
            ? 'Try another filter or a different word.'
            : 'In any app, tap Share and choose Boxit. It lands here.',
        }),
      ])
    );
  }
  let lastDay = '';
  for (const item of items) {
    const date = new Date(item.saved_at);
    const day = isNaN(date) ? 'Earlier' : wideScreen.matches ? weekLabel(date) : dayLabel(date);
    if (day !== lastDay) {
      nodes.push(el('h2', { class: 'day', text: day }));
      lastDay = day;
    }
    nodes.push(card(item));
  }
  nodes.push(
    el('div', { class: 'foot' }, [
      el('button', { class: 'btn btn-quiet', type: 'button', text: wideScreen.matches ? 'Disconnect this computer' : 'Disconnect this phone', onclick: disconnect }),
      el('p', { class: 'version', text: `Boxit v${Boxit.version}` }),
    ])
  );
  feed.replaceChildren(...nodes);
}

// A note that was sent twice by a retry shows once.
function tidyNote(note) {
  const parts = String(note || '').split('\n\n');
  return parts.filter((part, i) => i === 0 || part.trim() !== parts[i - 1].trim()).join('\n\n');
}

wideScreen.addEventListener('change', () => renderFeed());

async function refreshFeed({ celebrate = false } = {}) {
  try {
    const { items } = await Boxit.call('list', { limit: 1000 });
    // A list that was already on its way must not undo something confirmed in the meantime.
    for (const [id, entry] of fresh) {
      if (Date.now() - entry.at > 120000) {
        fresh.delete(id);
        continue;
      }
      const index = items.findIndex((i) => i.id === id);
      if (index >= 0) items[index] = entry.item;
      else items.unshift(entry.item);
    }
    for (const item of items) item.note = tidyNote(item.note);
    state.items = items;
    Boxit.kvSet('feed', items);
    // The first sync on a phone may bring in months of saves. Award those stamps quietly.
    if (!(await Boxit.kvGet('synced'))) {
      celebrate = false;
      await Boxit.kvSet('synced', true);
    }
  } catch (err) {
    if (err.message === 'bad_key') toast('Your sheet no longer accepts this key. Reconnect.', 5000);
    else if (!state.items.length) toast('Could not reach your sheet.', 4000);
  }
  state.loaded = true;
  renderFeed();
  await updateProgress({ celebrate });
  repairPreviews();
}

// Instagram turns the preview lookup away about half the time. Quietly ask again for the
// saves that still have no preview: a few per visit, spaced out, and not forever.
const REPAIR = { perVisit: 4, gapMs: 20 * 60 * 1000, maxTries: 10, maxAgeMs: 90 * 24 * 3600 * 1000 };
let repairing = false;

function needsPreview(item) {
  if (item.kind !== 'link' || item.pending || !item.url) return false;
  if (Date.now() - new Date(item.saved_at).getTime() > REPAIR.maxAgeMs) return false;
  if (isSignInPage(item)) return true;
  if (item.source === 'instagram') return !item.file_id; // its own picture links expire
  return !item.image_url && /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(item.title || '') && !/\s/.test(item.title || '');
}

async function repairPreviews() {
  if (repairing || !navigator.onLine) return;
  repairing = true;
  try {
    const log = (await Boxit.kvGet('repair')) || {};
    const due = state.items
      .filter(needsPreview)
      .filter((i) => !log[i.id] || (log[i.id].n < REPAIR.maxTries && Date.now() - log[i.id].at > REPAIR.gapMs))
      .slice(0, REPAIR.perVisit);
    for (const item of due) {
      log[item.id] = { n: ((log[item.id] || {}).n || 0) + 1, at: Date.now() };
      await Boxit.kvSet('repair', log);
      const result = await Boxit.call('enrich', { id: item.id }).catch(() => null);
      if (!result || !result.item) continue;
      const index = state.items.findIndex((i) => i.id === item.id);
      if (index < 0) continue;
      state.items[index] = result.item;
      Boxit.kvSet('feed', state.items);
      renderFeed();
    }
  } finally {
    repairing = false;
  }
}

// ---------- the full view of one save ----------

function youtubeId(url) {
  try {
    const u = new URL(url);
    const fromPath = u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/);
    const id = u.hostname === 'youtu.be' ? u.pathname.slice(1).split('/')[0] : fromPath ? fromPath[1] : u.searchParams.get('v');
    return /^[\w-]{6,20}$/.test(id || '') ? id : null;
  } catch {
    return null;
  }
}

// Instagram lets other sites show a public post in a frame. It loads straight from this
// phone, so it works even when the preview lookup was turned away.
function instagramEmbed(item) {
  if (item.source !== 'instagram') return null;
  const post = String(item.url || '').match(/^https?:\/\/[^/]+\/(?:[^/]+\/)?(p|reel|reels|tv)\/([\w-]+)/i);
  if (!post) return null;
  const kind = post[1].toLowerCase() === 'reels' ? 'reel' : post[1].toLowerCase();
  return `https://www.instagram.com/${kind}/${post[2]}/embed/${present(item).description ? '' : 'captioned/'}`;
}

function instagramFrame(item, src) {
  const frame = el('iframe', {
    class: 'detail-embed', title: present(item).title || 'Instagram post', allowfullscreen: true,
    allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
    referrerpolicy: 'strict-origin-when-cross-origin', scrolling: 'no', src,
  });
  // The frame reports its own height once it has laid itself out.
  const onMessage = (event) => {
    if (event.origin !== 'https://www.instagram.com' || event.source !== frame.contentWindow) return;
    if (!frame.isConnected) return window.removeEventListener('message', onMessage);
    try {
      const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      const height = Number(data && data.type === 'MEASURE' && data.details && data.details.height);
      if (height > 100 && height < 4000) frame.style.height = `${Math.ceil(height)}px`;
    } catch {
      /* not a size message */
    }
  };
  window.addEventListener('message', onMessage);
  return frame;
}

// Text that came along with the share and is not already shown somewhere else on the screen.
function sharedExtra(item) {
  const clean = present(item);
  const shown = [item.url, item.title, item.description, item.note, clean.title, clean.description].map((v) => (v || '').trim());
  const lines = (item.shared_text || '')
    .split('\n')
    .map((line) => line.replace(item.url || '\u0000', '').trim())
    .filter((line) => line && !shown.includes(line));
  return lines.join('\n');
}

function renderDetail(item) {
  const view = $('detail');
  const when = new Date(item.saved_at);
  const openUrl = safeLink(item.url) || safeLink(item.file_link);
  const nodes = [
    el('div', { class: 'detail-head' }, [
      el('button', { class: 'btn btn-outline', type: 'button', onclick: () => history.back() }, [icon('back'), 'Saved']),
    ]),
  ];

  // The thing itself: whole screenshot, whole preview image, or the video.
  const videoId = item.source === 'youtube' ? youtubeId(item.url) : null;
  if (item.kind === 'image' && item.file_id) {
    const img = el('img', { class: 'detail-shot', alt: 'Screenshot' });
    loadScreenshot(img, item.file_id);
    nodes.push(el('figure', { class: 'detail-media' }, [img]));
  } else if (instagramEmbed(item) && !item.file_id && !safeLink(item.image_url)) {
    // No picture was found for this one, so show the post itself.
    nodes.push(el('figure', { class: 'detail-media is-embed' }, [instagramFrame(item, instagramEmbed(item))]));
  } else if (item.file_id || safeLink(item.image_url)) {
    const figure = el('figure', { class: `detail-media ${videoId ? 'is-video' : ''}` });
    const img = item.file_id
      ? el('img', { class: 'detail-img', alt: '' })
      : el('img', { class: 'detail-img', src: item.image_url, alt: '', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => figure.remove());
    if (item.file_id) loadScreenshot(img, item.file_id);
    figure.append(img);
    if (videoId) {
      const playButton = el('button', { class: 'detail-play', type: 'button', 'aria-label': 'Play video here' }, [icon('play')]);
      playButton.addEventListener('click', () => {
        figure.replaceChildren(
          el('iframe', {
            class: 'detail-video', title: item.title || 'Video', allowfullscreen: true,
            allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
            referrerpolicy: 'strict-origin-when-cross-origin',
            src: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1`,
          })
        );
      });
      figure.append(playButton);
    } else if (instagramEmbed(item)) {
      const playButton = el('button', { class: 'detail-play', type: 'button', 'aria-label': 'Show the post here' }, [icon('play')]);
      playButton.addEventListener('click', () => {
        figure.classList.add('is-embed');
        figure.replaceChildren(instagramFrame(item, instagramEmbed(item)));
      });
      // If the picture cannot load, fall back to the post itself instead of an empty space.
      img.addEventListener('error', () => {
        const fallback = el('figure', { class: 'detail-media is-embed' }, [instagramFrame(item, instagramEmbed(item))]);
        $('detail').querySelector('.detail-head')?.after(fallback);
      });
      figure.append(playButton);
    }
    nodes.push(figure);
  }

  nodes.push(
    el('div', { class: 'detail-meta' }, [
      el('span', { class: `pill ${item.source}` }, [el('span', { text: sourceLabel(item) })]),
      !isNaN(when) &&
        el('time', {
          text: when.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }),
        }),
    ])
  );

  const shown = present(item);
  if (item.kind !== 'image' && shown.title) nodes.push(el('h1', { class: 'detail-title', text: shown.title }));
  if (shown.author) nodes.push(el('p', { class: 'detail-by', text: shown.author }));
  if (item.kind === 'link' && openUrl) {
    let shownUrl = item.url;
    try {
      const u = new URL(item.url);
      shownUrl = (u.hostname.replace(/^www\./, '') + (u.pathname === '/' ? '' : u.pathname)).slice(0, 80);
    } catch {
      /* show it as it is */
    }
    nodes.push(el('a', { class: 'detail-link', href: openUrl, target: '_blank', rel: 'noopener noreferrer', text: shownUrl }));
  }

  if (item.kind !== 'note' && shown.description) {
    const text = el('p', { class: 'detail-text', text: shown.description });
    nodes.push(el('h2', { class: 'detail-label', text: 'Description' }), text);
    // Long captions start folded so the note and buttons stay within reach.
    if (shown.description.length > 320) {
      text.classList.add('clamped');
      const toggle = el('button', { class: 'act detail-more', type: 'button', text: 'Show more' });
      toggle.addEventListener('click', () => {
        const folded = text.classList.toggle('clamped');
        toggle.textContent = folded ? 'Show more' : 'Show less';
      });
      nodes.push(toggle);
    }
  }

  const editor = el('div', { class: 'note-edit detail-editor', hidden: true });
  const hasNote = Boolean(item.note);
  nodes.push(
    el('div', { class: 'detail-label-row' }, [
      el('h2', { class: 'detail-label', text: 'Note' }),
      el('button', { class: 'act', type: 'button', onclick: () => openEditor(editor, item) }, [
        icon('pencil'), hasNote ? 'Edit' : 'Add',
      ]),
    ]),
    hasNote ? el('p', { class: 'note detail-note', text: item.note }) : '',
    editor
  );

  const extra = sharedExtra(item);
  if (extra) nodes.push(el('h2', { class: 'detail-label', text: 'Caption' }), el('p', { class: 'detail-text', text: extra }));

  const deleteButton = el('button', { class: 'btn btn-outline detail-delete', type: 'button' }, [icon('trash'), 'Delete']);
  let armTimer;
  deleteButton.addEventListener('click', async () => {
    if (!deleteButton.classList.contains('armed')) {
      deleteButton.classList.add('armed');
      deleteButton.replaceChildren(icon('trash'), 'Tap again to delete');
      armTimer = setTimeout(() => {
        deleteButton.classList.remove('armed');
        deleteButton.replaceChildren(icon('trash'), 'Delete');
      }, 3000);
      return;
    }
    clearTimeout(armTimer);
    deleteButton.disabled = true;
    try {
      await Boxit.call('delete', { id: item.id });
      state.items = state.items.filter((i) => i.id !== item.id);
      fresh.delete(item.id);
      Boxit.kvSet('feed', state.items);
      renderFeed();
      updateProgress({ celebrate: false });
      toast('Deleted');
      history.back();
    } catch {
      deleteButton.disabled = false;
      toast('Could not delete that');
    }
  });

  const canShare = Boolean(navigator.share && safeLink(item.url));
  nodes.push(
    el('div', { class: 'detail-actions' }, [
      openUrl &&
        el('a', { class: 'btn btn-primary btn-block', href: openUrl, target: '_blank', rel: 'noopener noreferrer' }, [
          icon('open'), item.kind === 'image' || item.kind === 'file' ? 'Open the file' : 'Open original',
        ]),
      el('div', { class: 'detail-actions-row' }, [
        canShare &&
          el('button', {
            class: 'btn btn-outline', type: 'button',
            onclick: () => navigator.share({ title: item.title || 'From Boxit', url: item.url }).catch(() => {}),
          }, ['Share']),
        deleteButton,
      ]),
    ])
  );

  view.replaceChildren(...nodes);
}

function openDetail(item) {
  state.detailId = item.id;
  state.feedScroll = scrollY;
  history.pushState({ detail: item.id }, '');
  renderDetail(item);
  $('view-feed').hidden = true;
  $('fab').hidden = true;
  enter($('detail'));
  scrollTo(0, 0);
}

function closeDetail() {
  if (state.detailId === null) return;
  state.detailId = null;
  $('detail').hidden = true;
  $('detail').replaceChildren(); // also stops a playing video
  $('view-feed').hidden = false;
  $('fab').hidden = false;
  scrollTo(0, state.feedScroll);
}

// The phone's back button (or the Saved button) returns to the feed.
window.addEventListener('popstate', closeDetail);

// ---------- the upload queue ----------

async function showWaiting() {
  const count = (await Boxit.pendingAll()).length;
  const banner = $('waiting');
  banner.hidden = count === 0;
  banner.replaceChildren(
    icon('clock'),
    count === 1 ? '1 save is waiting to upload. Tap to try now.' : `${count} saves are waiting to upload. Tap to try now.`
  );
  return count;
}

async function upload({ announce, fromShare = false }) {
  if (announce) toast('Saving…', 15000);
  await refreshPending();
  renderFeed(); // the new save is on screen before the sheet answers

  const { sent, settled } = await Boxit.flush().catch(() => ({ sent: 0, settled: Promise.resolve() }));
  const left = await showWaiting();
  await refreshPending();
  renderFeed();
  if (announce) {
    if (left) toast('Kept on this phone. It will upload when you are online.', 4500);
    else toast('Saved', 2200, true);
  }
  // Catch up with the sheet in the background; nothing on screen waits for this.
  refreshFeed({ celebrate: !left && (sent > 0 || fromShare) });
  settled.then(() => refreshFeed());
  return left;
}

$('waiting').addEventListener('click', () => upload({ announce: true }));
$('update').addEventListener('click', () => location.reload());
window.addEventListener('online', () => upload({ announce: false }));

// ---------- reports ----------

function inline(text) {
  // Bold, italics, code, [links](https://…) and bare links. Everything else stays plain text.
  const out = [];
  const pattern =
    /(\*\*([^*]+)\*\*)|(`([^`]+)`)|(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))|(https?:\/\/[^\s<>)]+)|(\*([^*\s][^*]*)\*)/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(text))) {
    if (match.index > last) out.push(document.createTextNode(text.slice(last, match.index)));
    if (match[1]) out.push(el('strong', { text: match[2] }));
    else if (match[3]) out.push(el('code', { text: match[4] }));
    else if (match[5]) out.push(el('a', { href: match[7], target: '_blank', rel: 'noopener noreferrer', text: match[6] }));
    else if (match[8]) out.push(el('a', { href: match[8], target: '_blank', rel: 'noopener noreferrer', text: match[8] }));
    else if (match[9]) out.push(el('em', { text: match[10] }));
    last = pattern.lastIndex;
  }
  if (last < text.length) out.push(document.createTextNode(text.slice(last)));
  return out;
}

function markdown(source) {
  const root = el('div', { class: 'prose' });
  let list = null;
  let paragraph = [];
  const flush = () => {
    if (paragraph.length) root.append(el('p', {}, inline(paragraph.join(' '))));
    paragraph = [];
  };
  for (const raw of String(source).replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (!bullet && !numbered) list = null;
    if (!line) flush();
    else if (heading) (flush(), root.append(el(`h${heading[1].length}`, {}, inline(heading[2]))));
    else if (/^(-{3,}|\*{3,})$/.test(line)) (flush(), root.append(el('hr')));
    else if (line.startsWith('>')) (flush(), root.append(el('blockquote', {}, inline(line.replace(/^>\s?/, '')))));
    else if (bullet || numbered) {
      flush();
      const tag = bullet ? 'ul' : 'ol';
      if (!list || list.tagName.toLowerCase() !== tag) {
        list = el(tag);
        root.append(list);
      }
      list.append(el('li', {}, inline((bullet || numbered)[1])));
    } else paragraph.push(line);
  }
  flush();
  return root;
}

function shortDate(value) {
  const date = new Date(value);
  return isNaN(date)
    ? String(value || '')
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

async function loadReports() {
  const box = $('reports');
  if (!box.children.length) box.replaceChildren(...[0, 1].map(() => el('div', { class: 'skeleton' })));
  let reports;
  try {
    ({ reports } = await Boxit.call('reports'));
  } catch {
    box.replaceChildren(
      el('div', { class: 'empty' }, [
        el('h2', { text: 'Reports did not load' }),
        el('p', { text: 'Check your connection, then open this tab again.' }),
      ])
    );
    return;
  }
  if (!reports.length) {
    box.replaceChildren(
      el('div', { class: 'empty' }, [
        el('div', { class: 'empty-stamp' }, [icon('report')]),
        el('h2', { text: 'No reports yet' }),
        el('p', { text: 'When your agent writes up your week, it appears here.' }),
      ])
    );
    return;
  }
  box.replaceChildren(
    ...reports.map((report) =>
      el('button', { class: 'report-row', type: 'button', onclick: () => openReport(report.id) }, [
        el('span', { class: 'report-text' }, [
          el('strong', { text: report.title || 'Untitled report' }),
          el('span', { text: shortDate(report.created_at) }),
        ]),
        icon('next'),
      ])
    )
  );
}

async function openReport(id) {
  let report;
  try {
    ({ report } = await Boxit.call('report', { id }));
  } catch {
    return toast('Could not open that report');
  }
  $('reports').hidden = true;
  const view = $('report');
  view.replaceChildren(
    el('div', { class: 'report-head' }, [
      el('button', { class: 'btn btn-outline', type: 'button', onclick: () => showTab('reports') }, [icon('back'), 'Reports']),
      el('span', { class: 'soft', text: shortDate(report.created_at) }),
    ]),
    el('h1', { class: 'report-title', text: report.title || 'Untitled report' }),
    markdown(report.markdown)
  );
  enter(view);
  scrollTo(0, 0);
}

// ---------- navigation ----------

function enter(view) {
  view.hidden = false;
  view.classList.remove('view-enter');
  void view.offsetWidth;
  view.classList.add('view-enter');
}

function showTab(tab) {
  for (const button of document.querySelectorAll('.tabs button')) {
    button.setAttribute('aria-selected', String(button.dataset.tab === tab));
  }
  state.detailId = null;
  $('detail').hidden = true;
  $('detail').replaceChildren();
  $('view-feed').hidden = tab !== 'feed';
  $('fab').hidden = tab !== 'feed';
  $('reports').hidden = tab !== 'reports';
  $('report').hidden = true;
  if (!$('share-note').hidden) closeSheet($('share-note'));
  enter(tab === 'feed' ? $('view-feed') : $('reports'));
  if (tab === 'reports') loadReports();
  scrollTo(0, 0);
}

function buildChrome() {
  const [savedTab, reportsTab] = document.querySelectorAll('.tabs button');
  savedTab.replaceChildren(icon('saved'), 'Saved');
  reportsTab.replaceChildren(icon('report'), 'Reports');
  for (const button of [savedTab, reportsTab]) {
    button.addEventListener('click', () => showTab(button.dataset.tab));
  }
  $('fab').replaceChildren(icon('plus'));
  document.querySelector('.search').prepend(icon('search'));
}

let searchTimer;
$('search').addEventListener('input', (event) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.query = event.target.value.trim();
    renderFeed();
  }, 150);
});

// ---------- adding by hand ----------

$('fab').addEventListener('click', () => {
  openSheet($('add'));
  $('add-input').focus();
});

$('add').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = $('add-input');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  closeSheet($('add'));
  const id = Boxit.newId();
  justSaved.add(id);
  await Boxit.queue({ text, client_id: id });
  upload({ announce: true });
});

// ---------- optional note, offered right after a share ----------

function offerNote(clientId, fileCount) {
  // One share of several screenshots makes several rows; the note goes on the first.
  const itemId = fileCount > 1 ? `${clientId}-0` : clientId;
  const sheet = $('share-note');
  const input = $('share-note-input');
  $('saved-mark').replaceChildren(icon('check', 'tick draw'), 'Saved');
  input.value = '';
  openSheet(sheet, { modal: false });
  input.focus();
  $('share-note-skip').onclick = () => closeSheet(sheet);
  sheet.onsubmit = async (event) => {
    event.preventDefault();
    const note = input.value.trim();
    closeSheet(sheet);
    if (!note) return;
    // Show the note straight away; it is queued on the phone until the sheet has it.
    const shown = state.items.find((i) => i.id === itemId) || state.pending.find((i) => i.id === itemId);
    if (shown) {
      shown.note = [shown.note, note].filter(Boolean).join('\n\n');
      if (fresh.has(itemId)) fresh.get(itemId).item = shown;
      renderFeed();
    }
    toast('Note added', 2200, true);
    const result = await Boxit.addNote(clientId, itemId, note).catch(() => null);
    const left = await showWaiting();
    if (left) toast('Note kept on this phone. It will upload when you are online.', 4500);
    if (result) result.settled.then(() => refreshFeed());
  };
}

// ---------- start-up ----------

// ---------- updates ----------

// Checks for a new version every time the app is opened or brought back to the front, and
// offers a one-tap update as soon as the new files are stored on the phone.
async function watchForUpdates() {
  if (!('serviceWorker' in navigator)) return;
  const hadWorker = Boolean(navigator.serviceWorker.controller);
  const offer = () => ($('update').hidden = false);
  // A newer worker taking over means newer files are now stored on the phone.
  navigator.serviceWorker.addEventListener('controllerchange', () => hadWorker && offer());
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    // If the takeover happened before this page started listening, the stored files tell us.
    const stored = (await caches.keys()).filter((k) => k.startsWith('boxit-shell-'));
    const mine = `boxit-shell-${Boxit.version}`;
    if (hadWorker && stored.length && !stored.includes(mine)) offer();
    reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  } catch {
    /* the app still works without the worker; only sharing and offline need it */
  }
}

async function start() {
  watchForUpdates();

  const params = new URLSearchParams(location.search);
  const shared = params.get('shared');
  const sharedId = /^[A-Za-z0-9-]{8,60}$/.test(params.get('id') || '') ? params.get('id') : null;
  if (shared !== null) history.replaceState(null, '', './');

  if (!(await Boxit.kvGet('config'))) {
    showConnect();
    if (shared === '1') toast('Kept on this phone. Connect your sheet to upload it.', 5000);
    return;
  }

  const askForNote = shared === '1' && sharedId;
  const sharedFiles = Number(params.get('n')) || 0;
  if (askForNote) justSaved.add(sharedFiles > 1 ? `${sharedId}-0` : sharedId);

  $('app').hidden = false;
  buildChrome();
  renderChips();
  state.items = (await Boxit.kvGet('feed')) || [];
  await refreshPending();
  renderFeed();
  await updateProgress({ celebrate: false });

  if (shared === '0') toast('Could not read what was shared');
  if (askForNote) offerNote(sharedId, sharedFiles);
  const left = await upload({ announce: shared === '1' && !askForNote, fromShare: shared === '1' });
  if (askForNote && left) $('saved-mark').replaceChildren(icon('clock'), 'Kept on this phone');
}

start();
