/* WIRD app (Phase 1): Mushaf reader, daily wird by Hijri date, progress, prayer mode, backup, offline. */
(function () {
'use strict';
const VERSION = '1.4.5';
const FONT_BASE = (location.hostname === 'localhost' && new URLSearchParams(location.search).get('fb')) || 'https://cdn.jsdelivr.net/npm/quran-qcf4@1.1.0/fonts-woff2/';
const FONT_CACHE = 'wird-fonts-v1';
const KEY = 'wird_v1';
const $ = id => document.getElementById(id);
const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/\d/g, d => AR[d]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

/* ---------- state ---------- */
const DEF = { v: 1, page: 1, since: null, settings: { look: 3, awake: true, theme: 'dark', hijri: true, tone: 0, bold: 0, dim: 1, marker: true }, ov: {}, ev: [] };
let S;
try { S = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { S = Object.assign({}, DEF); }
S.settings = Object.assign({}, DEF.settings, S.settings || {});
if (S.settings.look !== 3) Object.assign(S.settings, { look: 3, theme: 'dark', tone: 0, bold: 0, dim: 1 }); // 1.3.1: reset to the Al-Hijr look
S.ov = S.ov || {}; S.ev = S.ev || [];
if (!S.since) S.since = WC.iso(new Date());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('تعذّر الحفظ على الجهاز'); } };
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

let M, IX, page = S.page || 1, H, W, pageShownAt = Date.now(), prayer = false, wakeLock = null;
/* 1.4: shared mood themes (themes.js, same set as HIFZ) */
const tones = () => { const T = themeOf(S.settings.theme); return T.l ? [['أسود', T.ptext], ['بني داكن', '#2b1c0a'], ['كحلي', '#14213d']] : [['فاتح', T.ptext], ['لون التطبيق', T.acc2], ['أبيض', '#ffffff']]; };
{ const st = document.createElement('style'); st.textContent = THEME_CSS; document.head.appendChild(st); }

/* ---------- day / hijri ---------- */
const todayIso = () => WC.iso(new Date());
function refreshDay() { H = WC.hijri(todayIso(), S.ov); W = WC.wird(H); }
const dayKey = () => H.key + '-' + H.d;   // the wird day the open page belongs to
const juzDone = p => IX.juzPages.some(l => l && l.length && l[l.length - 1] === p);   // stopped on the last page of a juz
function offerToday() {
  const first = IX.juzPages[W.juz][0]; if (page === first || IX.juzPages[W.juz].includes(page)) return;
  let b = document.getElementById('dayBan'); if (!b) { b = document.createElement('div'); b.id = 'dayBan'; document.body.appendChild(b); }
  b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:30;background:var(--panel);color:var(--ink);border:2px solid var(--gold);border-radius:14px;padding:10px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;box-shadow:0 6px 24px rgba(0,0,0,.35);font-size:16px';
  b.innerHTML = '<span style="flex:1;min-width:150px">بدأ ورد اليوم: الجزء ' + ar(W.juz) + '. أكمل ما بقي أو انتقل إليه.</span>' +
    '<button data-b="go" style="min-height:42px;padding:0 12px;border-radius:10px;border:0;background:var(--gold);color:var(--on);font-weight:800">انتقل للجزء ' + ar(W.juz) + '</button>' +
    '<button data-b="x" style="min-height:42px;padding:0 12px;border-radius:10px;border:1px solid var(--line);background:none">أكمل هنا</button>';
  b.onclick = e => { const k = e.target.dataset && e.target.dataset.b; if (!k) return; b.remove(); if (k === 'go') go(first); };
}
const hijriStr = h => ar(h.d) + ' ' + WC.MONTHS[h.m - 1] + ' ' + ar(h.y) + 'هـ';
const hk = () => H.key + '-' + String(H.d).padStart(2, '0');

/* juz completed in the current Hijri month */
function doneThisMonth() {
  const set = new Set();
  for (const e of S.ev) if (e.k === 'jz' && e.hk && e.hk.startsWith(H.key + '-')) set.add(e.j);
  return set;
}
function readPagesThisMonth(j) {
  const set = new Set();
  for (const e of S.ev) if (e.k === 'pg' && e.hk && e.hk.startsWith(H.key + '-') && IX.juzPages[j].includes(e.p)) set.add(e.p);
  return set;
}

/* ---------- fonts ---------- */
const fontUrl = f => FONT_BASE + f + (f === 'QCF4_QBSML' ? '' : '_W') + '.woff2';
const loaded = new Set();
async function fontBuffer(url) {
  if ('caches' in window) {
    try {
      const c = await caches.open(FONT_CACHE); let r = await c.match(url);
      if (!r) { r = await fetch(url, { mode: 'cors' }); if (r.ok) await c.put(url, r.clone()); }
      if (r.ok) return await r.arrayBuffer();
    } catch (e) { /* fall through */ }
  }
  const r = await fetch(url, { mode: 'cors' }); if (!r.ok) throw new Error('font'); return r.arrayBuffer();
}
async function loadFont(i) {
  const f = M.fonts[i]; if (loaded.has(f)) return;
  // url() source loads under font-src (allowed in sandboxed hosts where fetch() to the CDN is blocked); the service worker caches it
  const ff = new FontFace(f, 'url(' + fontUrl(f) + ')'); await ff.load(); document.fonts.add(ff); loaded.add(f);
}
const pageFonts = p => { const s = new Set(); for (const l of M.pages[p - 1]) { if (Array.isArray(l[0])) l.forEach(w => s.add(w[1])); else s.add(l[2]); } return [...s]; };

/* ---------- render ---------- */
let renderToken = 0;
async function render() {
  const tok = ++renderToken, p = page;
  const pg = $('page'); pg.classList.remove('ready');
  try { await Promise.all(pageFonts(p).map(loadFont)); }
  catch (e) { if (tok === renderToken) $('msg').textContent = 'تعذّر تحميل خط المصحف. اتصل بالإنترنت مرة واحدة، أو نزّل المصحف كاملاً من القائمة للعمل دون إنترنت.'; return; }
  if (tok !== renderToken) return;
  $('msg').textContent = '';
  const L = M.pages[p - 1];
  const WI = IX.wIdx[p - 1];
  pg.innerHTML = L.map((l, li) => {
    if (!Array.isArray(l[0])) {
      const cls = l[0] === 'h' ? 'hdr' : 'bas';
      return '<div class="ln ' + cls + '" style="font-family:' + M.fonts[l[2]] + '">' + esc(l[3]) + '</div>';
    }
    return '<div class="ln" data-l="1">' + l.map((w, i) => '<span class="g ' + w[4] + '" data-s="' + w[2] + '" data-v="' + w[3] + '"' + (WI[li][i] ? ' data-w="' + WI[li][i] + '"' : '') + ' style="font-family:' + M.fonts[w[1]] + '">' + String.fromCharCode(w[0] < 0xF000 ? w[0] + 0xF000 : w[0]) + '</span>').join('') + '</div>';
  }).join('');
  fit(L.length);
  requestAnimationFrame(() => pg.classList.add('ready'));
  paintCur(); paintBars();
  // preload neighbours quietly
  [p + 1, p - 1].filter(x => x >= 1 && x <= 604).forEach(x => pageFonts(x).forEach(i => loadFont(i).catch(() => {})));
}
function fit(nLines) {
  const pg = $('page'), box = pg.parentElement, cs = getComputedStyle(box), sheet = box.parentElement;
  sheet.style.width = ''; sheet.style.left = '4px'; sheet.style.right = '4px';
  const BW = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const BH = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (!BW || !BH) return;
  pg.style.fontSize = '100px'; pg.style.width = 'auto';
  const rows = [...pg.children]; let mx = 0; const nat = [];
  rows.forEach(r => { if (!r.dataset.l) return; r.style.justifyContent = 'flex-start'; let w = 0; for (const s of r.children) w += s.getBoundingClientRect().width; nat.push([r, w]); mx = Math.max(mx, w); });
  if (!mx) return;
  let fs = BW / mx * 100 * 0.995;                       // same rule as the Al-Hijr app: the longest line fills the width
  const need = rows.reduce((h, r) => h + (r.dataset.l ? 1.78 : 1.8), 0);  // lines are 1.78em, headers 1.6em + margins
  const tall = Math.max(need, nLines < 15 ? 0 : 15 * 1.78);
  if (fs * tall > BH) fs = BH / tall;                   // shrink only if the screen is too short
  if (nLines < 15) fs = Math.min(fs, BH / (15 * 1.78) * 1.25);
  fs = Math.floor(fs * 100) / 100;
  pg.style.fontSize = fs + 'px';
  const tw = mx * fs / 100 * 1.005; pg.style.width = tw + 'px';
  // landscape / wide screens: shrink the gold frame to the page instead of leaving empty margins
  const full = sheet.parentElement.clientWidth - 8, want = tw + (box.clientWidth - BW) + 14;
  if (want < full - 20) { sheet.style.width = want + 'px'; sheet.style.left = '0'; sheet.style.right = '0'; }
  nat.forEach(([r, w]) => { r.style.justifyContent = ''; r.classList.toggle('c', w < mx * 0.72); });
}

/* ---------- bars ---------- */
function activeJuz() {
  const list = IX.pageInfo[page].juzList;
  if (list.includes(W.juz)) return W.juz;
  return WC.pageJuz(IX, page);
}
const tickCache = {};
function paintBars() {
  const j = activeJuz(), info = IX.pageInfo[page];
  const sura = info.suras[0] ? M.suras[info.suras[0] - 1][0] : '';
  $('tJuz').textContent = 'الجزء ' + WC.JUZ_ORD[j];
  $('tSura').textContent = 'سورة ' + sura;
  $('tHijri').textContent = S.settings.hijri ? hijriStr(H) : '';
  const done = doneThisMonth().has(j) && page === IX.juzPages[j].at(-1);
  const pr = WC.juzProgress(IX, j, page, done);
  if (!done && V.cur && IX.wordPage.get(V.cur) === page && IX.juzWords[j]) pr.frac = WC.juzWordsBefore(IX, M, j, V.cur) / IX.juzWords[j];
  const pct = Math.round(pr.frac * 100);
  $('bPage').textContent = ar(page); $('bRead').textContent = ar(pr.read); $('bTot').textContent = ar(pr.total);
  $('bRem').textContent = ar(pr.remain); $('bPct').textContent = ar(pct) + '٪';
  const bar = $('bar');
  if (bar.dataset.j !== String(j)) {
    bar.dataset.j = j;
    const ticks = tickCache[j] || (tickCache[j] = WC.juzQuarterTicks(IX, M, j));
    bar.querySelectorAll('.tk,.mk').forEach(x => x.remove());
    ticks.forEach(t => { if (t.frac < 0.01) return; const d = document.createElement('i'); d.className = 'tk'; d.style.right = (t.frac * 100) + '%'; bar.appendChild(d); });
    [25, 50, 75, 100].forEach(m => { const d = document.createElement('i'); d.className = 'mk'; d.dataset.m = m; d.style.right = m + '%'; d.innerHTML = '<span>' + ar(m) + '٪</span>'; bar.appendChild(d); });
  }
  $('fill').style.width = (pr.frac * 100) + '%';
  bar.querySelectorAll('.mk').forEach(x => x.classList.toggle('hit', pr.frac * 100 >= +x.dataset.m - 0.01));
  let note = '';
  if (V.err && V.state === 'err') note = 'سبب تعذّر الصوت: ' + V.err;
  else if (!prayer && W.alert29) note = 'اليوم ٢٩: إن ثبت دخول الشهر الليلة فاقرأ الجزء الثلاثين أيضاً لإتمام الختمة.';
  $('note').textContent = note;
}

/* ---------- navigation ---------- */
function logPage(p) {
  const sec = Math.round((Date.now() - pageShownAt) / 1000);
  if (sec < 20) return; // quick browsing does not count as reading
  S.ev.push({ id: uid(), k: 'pg', p, d: todayIso(), hk: hk(), sec, t: Date.now() });
  // juz complete when its last page is finished and all its pages were read this Hijri month
  for (const j of IX.pageInfo[p].juzList) {
    if (IX.juzPages[j].at(-1) !== p || doneThisMonth().has(j)) continue;
    const rd = readPagesThisMonth(j);
    if (IX.juzPages[j].every(x => rd.has(x))) { S.ev.push({ id: uid(), k: 'jz', j, d: todayIso(), hk: hk(), t: Date.now(), via: 'read' }); toast('أتممت الجزء ' + WC.JUZ_ORD[j]); }
  }
}
function go(p, fromTurn) {
  p = Math.max(1, Math.min(604, p | 0)); if (p === page) return;
  if (fromTurn && p === page + 1) logPage(page);
  page = p; S.page = p; S.pday = dayKey(); pageShownAt = Date.now(); if (V.cur && Math.abs(IX.wordPage.get(V.cur) - p) > 1) V.cur = 0; V.streak = 0; save(); render();
}
const next = () => { if (page === 604) { logPage(604); save(); paintBars(); return; } go(page + 1, true); };
const prev = () => go(page - 1, false);

// gestures: swipe right = next page (Arabic book), left = previous; edge taps; centre tap = menu
(function () {
  const st = $('stage'); let x0 = 0, y0 = 0, t0 = 0, lastTap = 0;
  st.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); });
  st.addEventListener('pointerup', e => {
    const dx = e.clientX - x0, dy = e.clientY - y0, dt = Date.now() - t0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3 && dt < 900) { dx > 0 ? next() : prev(); return; }
    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return;
    const w = st.clientWidth, x = e.clientX - st.getBoundingClientRect().left;
    if (prayer) { const now = Date.now(); if (now - lastTap < 350) exitPrayer(); lastTap = now; return; }
    if (x < w * 0.25) next(); else if (x > w * 0.75) prev(); else openMenu();
  });
  document.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'PageDown' || e.key === ' ') next(); else if (e.key === 'ArrowRight' || e.key === 'PageUp') prev(); });
})();

