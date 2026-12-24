/* Painel do Tempo — service worker
   Guarda a "casca" do app (tela, ícone) para abrir rápido e mesmo com
   internet ruim. Os dados vêm sempre do Apps Script (não ficam aqui).
   Ao mudar algo no index.html, o app pega a versão nova sozinho na
   próxima vez que abrir com internet. */
var CACHE = "painel-ejc-v1";
var ARQUIVOS = ["./", "./index.html", "./manifest.json", "./icone.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARQUIVOS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// Arquivos do próprio app: tenta a internet primeiro (pega atualizações);
// sem internet, usa a cópia guardada. Chamadas ao Apps Script passam direto.
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(function (resp) {
      if (resp && resp.ok) { var copia = resp.clone(); caches.open(CACHE).then(function (c) { c.put(req, copia); }); }
      return resp;
    }).catch(function () {
      return caches.match(req).then(function (r) { return r || caches.match("./index.html"); });
    })
  );
});

// Tocar na notificação abre (ou traz para frente) o painel.
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (lista) {
    for (var i = 0; i < lista.length; i++) { if ("focus" in lista[i]) return lista[i].focus(); }
    return self.clients.openWindow("./");
  }));
});
