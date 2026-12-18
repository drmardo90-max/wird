/* retired: HIFZ moved to /hifz/ */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hifz-shell-')).map(k => caches.delete(k)))).then(() => self.registration.unregister())));
