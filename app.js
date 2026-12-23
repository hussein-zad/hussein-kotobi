(function () {
  "use strict";
  var audio = document.getElementById("audio");
  var chaptersEl = document.getElementById("chapters");
  var playBtn = document.getElementById("playBtn");
  var seek = document.getElementById("seek");
  var curEl = document.getElementById("cur");
  var durEl = document.getElementById("dur");
  var nowTitle = document.getElementById("nowTitle");
  var speedBtn = document.getElementById("speedBtn");
  var metaEl = document.getElementById("bookMeta");
  var installBtn = document.getElementById("installBtn");

  var data = { book: {}, chapters: [] };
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

  function render() {
    metaEl.textContent = data.chapters.length + " فصل · حوالي " + Math.round(data.book.minutes || 0) + " دقيقة";
    chaptersEl.innerHTML = "";
    data.chapters.forEach(function (ch, i) {
      var el = document.createElement("div");
      el.className = "ch";
      el.innerHTML = '<div class="num">' + (i + 1) + '</div>' +
        '<div class="body"><b>' + ch.title + '</b><div class="t">' + ch.minutes + ' دقيقة</div></div>' +
        '<button class="dl" title="حمّل الصوت" aria-label="حمّل الصوت">↓</button>' +
        '<button class="play" aria-label="تشغيل">▶</button>';
      el.querySelector(".play").addEventListener("click", function () { play(ch.id); });
      el.querySelector(".dl").addEventListener("click", function (e) {
        e.stopPropagation();
        downloadChapter(ch);
      });
      el.dataset.id = ch.id;
      chaptersEl.appendChild(el);
    });
  }

  function markActive(id) {
    Array.prototype.forEach.call(chaptersEl.children, function (el) {
      el.classList.toggle("active", el.dataset.id === id);
    });
  }

  var BLOBS = {};
  function b64ToBlob(b64, type) {
    var bin = atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], {type: type || "audio/mpeg"});
  }
  function loadChapter(ch) {
    if (BLOBS[ch.id]) return Promise.resolve(BLOBS[ch.id]);
    nowTitle.textContent = "بنجهّز الصوت…";
    function grab(path) {
      return fetch(path).then(function (r) {
        if (!r.ok) throw new Error("http " + r.status);
        return r.json();
      });
    }
    return grab("audio/" + ch.id + ".json").catch(function () { return grab(ch.id + ".json"); }).then(function (j) {
      var blob = b64ToBlob(j.b64);
      var url = URL.createObjectURL(blob);
      BLOBS[ch.id] = url;
      return url;
    });
  }

  function play(id) {
    var ch = data.chapters.filter(function (c) { return c.id === id; })[0];
    if (!ch) return;
    if (current && current.id === id) { toggle(); return; }
    current = ch;
    markActive(id);
    nowTitle.textContent = ch.title;
    loadChapter(ch).then(function (url) {
      nowTitle.textContent = ch.title;
      audio.src = url;
      var pos = load("pos." + ch.id, 0);
      if (pos) { try { audio.currentTime = pos; } catch (e) {} }
      audio.play().catch(function () {});
    }).catch(function () {
      nowTitle.textContent = "تعذّر تجهيز الصوت — جرّب تاني";
    });
  }

  function downloadChapter(ch) {
    loadChapter(ch).then(function (url) {
      var a = document.createElement("a");
      a.href = url; a.download = ch.id + ".mp3";
      document.body.appendChild(a); a.click(); a.remove();
    }).catch(function () {});
  }

  function toggle() {
    if (!audio.src) { if (data.chapters[0]) play(data.chapters[0].id); return; }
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
    if (current) store("pos." + current.id, audio.currentTime);
  });
  audio.addEventListener("ended", function () {
    var idx = data.chapters.findIndex(function (c) { return current && c.id === current.id; });
    if (idx >= 0 && idx + 1 < data.chapters.length) play(data.chapters[idx + 1].id);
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
  document.getElementById("dlAll").addEventListener("click", function (e) {
    e.preventDefault();
    data.chapters.forEach(function (ch, i) {
      setTimeout(function () { downloadChapter(ch); }, i * 1200);
    });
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

  fetch("chapters.json").then(function (r) { return r.json(); }).then(function (d) {
    data = d; render();
  }).catch(function () { metaEl.textContent = "تعذّر تحميل قائمة الفصول"; });

  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
