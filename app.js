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
      bar.innerHTML = '<h3>الفصول</h3><a href="#" class="dlall">حمّل الفصول ملفات</a>';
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
    buildOfflineBox();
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

  var AUDIO_CACHE = "kotaudio-v1";
  var BULK = "bulk";

  function arNum(n) {
    var map = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
    return String(n).replace(/[0-9]/g, function (d) { return map[+d]; });
  }

  function baseUrl() { return location.href.replace(/[^/]*$/, ""); }
  function mp3Key(book, ch) { return baseUrl() + "audio/" + book.id + "-" + ch.id + ".mp3"; }

  function cachedAudio(book, ch) {
    if (!("caches" in window)) return Promise.resolve(null);
    return caches.open(AUDIO_CACHE).then(function (c) { return c.match(mp3Key(book, ch)); })
      .catch(function () { return null; });
  }

  function bulkDone() {
    var d = load(BULK, null);
    return (d && d.done) ? d.done : {};
  }
  function setBulkDone(d) { store(BULK, {done: d}); }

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
    return cachedAudio(book, ch).then(function (hit) {
      if (hit) {
        return hit.blob().then(function (b) {
          if (!BLOBS[key]) BLOBS[key] = URL.createObjectURL(b);
          return BLOBS[key];
        });
      }
      return fetchRaw(book, ch).then(function (t) {
        if (!BLOBS[key]) BLOBS[key] = decodeToUrl(t);
        return BLOBS[key];
      });
    });
  }

  /* تحميل هادي لأول فصل، عشان أول دوسة تبقى جاهزة */
  function warm(book, ch) {
    if (!book || !ch) return;
    var key = book.id + "/" + ch.id;
    if (BLOBS[key] || RAW[key]) return;
    try { fetchRaw(book, ch).catch(function () {}); } catch (e) {}
  }

  function countDone() {
    var d = bulkDone(), n = 0;
    allChapters().forEach(function (x) { if (d[x.book.id + "/" + x.ch.id]) n++; });
    return n;
  }

  function updateBulkUI() {
    var btn = document.getElementById("bulkBtn");
    var st = document.getElementById("bulkState");
    var bar = document.getElementById("bulkBar");
    var fill = document.getElementById("bulkFill");
    var clr = document.getElementById("bulkClear");
    if (!btn || !st) return;
    var total = allChapters().length;
    var n = countDone();
    var all = total > 0 && n >= total;
    if (bulk.running) {
      btn.disabled = true;
      btn.textContent = "بينزّل…";
    } else if (all) {
      btn.style.display = "none";
      btn.disabled = false;
    } else {
      btn.style.display = "";
      btn.disabled = false;
      btn.textContent = n ? "كمّل التحميل (" + arNum(n) + " من " + arNum(total) + ")" : "حمّل كل الصوت";
    }
    if (clr) clr.style.display = (n > 0 && !bulk.running) ? "" : "none";
    if (bar) bar.style.display = (bulk.running || (n > 0 && !all)) ? "" : "none";
    if (fill) fill.style.width = (total ? Math.round(n * 100 / total) : 0) + "%";
    if (!bulk.running) {
      if (all) st.textContent = "كل الصوت محفوظ — يشتغل بدون نت";
      else if (n) st.textContent = arNum(n) + " من " + arNum(total) + " محفوظ على جهازك";
      else st.textContent = "نزّل الصوت مرة واحدة (حوالي ٣٨ ميجا)، وبعدها يشتغل من غير نت.";
    }
  }

  function downloadOne(book, ch) {
    var mk = mp3Key(book, ch);
    return caches.open(AUDIO_CACHE).then(function (c) {
      return c.match(mk).then(function (hit) {
        if (hit) return true;
        function grab(path) {
          return fetch(path, {headers: {"x-kotobi-bulk": "1"}}).then(function (r) {
            if (!r.ok) throw new Error("http " + r.status);
            return r.text();
          });
        }
        return grab(chapterUrl(book, ch)).catch(function () { return grab(chapterUrlAlt(ch)); })
          .then(function (t) {
            var j = JSON.parse(t);
            var b64 = j.b64 || j.data || j.audio;
            if (!b64) throw new Error("no audio");
            var blob = b64ToBlob(b64);
            return c.put(mk, new Response(blob, {
              headers: {
                "Content-Type": "audio/mpeg",
                "Content-Length": String(blob.size),
                "Accept-Ranges": "bytes"
              }
            }));
          });
      });
    });
  }

  var bulk = { running: false, failed: [] };

  function runBulk() {
    if (bulk.running) return;
    var flat = allChapters();
    var done = bulkDone();
    var queue = flat.filter(function (x) { return !done[x.book.id + "/" + x.ch.id]; });
    if (!queue.length) { updateBulkUI(); return; }
    if (!("caches" in window)) {
      showProblem("جهازك مش بيسمح بتخزين الصوت. جرّب من كروم.", false);
      return;
    }
    bulk.running = true;
    bulk.failed = [];
    var i = 0;
    var st = document.getElementById("bulkState");
    function paint(current) {
      if (!st) return;
      st.textContent = arNum(countDone()) + " من " + arNum(flat.length) + (current ? " · " + current.ch.title : "");
    }
    function step() {
      if (i >= queue.length) {
        bulk.running = false;
        updateBulkUI();
        if (bulk.failed.length) {
          var names = bulk.failed.slice(0, 3).map(function (x) { return "«" + x.ch.title + "»"; }).join("، ");
          showProblem("خلصت، بس " + arNum(bulk.failed.length) + " فصل مش اتنزّل: " + names +
            (bulk.failed.length > 3 ? " وغيرهم" : "") + ".", true,
            "جرّب الفصول الناقصة", function () { runBulk(); });
        }
        return;
      }
      var x = queue[i++];
      paint(x);
      downloadOne(x.book, x.ch).then(function () {
        var d = bulkDone();
        d[x.book.id + "/" + x.ch.id] = 1;
        setBulkDone(d);
        updateBulkUI();
        paint(x);
      }).catch(function () {
        bulk.failed.push(x);
      }).then(function () {
        setTimeout(step, 250);
      });
    }
    step();
  }

  function clearBulk() {
    var total = countDone();
    if (!total) return;
    if (!confirm("تمسح الصوت المحفوظ؟ (" + arNum(total) + " فصل) هتحتاج نت تاني عشان تسمع.")) return;
    caches.delete(AUDIO_CACHE).then(function () {
      store(BULK, {done: {}});
      Object.keys(BLOBS).forEach(function (k) {
        try { URL.revokeObjectURL(BLOBS[k]); } catch (e) {}
        delete BLOBS[k];
      });
      updateBulkUI();
    });
  }

  function buildOfflineBox() {
    if (document.getElementById("bulkBtn")) return;
    var main = booksEl.parentNode;
    var anchor = main.querySelector(".note");
    var btn = document.createElement("button");
    btn.className = "install";
    btn.id = "bulkBtn";
    btn.type = "button";
    btn.textContent = "حمّل كل الصوت";
    btn.addEventListener("click", runBulk);

    var st = document.createElement("p");
    st.className = "note";
    st.id = "bulkState";
    st.style.marginTop = "10px";
    st.textContent = "نزّل الصوت مرة واحدة (حوالي ٣٨ ميجا)، وبعدها يشتغل من غير نت.";

    var bar = document.createElement("div");
    bar.id = "bulkBar";
    bar.style.display = "none";
    bar.setAttribute("style", "height:6px;background:rgba(184,145,42,.2);border-radius:99px;overflow:hidden;margin-top:8px");
    var fill = document.createElement("div");
    fill.id = "bulkFill";
    fill.setAttribute("style", "height:100%;width:0;background:linear-gradient(90deg,#d8b23c,#b8912a);border-radius:99px;transition:width .3s");
    bar.appendChild(fill);

    var clr = document.createElement("button");
    clr.className = "install";
    clr.id = "bulkClear";
    clr.type = "button";
    clr.style.display = "none";
    clr.textContent = "امسح الصوت المحفوظ (مساحة)";
    clr.setAttribute("style", "margin-top:10px;background:none;border:1px solid rgba(138,122,99,.45);color:#8a7a63;font-weight:600;font-size:13px;padding:10px");
    clr.addEventListener("click", clearBulk);

    if (anchor && anchor.parentNode === main) {
      main.insertBefore(btn, anchor);
      main.insertBefore(bar, anchor);
      main.insertBefore(st, anchor);
      main.insertBefore(clr, anchor);
    } else {
      main.appendChild(btn); main.appendChild(bar); main.appendChild(st); main.appendChild(clr);
    }
    updateBulkUI();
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

  function showProblem(msg, retry, retryLabel, retryFn) {
    clearProblem();
    var box = document.createElement("div");
    box.id = "playProblem";
    box.setAttribute("style", "position:fixed;left:12px;right:12px;bottom:calc(78px + env(safe-area-inset-bottom));z-index:2147483000;" +
      "background:#7a1f1f;color:#fff;border-radius:16px;padding:14px 16px;font:600 15px/1.5 system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;" +
      "box-shadow:0 10px 26px rgba(0,0,0,.32);direction:rtl;text-align:center");
    box.textContent = msg;
    if (retry) {
      var b = document.createElement("button");
      b.textContent = retryLabel || "دوس هنا للتشغيل";
      b.setAttribute("style", "display:block;width:100%;margin-top:10px;background:#fff;color:#7a1f1f;border:0;border-radius:12px;" +
        "padding:13px 16px;font:800 17px/1.2 system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif");
      b.addEventListener("click", function () {
        clearProblem();
        if (retryFn) { retryFn(); return; }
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
      try { audio.pause(); } catch (e) {}
      nowTitle.textContent = "تعذّر تجهيز الصوت";
      var offline = ("onLine" in navigator) && !navigator.onLine;
      showProblem(offline
        ? '«' + ch.title + '» مش محفوظ على جهازك — محتاج نت عشان تسمعه، أو حمّله من «حمّل كل الصوت».'
        : 'مش قادر أنزّل صوت «' + ch.title + '». اتأكد من النت وجرّب تاني.', true,
        "جرّب الفصل ده تاني", function () { delete RAW[key]; play(book, ch); });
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
