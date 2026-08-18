// ============================================================
// KITRUNPE — Service Worker
// Cache do "app shell" pra abrir rápido e funcionar offline.
// ============================================================

// Suba este número sempre que publicar uma nova versão do site,
// assim o cache antigo é descartado automaticamente.
const CACHE_VERSION = 'v1';
const CACHE_NAME = 'kitrunpe-cache-' + CACHE_VERSION;

// Arquivos do "esqueleto" do app — o que precisa estar disponível
// mesmo sem internet.
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/favicon-16.png',
  './favicon.ico'
];

// ---------- instalação: baixa e guarda o app shell ----------
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(APP_SHELL);
      })
      .catch(function (err) {
        console.warn('[SW] Falha ao cachear o app shell:', err);
      })
  );
  self.skipWaiting();
});

// ---------- ativação: limpa caches de versões antigas ----------
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) { return key !== CACHE_NAME; })
          .map(function (key) { return caches.delete(key); })
      );
    })
  );
  self.clients.claim();
});

// ---------- fetch: cache-first pro app shell, com atualização em segundo plano ----------
self.addEventListener('fetch', function (event) {
  var request = event.request;

  // Só mexe em requisições GET do mesmo site.
  if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) {
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      var networkFetch = fetch(request)
        .then(function (response) {
          // Só guarda respostas válidas (200 OK, mesma origem).
          if (response && response.status === 200 && response.type === 'basic') {
            var responseClone = response.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(function () {
          // Sem internet e sem cache: devolve ao menos a home,
          // pra não quebrar a navegação.
          return cached || caches.match('./index.html');
        });

      // Mostra o que já está em cache na hora (rápido), e atualiza
      // o cache por trás pra próxima visita.
      return cached || networkFetch;
    })
  );
});