/* ---------- prayer mode ---------- */
/* keep the screen on while the app is open (Wake Lock; fallback for older iOS / installed iOS apps: a silent looping video) */
let nsVideo = null;
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function videoKeepAwake() {
  if (!nsVideo) {
    nsVideo = document.createElement('video');
    nsVideo.setAttribute('playsinline', ''); nsVideo.setAttribute('webkit-playsinline', ''); nsVideo.muted = true; nsVideo.loop = true;
    nsVideo.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1';
    nsVideo.src = 'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMxbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAB9AAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAlt0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAB9AAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAfQAAAAAAABAAAAAAHTbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAgABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABfm1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAT5zdGJsAAAAvnN0c2QAAAAAAAAAAQAAAK5hdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAANGF2Y0MBZAAK/+EAF2dkAAqs2V7ARAAAAwAEAAADAAg8SJZYAQAGaOvjxMhM/fj4AAAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAAAtUAAALVAAAABhzdHRzAAAAAAAAAAEAAAACAABAAAAAABRzdHNzAAAAAAAAAAEAAAABAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAACAAAAAQAAABxzdHN6AAAAAAAAAAAAAAACAAACyAAAAA0AAAAUc3RjbwAAAAAAAAABAAADYQAAAGJ1ZHRhAAAAWm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALWlsc3QAAAAlqXRvbwAAAB1kYXRhAAAAAQAAAABMYXZmNjAuMTYuMTAwAAAACGZyZWUAAALdbWRhdAAAAq8GBf//q9xF6b3m2Ui3lizYINkj7u94MjY0IC0gY29yZSAxNjQgcjMxMDggMzFlMTlmOSAtIEguMjY0L01QRUctNCBBVkMgY29kZWMgLSBDb3B5bGVmdCAyMDAzLTIwMjMgLSBodHRwOi8vd3d3LnZpZGVvbGFuLm9yZy94MjY0Lmh0bWwgLSBvcHRpb25zOiBjYWJhYz0xIHJlZj0zIGRlYmxvY2s9MTotMzotMyBhbmFseXNlPTB4MzoweDExMyBtZT1oZXggc3VibWU9NyBwc3k9MSBwc3lfcmQ9Mi4wMDowLjcwIG1peGVkX3JlZj0xIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MSA4eDhkY3Q9MSBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0tNCB0aHJlYWRzPTEgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAgZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0zIGJfcHlyYW1pZD0yIGJfYWRhcHQ9MSBiX2JpYXM9MCBkaXJlY3Q9MSB3ZWlnaHRiPTEgb3Blbl9nb3A9MCB3ZWlnaHRwPTIga2V5aW50PTI1MCBrZXlpbnRfbWluPTEgc2NlbmVjdXQ9NDAgaW50cmFfcmVmcmVzaD0wIHJjX2xvb2thaGVhZD00MCByYz1jcmYgbWJ0cmVlPTEgY3JmPTIzLjAgcWNvbXA9MC42MCBxcG1pbj0wIHFwbWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAgYXE9MToxLjIwAIAAAAARZYiEABfOf/731LfMsu4HI4EAAAAJQZohbEF85/7w';
    document.body.appendChild(nsVideo);
  }
  const p = nsVideo.play(); if (p && p.catch) p.catch(() => {});
}
async function lockScreen() {
  if (S.settings.awake === false && !prayer && !V.on) return;
  if (wakeLock && !(IOS && nsVideo && nsVideo.paused)) return;
  try {
    if (IOS) videoKeepAwake(); // iOS home-screen apps before 18.4 ignore Wake Lock: run both
    if ('wakeLock' in navigator) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); return; }
  } catch (e) { /* not allowed here: use the fallback */ }
  videoKeepAwake();
}
// a tap is needed once (browsers only allow this after user interaction)
['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { if (document.visibilityState === 'visible') lockScreen(); }, { passive: true }));
async function enterPrayer() {
  if (!V.on) voiceStart();
  prayer = true; document.body.classList.add('pray'); closeMenu();
  try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { }
  await lockScreen(); paintBars();
  setTimeout(() => fit(M.pages[page - 1].length), 300);
}
function exitPrayer() {
  prayer = false; document.body.classList.remove('pray');
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { }
  paintBars(); setTimeout(() => fit(M.pages[page - 1].length), 300);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (!wakeLock) lockScreen(); if (nsVideo && S.settings.awake !== false) nsVideo.play().catch(() => {}); const old = H && H.key + H.d; refreshDay(); if (old !== H.key + H.d) { paintBars(); if (M && !V.on && !prayer && S.pday !== dayKey()) { if (juzDone(page)) go(IX.juzPages[W.juz][0]); else offerToday(); } } }
});

