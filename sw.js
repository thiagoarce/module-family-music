/* Family Media v2.10.1: cache only public app shell, never user data or media. */
const RELEASE="2.10.1", CACHE="family-media-shell-v21010";
const PREFIX="family-media-shell-";
const STATIC=["/study-explore.css?v=2900","/study-explore.js?v=21000","/study-cues.js?v=2800","/study-timings.js?v=2800","/","/remote.html","/qr-local.js","/reader-remote.js?v=2600","/reader-remote.css?v=2600","/family-sync-core.js?v=2500","/pwa.js?v=21010","/offline-audio.js?v=199","/vendor/jszip-3.10.1.min.js","/epub-reader.js?v=21010","/bible-text.js?v=21010","/essential-library.js?v=21010","/meeting-weeks.js?v=21000","/meeting-prep.js?v=21000","/music-order.js?v=2800","/meeting-prep.css?v=21000","/meeting-material.js?v=2700","/meeting-study.js?v=2320","/midweek-study.js?v=2322","/congregation-study.js?v=2800","/daily-reader.js?v=2314","/study-audio.js?v=2700","/study-gallery.js?v=2326","/manifest.webmanifest","/icons/family-180.png","/icons/family-192.png","/icons/family-512.png"];
const PAGES=new Map([["/","/"],["/index.html","/"],["/remote.html","/remote.html"],["/remote","/remote.html"]]);
const ASSETS=new Set(STATIC.filter(x=>x!=="/"&&x!=="/remote.html"));
function cacheKey(request,origin){
 if(request.method!=="GET"||request.headers.has("Range")||request.headers.has("Authorization"))return "";
 const url=new URL(request.url);
 if(url.origin!==origin)return "";
 if(request.mode==="navigate")return !url.search&&PAGES.has(url.pathname)?PAGES.get(url.pathname):"";
 return ASSETS.has(url.pathname+url.search)?url.pathname+url.search:"";
}
function isShell(key){return key==="/"||key==="/remote.html";}
async function matchesRelease(response){if(!response||!response.ok)return false;try{return (await response.clone().text()).includes('<meta name="family-media-version" content="'+RELEASE+'">');}catch{return false;}}
self.addEventListener("install",event=>{event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(STATIC.map(path=>new Request(path,{cache:"reload",credentials:"omit"})));for(const path of ["/","/remote.html"]){if(!await matchesRelease(await cache.match(path))){await caches.delete(CACHE);throw Error("Inconsistent app shell release");}}})());});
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
   if(res.ok&&res.type!=="opaque"&&!res.redirected&&(!isShell(key)||await matchesRelease(res))){try{await cache.put(key,res.clone());}catch{}}
   if(res.status>=500){const saved=await cache.match(key);if(saved)return saved;}
   return res;
  }catch(e){
   const saved=await cache.match(key);if(saved)return saved;
   return new Response("Family Media: conexão indisponível.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  }
 })());
});
