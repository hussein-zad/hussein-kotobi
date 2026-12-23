var CACHE = 'kotobi-v10';
var SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon.svg', 'chapters.json'];
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, {cache: 'reload'})).catch(function () {}); }));
  }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    /* يمسح كاشات التطبيق ده بس — مش كاشات باقي التطبيقات على نفس الدومين */
    return Promise.all(ks.filter(function (k) { return k.indexOf('kotobi-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* التحميل الجماعي بيتخطّى كاش التطبيق: الصوت بيتحفظ في كاش خاص بيه */
  if (req.headers.get('x-kotobi-bulk') === '1') { e.respondWith(fetch(req)); return; }
  /* التحميل الجماعي بيتخطّى الكاش ده: التطبيق بيحفظ الصوت في كاش خاص بيه */
  if (req.headers.get('x-kotobi-bulk') === '1') { e.respondWith(fetch(req)); return; }
  e.respondWith(caches.match(req, {ignoreSearch: true}).then(function (hit) {
    var net = fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy).catch(function () {}); });
      }
      return res;
    });
    if (hit) {
      /* بنسلّم المحفوظ فورًا وبنحدّثه في الخلفية، عشان أي تعديل يوصل من غير ما يعلّق التطبيق */
      net.catch(function () {});
      return hit;
    }
    return net.catch(function () {
      if (req.mode === 'navigate') return caches.match('index.html');
      return new Response('', {status: 504});
    });
  }));
});
