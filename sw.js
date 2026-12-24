/* Painel EJC — recebe os avisos com a tela bloqueada e abre o app sem internet. */
var CAIXA = "painel-ejc-1";
var API = new URL(location.href).searchParams.get("api") || "";
var ARQUIVOS = ["./", "config.js", "manifest.json", "icone.png", "selo.png"];

self.addEventListener("install", function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CAIXA).then(function(c){ return Promise.all(ARQUIVOS.map(function(a){ return c.add(new Request(a, { cache:"no-cache" })).catch(function(){}); })); }));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k.indexOf("painel-ejc-") === 0 && k !== CAIXA; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); }));
});
/* Sempre tenta a versão nova; sem sinal (ou demorando 5 s), usa a guardada. */
self.addEventListener("fetch", function(e){
  var u = new URL(e.request.url);
  if(e.request.method !== "GET" || u.origin !== location.origin || u.href.indexOf(self.registration.scope) !== 0) return;
  var pagina = e.request.mode === "navigate", chave = pagina ? "./" : u.origin + u.pathname;
  e.respondWith(caches.open(CAIXA).then(function(c){
    var rede = fetch(pagina ? u.href : e.request, { cache:"no-cache" }).then(function(r){ if(r.ok) c.put(chave, r.clone()); return r; });
    return c.match(chave).then(function(g){
      if(!g) return rede;
      return Promise.race([rede, new Promise(function(ok){ setTimeout(function(){ ok(g); }, 5000); })]).catch(function(){ return g; });
    });
  }));
});

function buscarTexto(){   // reserva: o aviso chegou sem texto
  if(!API) return Promise.resolve(null);
  return self.registration.pushManager.getSubscription().then(function(s){
    return s && fetch(API, { method:"POST", credentials:"omit", headers:{ "Content-Type":"text/plain;charset=utf-8" }, body:JSON.stringify({ n:"ultimoAviso", a:[s.endpoint], c:{} }) }).then(function(r){ return r.json(); }).then(function(j){ return j.r; });
  }).catch(function(){ return null; });
}
self.addEventListener("push", function(e){
  var m = null; try{ m = e.data ? e.data.json() : null; }catch(x){}
  e.waitUntil((m ? Promise.resolve(m) : buscarTexto()).then(function(m){
    m = m || { t:"Painel EJC", b:"Há uma novidade no painel. Toque para ver.", tag:"geral" };
    var med = m.tipo === "medico";
    return self.registration.showNotification(m.t, {
      body: m.b || "", tag: m.tag || "geral", renotify: !m.calmo, silent: !!m.calmo, icon: "icone.png", badge: "selo.png", lang: "pt-BR",
      requireInteraction: med, data: { aba: m.aba || "agora" },
      vibrate: m.calmo ? undefined : med ? [700,200,700,200,700,200,1200] : [250,120,250]
    });
  }));
});
self.addEventListener("notificationclick", function(e){
  e.notification.close();
  var aba = (e.notification.data || {}).aba || "agora";
  e.waitUntil(self.clients.matchAll({ type:"window", includeUncontrolled:true }).then(function(cs){
    if(cs.length) return cs[0].focus().then(function(c){ (c || cs[0]).postMessage({ aba:aba }); });
    return self.clients.openWindow("./?aba=" + aba);
  }));
});
