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
    data.books.forEach(function (b) { b.chapters.forEach(function (c) { out.push({ book: b, ch: c }); }); });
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
    warmFirst();
  }

  function markActive(key) {
    Array.prototype.forEach.call(document.querySelectorAll(".ch"), function (el) {
      el.classList.toggle("active", el.dataset.id === key);
    });
  }

  var BLOBS = {};
  var RAW = {};

  function b64ToBlob(b64, type) {
    var bin = atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type: type || "audio/mpeg"});
  }

  function chapterUrl(book, ch) {
    return "audio/" + book.id + "-" + ch.id + ".json";
  }
  function chapterUrlAlt(ch) {
    return "audio/" + ch.id + ".json";
  }

  /* يجيب نص الـJSON ويحفظه في الرام، عشان لو المستخدم دوس تاني يبقى جاهز فورًا */
  function fetchRaw(book, ch) {
    var key = book.id + "/" + ch.id;
    if (RAW[key]) return RAW[key];
    var p = fetch(chapterUrl(book, ch)).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.text();
    }).catch(function () {
      return fetch(chapterUrlAlt(ch)).then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return r.text();
      });
    }).then(function (t) {
      RAW[key] = Promise.resolve(t);
      return t;
    }).catch(function (e) {
      delete RAW[key];
      throw e;
    });
    RAW[key] = p;
    return p;
  }

  function decodeToUrl(rawText) {
    var j = JSON.parse(rawText);
    var b64 = j.b64 || j.data || j.audio;
    if (!b64) throw new Error("no audio");
    return URL.createObjectURL(b64ToBlob(b64));
  }

  function loadChapter(book, ch) {
    var key = book.id + "/" + ch.id;
    if (BLOBS[key]) return Promise.resolve(BLOBS[key]);
    return fetchRaw(book, ch).then(function (t) {
      if (!BLOBS[key]) BLOBS[key] = decodeToUrl(t);
      return BLOBS[key];
    });
  }

  /* تحميل هادي لأول فصل، عشان أول دوسة تبقى جاهزة */
  function warm(book, ch) {
    if (!book || !ch) return;
    var key = book.id + "/" + ch.id;
    if (BLOBS[key] || RAW[key]) return;
    try { fetchRaw(book, ch).catch(function () {}); } catch (e) {}
  }

  function warmFirst() {
    var flat = allChapters();
    if (!flat.length) return;
    setTimeout(function () {
      warm(flat[0].book, flat[0].ch);
    }, 1500);
  }

  function nextOf(book, ch) {
    var flat = allChapters();
    for (var i = 0; i < flat.length; i++) {
      if (flat[i].book.id === book.id && flat[i].ch.id === ch.id) {
        return flat[i + 1] || null;
      }
    }
    return null;
  }

  function clearProblem() {
    var p = document.getElementById("playProblem");
    if (p) p.remove();
  }

  function showProblem(msg, retry) {
    clearProblem();
    var box = document.createElement("div");
    box.id = "playProblem";
    box.setAttribute("style", "position:fixed;left:12px;right:12px;bottom:calc(78px + env(safe-area-inset-bottom));z-index:2147483000;" +
      "background:#7a1f1f;color:#fff;border-radius:16px;padding:14px 16px;font:600 15px/1.5 system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;" +
      "box-shadow:0 10px 26px rgba(0,0,0,.32);direction:rtl;text-align:center");
    box.textContent = msg;
    if (retry) {
      var b = document.createElement("button");
      b.textContent = "دوس هنا للتشغيل";
      b.setAttribute("style", "display:block;width:100%;margin-top:10px;background:#fff;color:#7a1f1f;border:0;border-radius:12px;" +
        "padding:13px 16px;font:800 17px/1.2 system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif");
      b.addEventListener("click", function () {
        clearProblem();
        audio.play().catch(function (e) { playFailed(e); });
      });
      box.appendChild(b);
    }
    document.body.appendChild(box);
  }

  function playFailed(e) {
    var name = (e && e.name) || "";
    var code = audio.error ? audio.error.code : 0;
    if (name === "NotAllowedError") {
      nowTitle.textContent = "الصوت جاهز — محتاج دوسة تانية";
      showProblem("المتصفح مش سامح يشغّل الصوت لوحده. دوس الزرار اللي تحت وهتلاقيه شغال.", true);
      return;
    }
    if (code === 4 || name === "NotSupportedError") {
      nowTitle.textContent = "تعذّر تحميل الصوت";
      showProblem("الصوت مش بيتحمّل دلوقتي. اتأكد من النت وجرّب تاني، أو حمّل الفصل من زرار ↓.", true);
      return;
    }
    nowTitle.textContent = "الصوت مش شغال";
    showProblem("حصلت مشكلة في التشغيل (" + (name || code || "خطأ") + "). دوس الزرار وجرّب تاني.", true);
  }

  function startPlayback(book, ch, url) {
    nowTitle.textContent = ch.title;
    audio.src = url;
    var key = book.id + "/" + ch.id;
    var pos = load("pos." + key, 0);
    if (pos && pos > 3) { try { audio.currentTime = pos; } catch (e) {} }
    var p;
    try { p = audio.play(); } catch (e) { playFailed(e); return; }
    if (p && p.catch) p.catch(function (e) { playFailed(e); });
  }

  function play(book, ch) {
    var key = book.id + "/" + ch.id;
    if (current && current.key === key && BLOBS[key]) { toggle(); return; }
    clearProblem();
    current = { key: key, book: book, ch: ch };
    markActive(key);
    nowTitle.textContent = ch.title;

    if (BLOBS[key]) { startPlayback(book, ch, BLOBS[key]); afterStart(book, ch); return; }

    nowTitle.textContent = "بنجهّز الصوت…";
    loadChapter(book, ch).then(function (url) {
      if (!current || current.key !== key) return;
      startPlayback(book, ch, url);
      afterStart(book, ch);
    }).catch(function () {
      nowTitle.textContent = "تعذّر تجهيز الصوت";
      showProblem("مش قادر أنزّل الصوت. اتأكد من النت وجرّب تاني.", true);
    });
  }

  function afterStart(book, ch) {
    var n = nextOf(book, ch);
    if (n) setTimeout(function () { warm(n.book, n.ch); }, 4000);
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
    if (audio.paused) {
      var p;
      try { p = audio.play(); } catch (e) { playFailed(e); return; }
      if (p && p.catch) p.catch(function (e) { playFailed(e); });
    } else audio.pause();
  }

  audio.addEventListener("play", function () { playBtn.textContent = "❚❚"; clearProblem(); if (current) nowTitle.textContent = current.ch.title; });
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
    var flat = allChapters();
    var idx = -1;
    for (var i = 0; i < flat.length; i++) {
      if (current && flat[i].book.id === current.book.id && flat[i].ch.id === current.ch.id) { idx = i; break; }
    }
    if (idx >= 0 && idx + 1 < flat.length) play(flat[idx + 1].book, flat[idx + 1].ch);
  });
  audio.addEventListener("error", function () {
    if (!audio.src) return;
    nowTitle.textContent = "تعذّر تحميل الصوت";
    showProblem("الصوت مش بيتحمّل دلوقتي. اتأكد من النت وجرّب تاني، أو حمّل الفصل من زرار ↓.", true);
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
  if (typeof savedSpeed !== "number" || !isFinite(savedSpeed) || savedSpeed <= 0) savedSpeed = 1;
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
