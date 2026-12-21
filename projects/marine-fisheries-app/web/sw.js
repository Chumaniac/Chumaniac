'use strict';
const CACHE='marine-shell-v48';
const ASSETS=['/','/index.html','/style.css?v=43','/app.js?v=45','/charts.js?v=35','/fonts/inter-latin-variable.woff2'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('marine-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Serve one complete version of the static shell. Session and API requests always bypass it.
self.addEventListener('fetch',event=>{
 const {request}=event,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||!ASSETS.includes(url.pathname+url.search))return;
 event.respondWith(caches.match(request,{cacheName:CACHE}).then(hit=>hit||fetch(request)));
});
