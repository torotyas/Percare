/* Offline cache for the app shell (all data lives in IndexedDB on the device). */
/* I-010: Cloudflare Pages redirects /index.html to / (308). A redirected response cannot be used for a navigation,
   so ./index.html is cached and matched as ./ and any redirected response is rebuilt before it is served. */
const VER='petcare-v27-2027.1.5';
const SHELL=['./','css/style.css','css/theme-passport.css',
  'css/theme-premium.css','fonts/GenSenRounded2TW-R.woff2','fonts/GenSenRounded2TW-M.woff2','img/bobby.webp','img/doudou.webp','img/doudou.svg','js/diagnostics.js','js/species.js','js/db.js','js/platform.js','js/core.js','js/ui-chrome.js',
  'js/premium-ux.js','js/pets.js','js/track.js','js/care.js','js/passport.js','js/summary.js','js/sos-card.js','js/sos.js','js/ai-safety.js','js/ai-normalize.js','js/ai-client.js','js/ai-local.js','js/quick-observe.js','js/home.js','js/ai.js','js/demo-data.js','js/ai-preventive.js','js/next-action.js','js/weekly.js','js/vet-pack.js','js/intro.js','js/boot.js','vendor/qrcode.js','vendor/jspdf.umd.min.js','version.json','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
function cleanKey(u){ u=new URL(u,self.location.href); if(/\/index\.html$/.test(u.pathname)) u.pathname=u.pathname.slice(0,-'index.html'.length); return u.href; }
async function noRedirect(r){ if(!r||!r.redirected) return r; const h=new Headers(r.headers); h.delete('content-encoding'); h.delete('content-length'); return new Response(await r.blob(),{status:r.status,statusText:r.statusText,headers:h}); }
self.addEventListener('install',e=>{ e.waitUntil(caches.open(VER).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VER).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{ const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin) return;
  e.respondWith(caches.match(cleanKey(e.request.url),{ignoreSearch:true}).then(hit=>hit?noRedirect(hit):fetch(e.request).then(noRedirect).catch(()=>caches.match('./')))); });
self.addEventListener('notificationclick',e=>{ e.notification.close(); e.waitUntil(self.clients.matchAll({type:'window'}).then(cs=>cs.length?cs[0].focus():self.clients.openWindow('./#care'))); });