/* ---------- appearance ---------- */
function applyLook() {
  const s = S.settings, r = document.documentElement.style;
  const T = themeOf(s.theme), set = (k, v) => r.setProperty(k, v);
  set('--bg', T.bg); set('--panel', T.panel); set('--field', T.field); set('--menu', T.bg); set('--track', T.track); set('--on', T.on);
  set('--ovl', T.l ? 'rgba(40,30,10,.28)' : 'rgba(0,0,0,.6)'); set('--ink', T.ink); set('--mute', T.mute); set('--gold', T.acc); set('--gold2', T.acc2);
  set('--goldd', T.accd); set('--line', T.line); set('--page', T.page); set('--hl', T.hl); set('--hdr', 'color-mix(in srgb,' + T.acc + ' 18%,transparent)');
  r.colorScheme = T.l ? 'light' : 'dark';
  r.setProperty('--ptext', (tones()[s.tone] || tones()[0])[1]);
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = T.bg;  r.setProperty('--dim', s.dim);
}

/* ---------- menu ---------- */
function openMenu() { renderMenu(); document.body.classList.add('mopen'); }
function closeMenu() { document.body.classList.remove('mopen'); }
$('menuBtn').onclick = openMenu; $('ov').onclick = closeMenu;

function renderMenu() {
  refreshDay();
  const done = doneThisMonth(), s = S.settings, wj = W.juz;
  const uqStr = WC.fromIso(H.uqStart).toLocaleDateString('ar-QA', { day: 'numeric', month: 'long' });
  const stStr = WC.fromIso(H.start).toLocaleDateString('ar-QA', { weekday: 'long', day: 'numeric', month: 'long' });
  let jg = '';
  for (let j = 1; j <= 30; j++) {
    const missed = j < wj && WC.addDays(H.start, j - 1) >= S.since; // only days since the app was first used
    const cls = done.has(j) ? 'done' : (j === wj ? 'today' : (missed ? 'miss' : ''));
    jg += '<button class="' + cls + (j === wj && done.has(j) ? ' today' : '') + '" data-j="' + j + '">' + ar(j) + '</button>';
  }
  const suraOpts = M.suras.map((x, i) => '<option value="' + (i + 1) + '">' + ar(i + 1) + '. ' + esc(x[0]) + '</option>').join('');
  const pr = WC.juzProgress(IX, wj, IX.juzPages[wj].includes(page) ? page : IX.juzPages[wj][0], done.has(wj));
  $('menu').innerHTML =
    '<div class="card"><h2>ورد اليوم</h2>' +
      '<div class="sub">' + hijriStr(H) + (H.adjusted ? ' (معدّل يدوياً)' : ' (أم القرى)') + '</div>' +
      '<div class="big">الجزء ' + WC.JUZ_ORD[wj] + '</div>' +
      '<div class="sub">' + (done.has(wj) ? 'مكتمل ✓' : 'التقدم ' + ar(Math.round(pr.frac * 100)) + '٪ · ' + ar(IX.juzPages[wj].length) + ' صفحة (' + ar(IX.juzPages[wj][0]) + ' إلى ' + ar(IX.juzPages[wj].at(-1)) + ')') + '</div>' +
      (W.alert29 ? '<div class="warn">اليوم التاسع والعشرون. إن ثبتت رؤية الهلال الليلة يكون الشهر ٢٩ يوماً، فاقرأ الجزء الثلاثين أيضاً لإتمام الختمة.</div>' : '') +
      '<div class="row" style="margin-top:12px"><button class="btn pri" data-a="goWird">اذهب إلى ورد اليوم</button><button class="btn" data-a="pray">وضع الصلاة</button></div>' +
    '</div>' +
    '<div class="card"><h2>أجزاء الشهر</h2><div class="jg" id="jg">' + jg + '</div>' +
      '<div class="lg"><span><i style="background:var(--gold)"></i>مكتمل</span><span><i style="outline:2px solid var(--gold2)"></i>اليوم</span><span><i style="border-color:#7a3d2a"></i>فائت</span></div>' +
      '<div class="row" style="margin-top:10px"><button class="btn sm" data-a="markDone">' + (done.has(wj) ? 'إلغاء إتمام ورد اليوم' : 'سجّل ورد اليوم مكتملاً') + '</button></div>' +
    '</div>' +
    '<div class="card"><h2>انتقال</h2>' +
      '<h3>السورة</h3><select id="selSura"><option value="">اختر السورة</option>' + suraOpts + '</select>' +
      '<h3>الصفحة</h3><div class="row"><input type="number" id="inPage" min="1" max="604" inputmode="numeric" placeholder="١ إلى ٦٠٤" style="flex:2"><button class="btn sm" data-a="goPage">انتقال</button></div>' +
      '<div class="sub" style="margin-top:8px">اضغط رقم أي جزء في الشبكة أعلاه للانتقال إلى بدايته.</div>' +
    '</div>' +
    '<div class="card"><h2>التاريخ الهجري</h2>' +
      '<div class="sub">بداية الشهر الحالي: ' + stStr + '. حسب أم القرى: ' + uqStr + '.</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn sm" data-a="ovMinus">بدأ قبل يوم</button><button class="btn sm" data-a="ovReset">حسب أم القرى</button><button class="btn sm" data-a="ovPlus">بدأ بعد يوم</button></div>' +
      (H.d >= 29 ? '<div class="row" style="margin-top:8px"><button class="btn sm" data-a="ovNewToday">ثبتت الرؤية: اليوم أول الشهر الجديد</button></div>' : '') +
      '<div class="sub" style="margin-top:8px">التعديل يخص هذا الشهر فقط ويُحفظ في السجل.</div>' +
    '</div>' +
    '<div class="card"><h2>العرض</h2>' +
      '<label class="sw">إظهار التاريخ الهجري أعلى الشاشة <input type="checkbox" id="cbHijri"' + (s.hijri ? ' checked' : '') + '></label>' +
      '<h3>الألوان حسب مزاجك</h3><div class="thms" id="segTheme">' + THEMES.map(x => themeSwatch(x, x.k === themeOf(s.theme).k)).join('') + '</div>' +
      '<h3>لون النص</h3><div class="seg" id="segTone">' + tones().map((t, i) => '<button data-t="' + i + '" class="' + (s.tone === i ? 'on' : '') + '">' + t[0] + '</button>').join('') + '</div>' +
      '<label class="sw">إبقاء الشاشة مضاءة أثناء القراءة <input type="checkbox" id="cbAwake"' + (s.awake !== false ? ' checked' : '') + '></label>' +
      '<label class="sw">إظهار مؤشر الكلمة الحالية (مع الصوت) <input type="checkbox" id="cbMarker"' + (s.marker ? ' checked' : '') + '></label>' +
            '<h3>السطوع</h3><input type="range" id="rgDim" min="0.45" max="1" step="0.05" value="' + s.dim + '">' +
      '<div class="sub">سطوع الشاشة نفسه يُضبط من إعدادات الجهاز؛ هذا الشريط يخفّض إضاءة الصفحة فقط.</div>' +
    '</div>' +
    '<div class="card"><h2>العمل دون إنترنت</h2><div class="sub" id="offSt">يحفظ خطوط المصحف كاملة على الجهاز (نحو ٣٦ م.ب، مرة واحدة).</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn" data-a="offline">تنزيل المصحف كاملاً</button></div></div>' +
    '<div class="card"><h2>النسخ الاحتياطي</h2><div class="sub">ملف يحوي سجل القراءة والختمات والإعدادات. الاستيراد يدمج دون حذف.</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn" data-a="export">تصدير نسخة</button><button class="btn" data-a="import">استيراد نسخة</button></div>' +
      '<input type="file" id="fImp" accept="application/json,.json" hidden><div class="sub" id="impR" style="margin-top:6px"></div></div>' +
    '<div class="row"><button class="btn" data-a="close">إغلاق القائمة</button></div>' +
    '<div class="foot">وِرْد · الإصدار ' + VERSION + ' · النص: مجمع الملك فهد (حفص v18) · الخط: QCF4</div>' +
    '<div class="sig">ɖʀ.ʍօӄʀɛɖ</div>';
  wireMenu();
  offlineStatus();
}

