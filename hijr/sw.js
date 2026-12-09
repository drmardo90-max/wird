/* Al-Hijr service worker: app shell (network first), audio + fonts cache first */
const VERSION = '3.1.0';
const SHELL = 'hijr-shell-' + VERSION, AUDIO = 'hijr-audio-v1', FONTS = 'hijr-fonts-v1', UI = 'hijr-ui-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
const AUDIO_FILES = Array.from({ length: 99 }, (_, i) => 'audio/015' + String(i + 1).padStart(3, '0') + '.mp3');
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hijr-shell-') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(() => { // fill the audio cache in the background so the app works offline
      caches.open(AUDIO).then(async c => { for (const f of AUDIO_FILES) { const u = new URL(f, self.registration.scope).href; if (!(await c.match(u))) { try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch (x) { } } } });
    }));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('quran-qcf4')) { e.respondWith(cacheFirst(FONTS, e.request)); return; }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { e.respondWith(cacheFirst(UI, e.request)); return; }
  if (u.origin !== location.origin) return;
  if (u.pathname.includes('/audio/')) { e.respondWith(audio(e.request)); return; }
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(SHELL).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
async function cacheFirst(name, req) {
  const c = await caches.open(name); const hit = await c.match(req.url); if (hit) return hit;
  const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req.url, r.clone()); return r;
}
async function audio(req) { // serve whole file from cache (also answers Range requests)
  const c = await caches.open(AUDIO); let hit = await c.match(req.url);
  if (!hit) { const r = await fetch(req.url); if (!r.ok) return r; await c.put(req.url, r.clone()); hit = r; }
  const range = req.headers.get('range'); if (!range) return hit;
  const buf = await hit.clone().arrayBuffer(); const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = +m[1] || 0, end = m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
