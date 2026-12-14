/* DawaCore - petit service worker : permet l'installation comme application.
   Il va toujours chercher la version la plus recente sur internet ; la copie gardee en memoire ne sert
   qu'en secours, quand il n'y a pas de connexion. Les donnees (Supabase) ne passent jamais par ici. */
const CACHE = 'dawacore-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for(const k of await caches.keys()) if(k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if(r.method !== 'GET' || u.origin !== self.location.origin) return;   // seulement les fichiers de l'application
  e.respondWith((async () => {
    try{
      const res = await fetch(new Request(r.url, {cache:'no-cache', credentials:'same-origin', redirect:'follow'}));
      if(res && res.ok && res.type === 'basic'){ const c = await caches.open(CACHE); c.put(r.url, res.clone()).catch(() => {}); }
      return res;
    }catch(err){
      const m = (await caches.match(r.url, {ignoreSearch:true})) || (r.mode === 'navigate' ? ((await caches.match('./')) || (await caches.match('index.html'))) : undefined);
      if(m) return m;
      throw err;
    }
  })());
});