function setOv(key, val) { if (val) S.ov[key] = val; else delete S.ov[key]; S.ev.push({ id: uid(), k: 'ov', key, val: val || null, t: Date.now() }); save(); refreshDay(); renderMenu(); paintBars(); }

function wireMenu() {
  const m = $('menu');
  m.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act(b.dataset.a));
  m.querySelectorAll('#jg button').forEach(b => b.onclick = () => { go(IX.juzPages[+b.dataset.j][0]); closeMenu(); });
  $('selSura').onchange = e => { const s = +e.target.value; if (s) { go(M.suras[s - 1][2]); closeMenu(); } };
  $('cbAwake').onchange = e => { S.settings.awake = e.target.checked; save(); if (e.target.checked) lockScreen(); else { if (wakeLock && !prayer && !V.on) wakeLock.release().catch(() => {}); if (nsVideo && !prayer && !V.on) nsVideo.pause(); } };
  $('cbMarker').onchange = e => { S.settings.marker = e.target.checked; save(); paintCur(); };
  $('cbHijri').onchange = e => { S.settings.hijri = e.target.checked; save(); paintBars(); };
  m.querySelectorAll('#segTheme [data-thm]').forEach(b => b.onclick = () => { S.settings.theme = b.dataset.thm; S.settings.tone = 0; save(); applyLook(); renderMenu(); });
  m.querySelectorAll('#segTone button').forEach(b => b.onclick = () => { S.settings.tone = +b.dataset.t; save(); applyLook(); renderMenu(); });
  $('rgDim').oninput = e => { S.settings.dim = +e.target.value; applyLook(); save(); };
  $('fImp').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(importData).catch(() => { $('impR').textContent = 'تعذّرت قراءة الملف.'; }); };
}

