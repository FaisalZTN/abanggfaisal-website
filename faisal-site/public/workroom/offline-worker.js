const offlinePage = `<!doctype html>
<html lang="id">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Workroom · Koneksi terputus</title>
<style>
  :root { color-scheme: light dark; font: 16px system-ui, sans-serif; }
  body { display: grid; place-items: center; min-height: 100vh; min-height: 100dvh; margin: 0; background: #101012; color: #f1f1f3; }
  main { width: min(26rem, calc(100% - 3rem)); padding-block: 2rem; }
  h1 { font-size: clamp(1.6rem, 6vw, 2.15rem); margin: .4rem 0; }
  p { line-height: 1.55; }
  .brand { font-weight: 650; }
  .ekg { display: block; width: 7rem; height: 3rem; color: #ee8a5e; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linejoin: round; stroke-linecap: round; }
  .trace { display: none; }
  a { display: inline-flex; align-items: center; min-height: 44px; padding-inline: 1rem; color: inherit; border: 1px solid currentColor; border-radius: .75rem; text-decoration: none; }
  a:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
  @media (prefers-color-scheme: light) {
    body { background: #f7f8fc; color: #192439; }
    .ekg { color: #a8472b; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .ekg path:first-child { opacity: .5; }
    .trace { display: inline; stroke-width: 2.35; stroke-dasharray: 18 82; animation: sweep 1.15s linear 3; }
    @keyframes sweep { to { stroke-dashoffset: -100; } }
  }
</style>
<main>
  <p class="brand">Faysaruworks.</p>
  <svg class="ekg" viewBox="0 0 64 24" aria-hidden="true" focusable="false">
    <path d="M1 13h13l4-4 4 4h5l5-11 6 20 5-9h20"/>
    <path class="trace" pathLength="100" d="M1 13h13l4-4 4 4h5l5-11 6 20 5-9h20"/>
  </svg>
  <h1>Koneksi terputus</h1>
  <p>Sambungkan perangkat ke internet, lalu coba buka kembali halaman Workroom ini.</p>
  <a href="">Coba lagi</a>
</main>
<script>document.querySelector('main a').addEventListener('click', event => { event.preventDefault(); location.reload(); });</script>
</html>`;

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.mode !== 'navigate' || request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // Always request the protected page from the network. The fallback contains no Workroom data.
  event.respondWith(fetch(request).catch(() => new Response(offlinePage, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-LvYwPbAHbdMQPUxyN9riDrrZdEm7deeld2AtumCig98='; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  })));
});
