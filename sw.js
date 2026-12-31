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

/* Notifications (etape 72) : affichees par l'appareil, meme quand DawaCore est ferme. */
self.addEventListener('push', e => e.waitUntil((async () => {
  let d = {}; try{ d = e.data ? e.data.json() : {}; }catch(err){}
  const l = await self.clients.matchAll({type:'window', includeUncontrolled:true});
  if(d.essai) l.forEach(c => c.postMessage({dcRecu:true}));
  // DawaCore est deja sous les yeux de la personne : il affiche lui-meme la nouveaute (sauf sur iPhone, qui exige toujours une notification)
  if(!d.essai && l.some(c => c.focused && c.visibilityState === 'visible') && !/iPhone|iPad|Macintosh/.test(self.navigator.userAgent || '')) return;
  await self.registration.showNotification(d.titre || 'DawaCore', {
    body: d.texte || 'Ouvrez DawaCore pour voir la nouveaut\u00e9.', icon: 'icon-192.png', lang: 'fr',
    tag: 'dc-' + (d.groupe || 'info'), data: {id: d.id || null}, vibrate: [200, 100, 200]
  });
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const id = e.notification.data && e.notification.data.id;
  e.waitUntil((async () => {
    const l = await self.clients.matchAll({type:'window', includeUncontrolled:true});
    const c = l.find(x => x.url.startsWith(self.registration.scope));
    if(c){ try{ await c.focus(); if(id) c.postMessage({dcNotif:id}); return; }catch(err){} }
    await self.clients.openWindow(self.registration.scope + (id ? '#notif=' + id : ''));
  })());
});