function act(a) {
  if (a === 'close') return closeMenu();
  if (a === 'goWird') { go(IX.juzPages[W.juz][0]); return closeMenu(); }
  if (a === 'pray') return enterPrayer();
  if (a === 'goPage') { const v = +$('inPage').value; if (v >= 1 && v <= 604) { go(v); closeMenu(); } return; }
  if (a === 'markDone') {
    const done = doneThisMonth();
    if (done.has(W.juz)) S.ev = S.ev.filter(e => !(e.k === 'jz' && e.j === W.juz && e.hk && e.hk.startsWith(H.key + '-')));
    else S.ev.push({ id: uid(), k: 'jz', j: W.juz, d: todayIso(), hk: hk(), t: Date.now(), via: 'manual' });
    save(); renderMenu(); paintBars(); return;
  }
  if (a === 'ovMinus') return setOv(H.key, WC.addDays(H.uqStart, -1));
  if (a === 'ovPlus') return setOv(H.key, WC.addDays(H.uqStart, 1));
  if (a === 'ovReset') return setOv(H.key, null);
  if (a === 'ovNewToday') return setOv(H.nextKey, todayIso());
  if (a === 'offline') return downloadAll();
  if (a === 'export') return exportData();
  if (a === 'import') return $('fImp').click();
}

