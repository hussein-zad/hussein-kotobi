(function () {
  "use strict";
  var audio = document.getElementById("audio");
  var booksEl = document.getElementById("books");
  var playBtn = document.getElementById("playBtn");
  var seek = document.getElementById("seek");
  var curEl = document.getElementById("cur");
  var durEl = document.getElementById("dur");
  var nowTitle = document.getElementById("nowTitle");
  var speedBtn = document.getElementById("speedBtn");
  var installBtn = document.getElementById("installBtn");

  var data = { books: [] };
  var current = null;
  var speeds = [1, 1.25, 1.5, 0.85];
  var speedIdx = 0;

  function fmt(s) {
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  }
  function store(k, v) { try { localStorage.setItem("kotobi." + k, JSON.stringify(v)); } catch (e) {} }
  function load(k, d) { try { var v = localStorage.getItem("kotobi." + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }

  function allChapters() {
    var out = [];
    data.books.forEach(function (b) { b.chapters.forEach(function (c) { out.push(c); }); });
    return out;
  }

  function render() {
    booksEl.innerHTML = "";
    data.books.forEach(function (book) {
      var sec = document.createElement("section");
      sec.className = "bookblock";
      var total = 0;
      book.chapters.forEach(function (c) { total += (c.minutes || 0); });
      if (book.minutes) total = book.minutes;
      var head = document.createElement("div");
      head.className = "book";
      head.innerHTML = '<div class="cover"><span>' + book.cover + '</span></div>' +
        '<div><h2>' + book.title + '</h2><div class="meta">' +
        book.chapters.length + ' فصل · حوالي ' + Math.round(total) + ' دقيقة</div></div>';
      sec.appendChild(head);

      var bar = document.createElement("div");
      bar.className = "sec-title";
      bar.innerHTML = '<h3>الفصول</h3><a href="#" class="dlall">حمّل كل الصوت</a>';
      sec.appendChild(bar);

      var list = document.createElement("div");
      list.className = "chapters";
      book.chapters.forEach(function (ch, i) {
        var el = document.createElement("div");
        el.className = "ch";
        el.innerHTML = '<div class="num">' + (i + 1) + '</div>' +
          '<div class="body"><b>' + ch.title + '</b><div class="t">' + ch.minutes + ' دقيقة</div></div>' +
          '<button class="dl" title="حمّل الصوت" aria-label="حمّل الصوت">↓</button>' +
          '<button class="play" aria-label="تشغيل">▶</button>';
        el.querySelector(".play").addEventListener("click", function () { play(book, ch); });
        el.querySelector(".dl").addEventListener("click", function (e) {
          e.stopPropagation();
          downloadChapter(book, ch);
        });
        el.dataset.id = book.id + "/" + ch.id;
        list.appendChild(el);
      });
      sec.appendChild(list);
      bar.querySelector(".dlall").addEventListener("click", function (e) {
        e.preventDefault();
        book.chapters.forEach(function (ch, i) {
          setTimeout(function () { downloadChapter(book, ch); }, i * 1200);
        });
      });
      booksEl.appendChild(sec);
    });
  }

  function markActive(key) {
    Array.prototype.forEach.call(document.querySelectorAll(".ch"), function (el) {
      el.classList.toggle("active", el.dataset.id === key);
    });
  }

  var BLOBS = {};
  function b64ToBlob(b64, type) {
    var bin = atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type: type || "audio/mpeg"});
  }
  function loadChapter(book, ch) {
    var key = book.id + "/" + ch.id;
    if (BLOBS[key]) return Promise.resolve(BLOBS[key]);
    nowTitle.textContent = "بنجهّز الصوت…";
    function grab(path) {
      return fetch(path).then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return r.json();
      });
    }
    return grab("audio/" + book.id + "-" + ch.id + ".json")
      .catch(function () { return grab("audio/" + ch.id + ".json"); })
      .then(function (j) {
        var blob = b64ToBlob(j.b64);
        var url = URL.createObjectURL(blob);
        BLOBS[key] = url;
        return url;
      });
  }

  function play(book, ch) {
    var key = book.id + "/" + ch.id;
    if (current && current.key === key) { toggle(); return; }
    current = { key: key, book: book, ch: ch };
    markActive(key);
    nowTitle.textContent = ch.title;
    loadChapter(book, ch).then(function (url) {
      nowTitle.textContent = ch.title;
      audio.src = url;
      var pos = load("pos." + key, 0);
      if (pos) { try { audio.currentTime = pos; } catch (e) {} }
      audio.play().catch(function () {});
    }).catch(function () {
      nowTitle.textContent = "تعذّر تجهيز الصوت — جرّب تاني";
    });
  }

  function downloadChapter(book, ch) {
    loadChapter(book, ch).then(function (url) {
      var a = document.createElement("a");
      a.href = url; a.download = book.id + "-" + ch.id + ".mp3";
      document.body.appendChild(a); a.click(); a.remove();
    }).catch(function () {});
  }

  function toggle() {
    if (!audio.src) { var first = allChapters()[0]; if (first) play(first.book, first.ch); return; }
    if (audio.paused) audio.play().catch(function () {}); else audio.pause();
  }

  audio.addEventListener("play", function () { playBtn.textContent = "❚❚"; });
  audio.addEventListener("pause", function () { playBtn.textContent = "▶"; });
  audio.addEventListener("timeupdate", function () {
    if (audio.duration) {
      seek.value = Math.round((audio.currentTime / audio.duration) * 1000);
      durEl.textContent = fmt(audio.duration);
    }
    curEl.textContent = fmt(audio.currentTime);
    if (current) store("pos." + current.key, audio.currentTime);
  });
  audio.addEventListener("ended", function () {
    var flat = [];
    data.books.forEach(function (b) { b.chapters.forEach(function (c) { flat.push({ book: b, ch: c, key: b.id + "/" + c.id }); }); });
    var idx = flat.findIndex(function (x) { return current && x.key === current.key; });
    if (idx >= 0 && idx + 1 < flat.length) play(flat[idx + 1].book, flat[idx + 1].ch);
  });
  audio.addEventListener("error", function () {
    if (audio.src) nowTitle.textContent = "تعذّر تحميل الصوت — جرّب تاني";
  });

  playBtn.addEventListener("click", toggle);
  document.getElementById("back15").addEventListener("click", function () { audio.currentTime = Math.max(0, audio.currentTime - 15); });
  document.getElementById("fwd15").addEventListener("click", function () { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 15); });
  seek.addEventListener("input", function () {
    if (audio.duration) audio.currentTime = (seek.value / 1000) * audio.duration;
  });
  speedBtn.addEventListener("click", function () {
    speedIdx = (speedIdx + 1) % speeds.length;
    audio.playbackRate = speeds[speedIdx];
    speedBtn.textContent = (speeds[speedIdx] === 1 ? "١" : speeds[speedIdx]) + "×";
    store("speed", speeds[speedIdx]);
  });

  var savedSpeed = load("speed", 1);
  audio.playbackRate = savedSpeed;
  speedBtn.textContent = (savedSpeed === 1 ? "١" : savedSpeed) + "×";

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); window.__bip = e; installBtn.hidden = false;
  });
  installBtn.addEventListener("click", function () {
    if (window.__bip) { window.__bip.prompt(); installBtn.hidden = true; }
  });
  window.addEventListener("appinstalled", function () { installBtn.hidden = true; });

  fetch("books.json").then(function (r) { return r.json(); }).then(function (d) {
    data = d; render();
  }).catch(function () {
    fetch("chapters.json").then(function (r) { return r.json(); }).then(function (d) {
      data = { books: [{ id: "talaq", cover: "دراسة حول ظاهرة الطلاق", title: d.book.title, chapters: d.chapters }] };
      render();
    }).catch(function () { booksEl.textContent = "تعذّر تحميل قائمة الكتب"; });
  });

  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
