const CACHE_NAME = 'ledwall-tools-v7'; // v7: pixel map video; v6: modalità ?lite; v5: multilingua (UI IT/EN, documenti IT/EN/ES/FR/DE), file separati
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './style.css',
  './i18n.js',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './img/logo.png',
  './img/logo-white.png',
  './img/foto-base-1.jpg',
  './img/foto-base-2.jpg',
  './img/foto-spalle-1.jpg',
  './img/foto-spalle-2.jpg'
];

// Installazione e salvataggio dei file in cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS_TO_CACHE))
      .then(() => self.skipWaiting())
  );
});

// Attivazione e pulizia vecchie cache
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keyList) => Promise.all(keyList.map((key) => {
      if (key !== CACHE_NAME) return caches.delete(key);
    }))).then(() => self.clients.claim())
  );
});

// Pagina (index.html): prima la rete, così gli aggiornamenti arrivano subito; se offline usa la cache.
// Altri file (icone, manifest): prima la cache.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((response) => response || fetch(req))
  );
});