/* ---------- offline ---------- */
async function offlineStatus() {
  if (!('caches' in window)) return;
  try { const c = await caches.open(FONT_CACHE); const keys = await c.keys(); const el = $('offSt'); if (el && keys.length >= M.fonts.length) el.textContent = 'المصحف محفوظ بالكامل على الجهاز ✓ (' + ar(keys.length) + ' خطاً)'; } catch (e) { }
}
async function downloadAll() {
  const el = $('offSt'); let n = 0, bad = 0;
  for (let i = 0; i < M.fonts.length; i++) {
    try { await fontBuffer(fontUrl(M.fonts[i])); n++; } catch (e) { bad++; }
    if (el) el.textContent = 'جارٍ التنزيل… ' + ar(n) + ' من ' + ar(M.fonts.length);
  }
  if (el) el.textContent = bad ? 'اكتمل ' + ar(n) + ' وتعذّر ' + ar(bad) + '. أعد المحاولة مع اتصال أفضل.' : 'المصحف محفوظ بالكامل على الجهاز ✓';
}

/* ---------- backup ---------- */
function exportData() {
  const data = JSON.stringify({ app: 'wird', v: 1, exported: new Date().toISOString(), version: VERSION, since: S.since, settings: S.settings, ov: S.ov, ev: S.ev, page: S.page }, null, 1);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = 'wird-backup-' + todayIso() + '.json'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); $('impR').textContent = 'حُفظ ملف النسخة في التنزيلات.';
}
function importData(txt) {
  let o; try { o = JSON.parse(txt); } catch (e) { $('impR').textContent = 'الملف ليس نسخة صالحة.'; return; }
  if (!o || o.app !== 'wird' || !Array.isArray(o.ev)) { $('impR').textContent = 'الملف ليس نسخة من تطبيق وِرْد.'; return; }
  const ids = new Set(S.ev.map(e => e.id)); let n = 0;
  for (const e of o.ev) if (e && e.id && typeof e.k === 'string' && !ids.has(e.id)) { S.ev.push(e); ids.add(e.id); n++; }
  for (const k in (o.ov || {})) if (!(k in S.ov) && /^\d{4}-\d{2}$/.test(k)) S.ov[k] = o.ov[k];
  if (o.since && o.since < S.since) S.since = o.since;
  save(); refreshDay(); renderMenu(); paintBars();
  $('impR').textContent = 'تم الدمج: أُضيف ' + ar(n) + ' سجلاً.';
}

