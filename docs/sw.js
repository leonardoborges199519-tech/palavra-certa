// Deixa o jogo abrir sem internet (o online continua precisando de internet).
// Sempre tenta buscar a versão nova primeiro; se não tiver internet, usa a guardada.
const CACHE = "palavra-certa-v3.0.0";
const ARQUIVOS = ["./", "./index.html", "./jogo.js", "./moeda.js", "./online.js", "./voz.js", "./palavras.js", "./temas.js", "./manifest.webmanifest", "./sobre.html", "./privacidade.html",
  "./icone-192.png", "./icone-512.png", "./favicon.png", "./vendor/firebase-app-compat.js", "./vendor/firebase-auth-compat.js", "./vendor/firebase-database-compat.js", "./vendor/qrcode.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // Firebase e fontes passam direto
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then(r => { // no-cache: confere com o servidor se mudou (evita os 10 min de cache do GitHub Pages)
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("./index.html")))
  );
});
