// 플로우보드 서비스워커: 홈 화면 앱 + 푸시 알림
const CACHE = 'fb-shell-v2';
const SHELL = ['/offline.html', '/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// 화면 이동은 항상 네트워크 먼저, 끊기면 오프라인 안내 (데이터는 캐시하지 않음)
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')));
});
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let m = { title: '플로우보드', body: '확인할 일이 생겼어요', url: '/hub' };
    try { const r = await fetch('/api/hub?pulse=1', { credentials: 'include', cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (j && j.title) m = j; } } catch (_) { /* 기본 문구 */ }
    await self.registration.showNotification(m.title, { body: m.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: 'flowboard', renotify: true, data: { url: m.url || '/hub' } });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/hub';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) { await c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  })());
});
