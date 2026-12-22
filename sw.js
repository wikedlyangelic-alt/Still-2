// Still 2: keeps the app working offline. Your entries live in the phone's storage and in Supabase, not in this cache.
const CACHE = 'still2-v32';
const V = '?v=32';
// Fonts never change, so they keep a cache of their own that survives updates.
const FONTS = 'still2-fonts';
// The page asks for every script and style with the version on the end, so a phone can never mix old and new files.
const CORE = ['./', './index.html', './app.css' + V, './app.js' + V, './icons.js' + V, './eclipse.js' + V, './vendor/supabase.js' + V, './moon.webp' + V, './manifest.webmanifest', './icon-eclipse-192.png', './icon-eclipse-512.png', './apple-touch-icon-eclipse.png', './badge-96.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('still2-') && k !== CACHE && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') { return; }
  const url = new URL(req.url);
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (fonts) {
    // Fonts: use the saved copy, fetch and save it the first time.
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(FONTS).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  if (url.origin !== self.location.origin) { return; }
  // Scripts, styles and pictures carry their version in the address, so a saved copy is always the right one: use it straight away.
  if (url.search.startsWith('?v=')) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(new Request(req, { cache: 'no-cache' })).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  // The page itself: ask the network first, so updates arrive, but give up waiting after 2.5 seconds on a weak signal and open
  // the saved copy (version 31: it used to wait as long as the network took, with every word already on the phone).
  const page = req.mode === 'navigate', key = page ? './index.html' : req;
  const fresh = fetch(page ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(req, { cache: 'no-cache' })).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
    return res;
  });
  const saved = () => caches.match(key).then((hit) => hit || (page ? caches.match('./index.html') : undefined));
  event.waitUntil(fresh.catch(() => {}));
  event.respondWith(new Promise((resolve, reject) => {
    const slow = setTimeout(() => saved().then((hit) => { if (hit) { resolve(hit); } }), 2500);
    fresh.then((res) => { clearTimeout(slow); resolve(res); }, (err) => { clearTimeout(slow); saved().then((hit) => (hit ? resolve(hit) : reject(err)), reject); });
  }));
});

// Reminders: Supabase sends a Web Push message; show it as a notification.
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  const title = d.title || 'Still';
  event.waitUntil(self.registration.showNotification(title, {
    body: d.body || 'What are you grateful for right now?',
    icon: './icon-eclipse-192.png',
    badge: './badge-96.png',
    tag: d.tag || 'still-reminder',
    renotify: true,
    data: { url: d.url || './' },
  }));
});

// Tapping a reminder opens Still on Write (or brings the open app to the front).
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
        c.postMessage({ type: 'still-reminder', url: target });
        return c.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});
