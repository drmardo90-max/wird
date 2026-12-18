/* WIRD service worker: app shell precache + cache-first fonts */
const VERSION = '1.4.7';
const SHELL = 'wird-shell-' + VERSION;
const FONTS = 'wird-fonts-v1';
const UI = 'wird-ui-v1';
const FILES = ['./', 'index.html', 'app.js', 'core.js', 'mushaf.js', 'themes.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'voice.js'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wird-shell-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('quran-qcf4')) { e.respondWith(cacheFirst(FONTS, e.request)); return; }
  if (u.hostname === 'tilawa.dev') { e.respondWith(cacheFirst('wird-voice-v1', e.request)); return; }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { e.respondWith(cacheFirst(UI, e.request)); return; }
  // voice engine files are large and versioned by path: keep them in a cache that survives app updates
  if (u.origin === location.origin && (u.pathname.includes('/tilawa/'))) { e.respondWith(cacheFirst('wird-voice-files-v1', e.request)); return; }
  if (u.origin === location.origin) {
    // network-first for the page so updates arrive; cache fallback offline
    // network first (updates arrive immediately), cache as offline fallback
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(SHELL).then(x => x.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  }
});
async function cacheFirst(name, req) {
  const c = await caches.open(name); const hit = await c.match(req.url); if (hit) return hit;
  const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req.url, r.clone()); return r;
}
