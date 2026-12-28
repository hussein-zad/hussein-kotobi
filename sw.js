var CACHE = 'kotobi-v12';
var AUDIO_FILES = [
  'audio/ch-02.json',
  'audio/ch-03.json',
  'audio/ch-04.json',
  'audio/ch-05.json',
  'audio/ch-06.json',
  'audio/ch-07.json',
  'audio/ch-08.json',
  'audio/ch-09.json',
  'audio/ch-10.json',
  'audio/ch-11.json',
  'audio/ch-12.json',
  'audio/ch-13.json',
  'audio/ch-14.json',
  'audio/ch-15.json',
  'audio/khawatir-kh-01.json',
  'audio/khawatir-kh-02.json',
  'audio/khawatir-kh-03.json',
  'audio/khawatir-kh-04.json',
  'audio/khawatir-kh-05.json',
  'audio/khawatir-kh-06.json',
  'audio/khawatir-kh-07.json',
  'audio/khawatir-kh-08.json',
  'audio/khawatir-kh-09.json',
  'audio/khawatir-kh-10.json',
  'audio/khawatir-kh-11.json',
  'audio/khawatir-kh-12.json',
  'audio/khawatir-kh-13.json',
  'audio/khawatir-kh-14.json',
  'audio/khawatir-kh-15.json',
  'audio/khawatir-kh-16.json',
  'audio/talaq-ch-01.json',
  'audio/tammi-tm-01.json',
  'audio/tammi-tm-02.json',
  'audio/tammi-tm-03.json',
  'audio/tammi-tm-04.json',
  'audio/tammi-tm-05.json',
  'audio/tammi-tm-06.json',
  'audio/tammi-tm-07.json',
  'audio/tammi-tm-08.json',
  'audio/tammi-tm-09.json',
  'audio/tammi-tm-10.json',
  'audio/tammi-tm-11.json',
  'audio/tammi-tm-12.json',
  'audio/tammi-tm-13.json',
  'audio/tammi-tm-14.json',
  'audio/tammi-tm-15.json',
  'audio/tammi-tm-16.json',
  'audio/tammi-tm-17.json',
  'audio/tammi-tm-18.json',
  'audio/tammi-tm-19.json',
  'audio/tammi-tm-20.json',
  'audio/tammi-tm-21.json',
  'audio/tammi-tm-22.json',
  'audio/tammi-tm-23.json',
  'audio/tammi-tm-24.json',
  'audio/tammi-tm-25.json',
  'audio/tammi-tm-26.json',
  'audio/tammi-tm-27.json',
  'audio/tammi-tm-28.json',
  'audio/tammi-tm-29.json',
  'audio/tammi-tm-30.json'
];
var AUDIO_FILES = [
  'audio/ch-02.json',
  'audio/ch-03.json',
  'audio/ch-04.json',
  'audio/ch-05.json',
  'audio/ch-06.json',
  'audio/ch-07.json',
  'audio/ch-08.json',
  'audio/ch-09.json',
  'audio/ch-10.json',
  'audio/ch-11.json',
  'audio/ch-12.json',
  'audio/ch-13.json',
  'audio/ch-14.json',
  'audio/ch-15.json',
  'audio/khawatir-kh-01.json',
  'audio/khawatir-kh-02.json',
  'audio/khawatir-kh-03.json',
  'audio/khawatir-kh-04.json',
  'audio/khawatir-kh-05.json',
  'audio/khawatir-kh-06.json',
  'audio/khawatir-kh-07.json',
  'audio/khawatir-kh-08.json',
  'audio/khawatir-kh-09.json',
  'audio/khawatir-kh-10.json',
  'audio/khawatir-kh-11.json',
  'audio/khawatir-kh-12.json',
  'audio/khawatir-kh-13.json',
  'audio/khawatir-kh-14.json',
  'audio/khawatir-kh-15.json',
  'audio/khawatir-kh-16.json',
  'audio/talaq-ch-01.json',
  'audio/tammi-tm-01.json',
  'audio/tammi-tm-02.json',
  'audio/tammi-tm-03.json',
  'audio/tammi-tm-04.json',
  'audio/tammi-tm-05.json',
  'audio/tammi-tm-06.json',
  'audio/tammi-tm-07.json',
  'audio/tammi-tm-08.json',
  'audio/tammi-tm-09.json',
  'audio/tammi-tm-10.json',
  'audio/tammi-tm-11.json',
  'audio/tammi-tm-12.json',
  'audio/tammi-tm-13.json',
  'audio/tammi-tm-14.json',
  'audio/tammi-tm-15.json',
  'audio/tammi-tm-16.json',
  'audio/tammi-tm-17.json',
  'audio/tammi-tm-18.json',
  'audio/tammi-tm-19.json',
  'audio/tammi-tm-20.json',
  'audio/tammi-tm-21.json',
  'audio/tammi-tm-22.json',
  'audio/tammi-tm-23.json',
  'audio/tammi-tm-24.json',
  'audio/tammi-tm-25.json',
  'audio/tammi-tm-26.json',
  'audio/tammi-tm-27.json',
  'audio/tammi-tm-28.json',
  'audio/tammi-tm-29.json',
  'audio/tammi-tm-30.json'
];

var SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon.svg', 'chapters.json'];
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, {cache: 'reload'})).catch(function () {}); }));
  }));
  /* الصوت كله محلي: بيتحمّل في الكاش في الخلفية بعد التثبيت عشان يشتغل من غير نت */
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.keys().then(function (have) {
      var got = {};
      have.forEach(function (r) { got[new URL(r.url).pathname] = 1; });
      var list = AUDIO_FILES.filter(function (u) { return !got[new URL(u, self.registration.scope).pathname]; });
      var i = 0;
      function next() {
        if (i >= list.length) return Promise.resolve();
        var u = list[i++];
        return fetch(new Request(u, {cache: 'reload'})).then(function (r) {
          if (r && r.ok) return c.put(u, r).catch(function () {});
        }).catch(function () {}).then(next);
      }
      return next();
    });
  }));
  /* الصوت كله محلي: بيتحمّل في الكاش في الخلفية بعد التثبيت */
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.keys().then(function (have) {
      var got = {};
      have.forEach(function (r) { got[new URL(r.url).pathname] = 1; });
      var list = AUDIO_FILES.filter(function (u) { return !got[new URL(u, self.registration.scope).pathname]; });
      var i = 0;
      function next() {
        if (i >= list.length) return Promise.resolve();
        var u = list[i++];
        return fetch(new Request(u, {cache: 'reload'})).then(function (r) {
          if (r && r.ok) return c.put(u, r).catch(function () {});
        }).catch(function () {}).then(next);
      }
      return next();
    });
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
