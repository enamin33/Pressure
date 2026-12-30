const CACHE='pressure-shell-v5';
const FILES=['./','index.html','style.css','app-v5.js','app.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','tesseract.min.js','worker.min.js','tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js','eng.traineddata.gz'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('pressure-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE);
  if(e.request.mode==='navigate'||u.pathname.endsWith('/app.js')){
   try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok){await c.put(e.request.mode==='navigate'?'./':e.request,r.clone());return r}}catch{}
   return await c.match(e.request.mode==='navigate'?'./':e.request)||Response.error();
  }
  const r=await c.match(e.request);if(r)return r;
  const response=await fetch(e.request);if(response.ok)await c.put(e.request,response.clone());return response;
 })());
});
