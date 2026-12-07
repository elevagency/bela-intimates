// Bela Intimates: guarda as telas para abrir rápido e sem internet. Dados (Apps Script) nunca ficam aqui.
const VERSAO = 'bela-1.0.0';
const ARQUIVOS = ['./', 'index.html', 'painel.html', 'css/loja.css', 'css/painel.css', 'js/config.js', 'js/nucleo.js', 'js/banco-local.js', 'js/comum.js', 'js/loja.js', 'js/painel.js', 'assets/icone.svg', 'manifest.webmanifest', 'manifest-painel.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Rede primeiro (versão nova sempre que houver internet), cópia guardada quando estiver offline.
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(VERSAO).then((k) => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