/* ---------- toast ---------- */
let tt; function toast(t) { const el = $('toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(tt); tt = setTimeout(() => el.style.display = 'none', 3500); }

/* ---------- service worker ---------- */
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded && !prayer && !V.on) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) toast('يتوفر تحديث، سيُطبَّق عند فتح التطبيق القادم'); }); });
  }).catch(() => {});
}

/* ---------- voice tracking (Tilawa, on-device) ---------- */
/* Rules: follow only 'locked' positions inside a window around the open page; ignore Al-Fatiha and anything
   far away (adhkar, takbir, noise); turn forward when the last word of the page is reached or the next page is
   confirmed; never turn during silence; undo a turn only if the reciter clearly continues on the previous page. */
const V = { on: false, mod: null, tl: null, sess: null, mic: null, cur: 0, cand: 0, streak: 0, lastTurn: 0, prevPageStreak: 0, state: 'off' };
let voiceMod = null;
let voiceModReady = null;
const loadVoiceMod = () => voiceMod || (voiceMod = import('./voice.js').then(m => (voiceModReady = m)));
/* 1.4.2: the model is prepared once per app launch, in the background, so a tap only has to open the microphone */
let tlP = null;
const progress = p => { if (!p.fromCache && p.total > 2e6) vStatus('load', 'تحميل ' + ar(Math.round(p.fraction * 100)) + '٪'); V.info = 'تنزيل النموذج ' + ar(Math.round(p.fraction * 100)) + '٪'; dbg(); };
const prepTilawa = () => tlP || (tlP = loadVoiceMod().then(mod => mod.createTilawa({ tier: 'auto', assetBase: new URL('tilawa/v2/', location.href).href, onProgress: p => { if (V.on) progress(p); } }))
  .then(tl => (V.tl = tl)).catch(e => { tlP = null; throw e; }));
function vStatus(state, txt) {
  V.state = state; const d = $('vDot'); d.className = 'vd' + (state === 'off' ? '' : ' ' + state);
  $('vTxt').textContent = txt; $('vBtn').classList.toggle('on', V.on);
}
function paintCur() {
  const pg = $('page'); pg.querySelectorAll('.g.cur').forEach(x => x.classList.remove('cur'));
  if (!V.on || !V.cur || !S.settings.marker) return;
  const a = Math.floor(V.cur / 1000), n = V.cur % 1000;
  for (const el of pg.querySelectorAll('.g[data-w="' + n + '"]')) if (IX.abs(+el.dataset.s, +el.dataset.v) === a) { el.classList.add('cur'); break; }
}
function inWindow(key) {
  const p = IX.wordPage.get(key); if (!p) return false;
  const a = Math.floor(key / 1000);
  if (a <= 7 && page > 2) return false;          // Al-Fatiha in every rak'ah: never moves the position
  return p >= page - 1 && p <= page + 1;         // local window: repetition on previous page, continuation on next
}
const ST_AR = { acquiring: 'يبحث', locked: 'مثبّت', ambiguous: 'غير متأكد', lost: 'فقد الموضع' };
function dbg() {
  const el = $('vdbg'); if (!el) return;
  if (!V.on && !V.err) { el.textContent = ''; return; }
  const h = V.heard ? M.suras[V.heard.surah - 1][0] + ' ' + ar(V.heard.ayah) + ':' + ar(V.heard.word) : '—';
  el.textContent = 'الصوت: ' + (V.info || '…') + ' · المستوى ' + (V.level != null ? ar(Math.round(V.level)) + 'dB' : '—') +
    ' · ' + (ST_AR[V.est] || '—') + ' · سمعتُ: ' + h + ' · ' + ar(V.n || 0);
}
function onVoiceEvent(e) {
  if (e.type === 'capabilities') { V.info = (e.tier || '') + '/' + (e.backend || ''); dbg(); return; }
  if (e.type !== 'position') return;
  V.n = (V.n || 0) + 1; V.est = e.state;
  const cands = (e.observed || []).filter(o => o && o.word);
  if (cands[0]) V.heard = cands[0].word;
  dbg();
  if (e.state === 'lost' || !cands.length) { vStatus('acq', 'يستمع…'); return; }
  // pick the best candidate inside the window around the open page (this also resolves repeated phrases)
  let o = null, key = 0;
  for (const c of cands) { const k = IX.abs(c.word.surah, c.word.ayah) * 1000 + c.word.word; if (inWindow(k)) { o = c; key = k; break; } }
  if (!o) { V.streak = 0; vStatus('acq', 'خارج الصفحة'); return; }
  // first fix must be a firm lock; once following, an 'ambiguous' event inside the window may continue it
  if (e.state !== 'locked' && (!V.cur || o.confidence == null || o.confidence < 0.45)) { vStatus('acq', 'يستمع…'); return; }
  // confirmation: two consecutive events moving forward by a few words (or staying)
  if (V.cand && key >= V.cand && key - V.cand < 4000) V.streak++; else V.streak = 1;
  V.cand = key;
  if (V.streak < 2) return;
  vStatus('lock', 'يتابع');
  const p = IX.wordPage.get(key);
  if (p === page - 1) {                           // reciter is on the previous page
    V.prevPageStreak++;
    if (Date.now() - V.lastTurn < 12000 && V.prevPageStreak >= 3) { V.cur = key; go(page - 1); V.prevPageStreak = 0; }
    return;
  }
  V.prevPageStreak = 0;
  V.cur = key;
  if (p === page + 1) { autoTurn(); return; }     // already reading the next page
  paintCur(); paintBars();
  if (key === IX.lastWord[page] && page < 604) autoTurn();
}
function autoTurn() { V.lastTurn = Date.now(); go(page + 1, true); }
async function voiceStart() {
  if (V.on) return; V.on = true; V.err = ''; vStatus('load', 'تحميل…');
  let prepared = null;
  // iOS/Android: create the audio context inside the tap, before any await
  if (voiceModReady) { try { prepared = voiceModReady.prepareMicrophone(); } catch (e) { prepared = null; } }
  dbg();
  try {
    const mod = await loadVoiceMod();
    if (!prepared) { try { prepared = mod.prepareMicrophone(); } catch (e) { prepared = null; } }
    if (!V.tl) { if (tlP) vStatus('load', 'تجهيز…'); await prepTilawa(); }
    if (!V.on) { if (prepared) prepared.release(); return; }
    V.sess = V.tl.startFreeRecitation({ minConfidence: 0.6 });
    V.sess.subscribe(onVoiceEvent);
    V.info = (V.tl.model && (V.tl.model.tier + '/' + V.tl.model.backend)) || V.info;
    const lo = { onLevel: db => { V.level = db; if (!V._lt || Date.now() - V._lt > 400) { V._lt = Date.now(); dbg(); } } };
    if (prepared) lo.prepared = prepared;
    V.mic = await V.tl.listen(V.sess, lo);
    V.cur = 0; V.cand = 0; V.streak = 0; V.n = 0; vStatus('acq', 'يستمع…'); dbg();
    lockScreen();
    S.ev.push({ id: uid(), k: 'vs', d: todayIso(), hk: hk(), t: Date.now() }); save();
  } catch (e) {
    V.on = false; if (prepared && prepared.release) try { prepared.release(); } catch (x) { }
    const r = e && e.reason;
    vStatus('err', r === 'denied' ? 'الميكروفون مرفوض' : r === 'insecure-context' || r === 'unavailable' ? 'الميكروفون غير متاح هنا' : 'تعذّر تشغيل الصوت');
    V.err = (e && (e.name || '') + ': ' + (e.message || e.reason || e)) || 'unknown'; console.error('voice', e);
    $('note').textContent = 'سبب تعذّر الصوت: ' + V.err; dbg();
    if (!prayer) toast(r === 'denied' ? 'اسمح للتطبيق باستخدام الميكروفون من إعدادات المتصفح' : location.hostname.endsWith('claude.ai') || location.hostname.endsWith('claudeusercontent.com') ? 'المتابعة الصوتية لا تعمل داخل Claude؛ افتح رابط التطبيق المستقل.' : 'تعذّر تشغيل الصوت. تأكد من الاتصال بالإنترنت أول مرة لتنزيل نموذج الصوت.');
  }
}
async function voiceStop() {
  V.on = false; const m = V.mic; V.mic = null; V.sess = null; V.cur = 0;
  try { if (m) await m.stop(); } catch (e) { }
  S.ev.push({ id: uid(), k: 've', d: todayIso(), hk: hk(), t: Date.now() }); save();
  vStatus('off', 'تشغيل الصوت'); paintCur(); paintBars(); dbg();
}
if (location.hostname === 'localhost') window.__wird = { V, onVoiceEvent, go: p => go(p), get page() { return page; }, IX: () => IX };
$('vBtn').onclick = e => { e.stopPropagation(); V.on ? voiceStop() : voiceStart(); };

