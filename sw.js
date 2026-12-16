/* ContraGames Service Worker — 0ms Shell + Game HTML + Loader + Cover Cache */
const SHELL_CACHE = 'cg-shell-v7';

function isShellAsset(pathname) {
  if (pathname === '/' || pathname.endsWith('/index.html')) return true;
  if (/\.(?:css|svg|png|webp|ico)$/i.test(pathname)) return true;
  if (/\/js\/(?:app|cg-loader)\.js$/i.test(pathname)) return true;
  if (/\/games\/[^/]+\/Build\/[^/]+\.loader\.js$/i.test(pathname)) return true;
  return false;
}

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k.startsWith('cg-shell-') && k !== SHELL_CACHE).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept large game payload streams; ContraWebGL manages them in cg-webgl-v1.
  if (/\.(?:cgz(?:\.part\d+)?|unityweb|wasm|data)$/i.test(url.pathname)) return;

  if (url.pathname.endsWith('/games.json')) {
    event.respondWith(
      fetch(req).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  if (!isShellAsset(url.pathname)) return;

  event.respondWith(
    caches.open(SHELL_CACHE).then(async cache => {
      const cached = await cache.match(req, { ignoreSearch: false });
      const network = fetch(req).then(res => {
        if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      }).catch(() => null);
      if (cached) return cached;
      const fresh = await network;
      return fresh || fetch(req);
    })
  );
});
