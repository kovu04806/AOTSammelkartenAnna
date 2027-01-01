var CACHE='aotkarten-v17';
var FILES=['./','index.html','style.css','cards.js','app.js','manifest.webmanifest','icons/kopf.svg','katze/schwanz.png','katze/koerper.png','katze/koerper-garnison.png','katze/koerper-polizei.png','katze/salut.png','katze/halsband-gold.png','titan/1.png','titan/arm-1.png','titan/2.png','titan/arm-2.png','titan/3.png','titan/arm-3.png','katze/auf.png','katze/zu.png','katze/mund.png','katze/lach.png','katze/li.png','katze/re.png','katze/halsband.png','katze/halsband-lena.png','katze/halsband-anna.png','katze/halsband-levi.png','katze/halsband-julia.png','icons/pirata-one.woff2','icons/icon.svg','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(FILES)}).then(function(){return self.skipWaiting()}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf('aotkarten-')===0&&k!==CACHE}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}));
});
// Erst das Netz fragen, damit neue Dateien sofort ankommen. Ohne Internet hilft der Speicher.
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.indexOf('/daten/')>=0)return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(function(res){
    if(res.ok){var cp=res.clone();caches.open(CACHE).then(function(c){c.put(e.request,cp)})}
    return res;
  }).catch(function(){return caches.match(e.request,{ignoreSearch:true})}));
});
