/* Grabby Go: only immutable app shell files are eligible for offline caching. */
"use strict";
const REVISION="668328e75eb16335";
const PREFIX="grab-go-static-";
const CACHE=PREFIX+REVISION;
const SCOPE=new URL("./",self.location.href);
const urls=["index.html","manifest.webmanifest","icon-192.png","icon-512.png"].map(p=>new URL(p,SCOPE).href);
const [page]=urls;
const allowed=new Set(urls);

self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(urls.map(url=>new Request(url,{cache:"reload",credentials:"same-origin"})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const requested=new URL(event.request.url);
  if(requested.origin!==SCOPE.origin)return;
  const requestedPath=new URL(requested.pathname,requested.origin).href;
  let key=null;
  if(event.request.mode==="navigate"&&(requestedPath===SCOPE.href||requestedPath===page))key=page;
  else if(allowed.has(requested.href))key=requested.href;
  if(!key)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(key);
    return cached||fetch(new Request(key,{cache:"reload",credentials:"same-origin"}));
  })());
});
self.addEventListener("message",event=>{
  if(event.data?.type!=="grab-go-offline-status"||!event.ports?.[0])return;
  const originClient=event.source?.url;
  if(typeof originClient!=="string"||!originClient.startsWith(SCOPE.href))return;
  const port=event.ports[0];
  event.waitUntil((async()=>{
    try{
      const cache=await caches.open(CACHE);
      let present=await Promise.all(urls.map(u=>cache.match(u)));
      if(present.some(r=>!r)){
        try{
          await cache.addAll(urls.filter((_,i)=>!present[i]).map(url=>new Request(url,{cache:"reload",credentials:"same-origin"})));
          present=await Promise.all(urls.map(u=>cache.match(u)));
        }catch{}
      }
      port.postMessage({ready:present.every(r=>Boolean(r?.ok)),revision:REVISION});
    }catch{port.postMessage({ready:false,revision:REVISION});}
  })());
});
