/* Family Media v1.9.5: cache only public app shell, never user data or media. */
const CACHE="family-media-shell-v195";
const PREFIX="family-media-shell-";
const STATIC=["/","/remote.html","/qr-local.js","/family-sync-core.js?v=14","/pwa.js?v=195","/manifest.webmanifest","/icons/family-180.png","/icons/family-192.png","/icons/family-512.png"];
const PAGES=new Map([["/","/"],["/index.html","/"],["/remote.html","/remote.html"],["/remote","/remote.html"]]);
const ASSETS=new Set(STATIC.filter(x=>x!=="/"&&x!=="/remote.html"));
function cacheKey(request,origin){
 if(request.method!=="GET"||request.headers.has("Range")||request.headers.has("Authorization"))return "";
 const url=new URL(request.url);
 if(url.origin!==origin)return "";
 if(request.mode==="navigate")return !url.search&&PAGES.has(url.pathname)?PAGES.get(url.pathname):"";
 return ASSETS.has(url.pathname+url.search)?url.pathname+url.search:"";
}
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(STATIC.map(path=>new Request(path,{cache:"reload",credentials:"omit"})))));});
// Don't replace a running player's worker automatically.
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("message",event=>{if(event.data&&event.data.type==="ACTIVATE_FAMILY_UPDATE")self.skipWaiting();});
self.addEventListener("fetch",event=>{
 const key=cacheKey(event.request,self.location.origin);if(!key)return;
 // Network first so deployments stay fresh. Only the public, allowlisted shell is stored.
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{
   const res=await fetch(event.request);
   if(res.ok&&res.type!=="opaque"&&!res.redirected){try{await cache.put(key,res.clone());}catch{}}
   if(res.status>=500){const saved=await cache.match(key);if(saved)return saved;}
   return res;
  }catch(e){
   const saved=await cache.match(key);if(saved)return saved;
   return new Response("Family Media: conexão indisponível.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  }
 })());
});
