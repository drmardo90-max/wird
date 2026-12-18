/* retired: HIFZ moved to /hifz/ (caches are shared with the new app, so none are deleted) */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.registration.unregister()));
