const cacheName='tempo-ppl-v1'
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','./index.html','./manifest.webmanifest','./apple-touch-icon.png','./icon.png'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
e.respondWith((async()=>{const cache=await caches.open(cacheName)
try{const r=await fetch(e.request);if(r.ok)await cache.put(e.request,r.clone());return r}
catch{return await cache.match(e.request,{ignoreSearch:true})||Response.error()}})())})
