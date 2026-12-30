// One first-party app; no cached live page content, requests or user data.
const CACHE_PREFIX='lumina-app-offline-';
const CACHE=CACHE_PREFIX+'v1';
const OFFLINE='/offline-app.html';
const PUBLIC_ROUTES=new Set(["/", "/index.html", "/231-gates.html", "/about.html", "/aleph-track.html", "/bet-track.html", "/bridge-campaign.html", "/bridge-of-letters.html", "/discover.html", "/gematria.html", "/gimel-track.html", "/hidden-threads.html", "/jewish-study.html", "/letter-lab.html", "/letter-vowel-foundations.html", "/noahide-parcha.html", "/placement-quick-check.html", "/root-explorer.html", "/script-museum.html", "/sources.html", "/study.html", "/teacher-guide.html", "/teacher-resources.html", "/torah-engine.html", "/week-1-teaching-packet.html", "/word-garden.html", "/install-app.html", "/hebrew-challenges.html"]);
// Netlify serves the same public documents at extensionless URLs.
// Derive only exact aliases from the existing allowlist, never arbitrary paths.
const PUBLIC_NAVIGATIONS=new Set([...PUBLIC_ROUTES,...[...PUBLIC_ROUTES].filter(path=>path.endsWith('.html')).map(path=>path.slice(0,-5))]);
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const response=await fetch(OFFLINE,{credentials:'omit',cache:'reload',redirect:'error'});
    if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))throw Error('Offline shell unavailable');
    const cache=await caches.open(CACHE);await cache.put(OFFLINE,response);
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys())if(name.startsWith(CACHE_PREFIX)&&name!==CACHE)await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  // Only known same-origin document navigations. Everything else, including
  // Sefaria, Chavruta, POSTs, indexed Torah, authenticated or query-bearing URLs,
  // downloads and remote assets bypasses the worker completely.
  if(request.method!=='GET'||request.mode!=='navigate'||url.origin!==self.location.origin||
    url.search||!PUBLIC_NAVIGATIONS.has(url.pathname)||request.headers.has('authorization'))return;
  event.respondWith((async()=>{
    try{return await fetch(request,{cache:'no-store'});}
    catch{
      const cached=await (await caches.open(CACHE)).match(OFFLINE);
      return cached||new Response('LuminaNexus needs an internet connection. Reconnect and try again.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
});
