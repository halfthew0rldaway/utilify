const CACHE_NAME = 'utilify-shell-v6.0.0';
const SHELL_ASSETS = [
    './',
    './index.html',
    './manifest.webmanifest',
    './assets/css/global.css',
    './assets/css/themes.css',
    './assets/css/components.css',
    './assets/css/animations.css',
    './assets/js/theme.js',
    './assets/js/toast.js',
    './assets/js/registry.js',
    './assets/js/search.js',
    './assets/js/layered-text.js',
    './assets/js/transitions.js',
    './assets/js/app.js',
    './assets/js/handoff.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(SHELL_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    // Network-first so deploys appear immediately; fall back to cache when offline.
    event.respondWith(
        fetch(req).then(res => {
            if (res && res.status === 200 && res.type === 'basic') {
                const clone = res.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(req, clone));
            }
            return res;
        }).catch(() => caches.match(req))
    );
});
