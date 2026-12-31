// 투두앱: 저장해 둔 화면을 바로 열고, 새 버전 확인은 뒤에서
const NAME = 'checklist-shell', KEY = new URL('./', self.location).href;
async function refresh(clientId){
  const r = await fetch(KEY, {cache: 'no-cache'});
  if (!r.ok || r.redirected) return;
  const c = await caches.open(NAME), old = await c.match(KEY);
  const text = await r.clone().text();
  if (old && await old.text() === text) return;
  await c.put(KEY, r);
  if (old && clientId){ const w = await self.clients.get(clientId); if (w) w.postMessage('updated'); }
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(refresh()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate' || e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin + u.pathname !== KEY && u.origin + u.pathname !== KEY + 'index.html') return;
  const up = refresh(e.resultingClientId).catch(() => {});
  e.waitUntil(up);
  e.respondWith(caches.open(NAME).then(c => c.match(KEY)).then(r => r || fetch(e.request)));
});
