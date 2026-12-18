/* HIFZ service worker: app shell (network first); audio, fonts and UI fonts cache first */
const VERSION = '4.0.0';
const SHELL = 'hifz-shell-' + VERSION, AUDIO = 'hifz-audio-v1', FONTS = 'hifz-fonts-v1', UI = 'hifz-ui-v1';
const FILES = ['./', 'index.html', 'mushaf.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hifz-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('quran-qcf4')) { e.respondWith(cacheFirst(FONTS, e.request)); return; }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { e.respondWith(cacheFirst(UI, e.request)); return; }
  if (u.hostname === 'everyayah.com') { e.respondWith(audio(e.request)); return; }
  if (u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(SHELL).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
async function cacheFirst(name, req) {
  const c = await caches.open(name); const hit = await c.match(req.url); if (hit) return hit;
  const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req.url, r.clone()); return r;
}
/* every ayah heard once is kept for offline use; Range requests are answered from the cached file */
async function audio(req) {
  const c = await caches.open(AUDIO); let hit = await c.match(req.url);
  if (!hit) {
    let r; try { r = await fetch(req.url, { mode: 'cors' }); } catch (x) { return fetch(req); }
    if (!r.ok) return r; await c.put(req.url, r.clone()); hit = r;
  }
  const range = req.headers.get('range'); if (!range) return hit;
  const buf = await hit.clone().arrayBuffer(); const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = +m[1] || 0, end = m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
