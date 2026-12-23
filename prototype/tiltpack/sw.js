// 인터넷이 없어도 열리게. 페이지는 늘 새것을 먼저 받고(없으면 저장본), 버전 번호가 붙은 파일은 저장본을 쓴다.
const V = 'tiltpack-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('tiltpack-') && k !== V) await caches.delete(k);
  await clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const mine = u.origin === location.origin && u.href.startsWith(self.registration.scope), font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!mine && !font) return;
  const fixed = font || u.searchParams.has('v'); // 바뀌지 않는 파일
  e.respondWith((async () => {
    const c = await caches.open(V), key = fixed ? e.request : u.origin + u.pathname;
    if (fixed) { const hit = await c.match(key); if (hit) return hit; }
    try {
      const r = await fetch(fixed ? e.request : new Request(u.href, { cache: 'no-cache' })); // 새 버전이 있는지 늘 물어본다
      if (r.ok || r.type === 'opaque') {
        await c.put(key, r.clone());
        if (mine && fixed) for (const k of await c.keys()) { const q = new URL(k.url); if (q.pathname === u.pathname && q.search !== u.search) await c.delete(k); } // 옛 버전 정리
      }
      return r;
    } catch (err) { const hit = await c.match(key) || await c.match(u.origin + u.pathname, { ignoreSearch: true }); if (hit) return hit; throw err; }
  })());
});