/* ---------- boot ---------- */
window.addEventListener('resize', () => { if (M) fit(M.pages[page - 1].length); });
applyLook();
(self.MUSHAF ? Promise.resolve(self.MUSHAF) : fetch('mushaf.json').then(r => r.json())).then(m => {
  M = m; IX = WC.buildIndex(M); refreshDay();
  let fresh = true; try { fresh = !localStorage.getItem(KEY); } catch (e) { }
  // same wird day: reopen on the last page. A new wird day: open today's juz only if the last juz was finished;
  // otherwise stay where the reading stopped (e.g. midnight passed mid-wird) and offer today's juz in a banner
  if (fresh) page = IX.juzPages[W.juz][0];
  else if (S.pday && S.pday !== dayKey()) { if (juzDone(page)) page = IX.juzPages[W.juz][0]; else setTimeout(offerToday, 800); }
  S.pday = dayKey();
  const qp = +new URLSearchParams(location.search).get('p'); if (qp >= 1 && qp <= 604) page = qp;
  S.page = page; save(); render();
  // warm up the voice engine in the background (only for someone who has used voice before, so no download for others)
  setTimeout(() => { if (location.protocol !== 'https:' && location.hostname !== 'localhost') return; const used = (S.ev || []).some(e => e.k === 'vs');
    (used ? prepTilawa() : loadVoiceMod()).catch(() => {}); }, 1500);
  if (location.hostname === 'localhost' && /menu=1/.test(location.search)) openMenu();
  setInterval(() => { const old = H.key + H.d; refreshDay(); if (old !== H.key + H.d) paintBars(); }, 60000);
}).catch(e => { $('msg').textContent = 'تعذّر تحميل بيانات المصحف. (' + (e && e.message || e) + ')'; });
window.addEventListener('error', e => { const m = $('msg'); if (m && !M) m.textContent = 'خطأ: ' + e.message; });
})();
