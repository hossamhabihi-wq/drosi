/* دروسي — static viewer for the captured courses */
(function () {
  'use strict';

  var DATA = null;
  var YT_READY = false, YT_PLAYER = null, YT_PENDING = null;

  var LEVELS = [
    { p: 144, mb: 1.5, yt: 'small' },
    { p: 280, mb: 3.5, yt: 'small' },
    { p: 300, mb: 4.5, yt: 'medium' },
    { p: 350, mb: 6.0, yt: 'large' }
  ];

  var $app = document.getElementById('app');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return Number(n || 0).toLocaleString('ar-EG'); }
  function mb(n) {
    if (!n) return '';
    if (n > 1048576) return (n / 1048576).toFixed(1) + ' ميجا';
    return Math.round(n / 1024) + ' ك.ب';
  }

  /* ---------- theme ---------- */
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('dr-theme', t); } catch (e) {}
    var m = document.querySelector('meta[name=theme-color]');
    if (m) m.setAttribute('content', t === 'dark' ? '#12100e' : '#fbf7f0');
  }
  var savedTheme = 'dark';
  try { savedTheme = localStorage.getItem('dr-theme') || 'dark'; } catch (e) {}
  applyTheme(savedTheme);
  document.getElementById('theme').onclick = function () {
    applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  };

  /* ---------- data ---------- */
  function load() {
    return fetch('data.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('data'); return r.json(); })
      .then(function (j) { DATA = j; });
  }

  function counts(c) {
    var v = 0, f = 0;
    c.lessons.forEach(function (l) { v += l.videos.length; f += l.files.length; });
    return { v: v, f: f, l: c.lessons.length };
  }

  /* ---------- views ---------- */
  function viewHome() {
    var cards = DATA.subjects.map(function (s, i) {
      var t = s.teachers.length, c = 0, l = 0;
      s.teachers.forEach(function (tt) { c += tt.chapters.length; tt.chapters.forEach(function (cc) { l += cc.lessons.length; }); });
      return '<a class="card" href="#/s/' + i + '">' +
        '<div class="sub">' + esc(s.name) + '</div>' +
        '<div class="ttl">' + num(t) + ' معلم · ' + num(c) + ' باب</div>' +
        '<div class="meta"><span class="pill">' + num(l) + ' حصة</span></div></a>';
    }).join('');
    var totL = 0, totV = 0, totF = 0;
    DATA.subjects.forEach(function (s) { s.teachers.forEach(function (t) { t.chapters.forEach(function (c) { c.lessons.forEach(function (l) {
      totL++; totV += l.videos.length; totF += l.files.length; }); }); }); });
    document.getElementById('footstats').textContent = num(DATA.subjects.length) + ' مادة · ' + num(totL) + ' حصة · ' + num(totV) + ' فيديو · ' + num(totF) + ' ملف';
    $app.innerHTML = '<div class="hero"><h1>المواد</h1><p>اختار المادة، بعدها المعلم، بعدها الباب والحصة.</p></div>' +
      '<div class="grid">' + cards + '</div>';
  }

  function viewSubject(si) {
    var s = DATA.subjects[si]; if (!s) return viewHome();
    var rows = s.teachers.map(function (t, ti) {
      var l = 0; t.chapters.forEach(function (c) { l += c.lessons.length; });
      return '<a class="row" href="#/t/' + si + '/' + ti + '">' +
        '<span class="rowt">' + esc(t.name) + '</span><span class="spacer"></span>' +
        '<span class="badge">' + num(t.chapters.length) + ' باب · ' + num(l) + ' حصة</span></a>';
    }).join('');
    $app.innerHTML = '<div class="crumbs"><a href="#/">المواد</a></div>' +
      '<div class="hero"><h1>' + esc(s.name) + '</h1><p>' + num(s.teachers.length) + ' معلم</p></div>' +
      '<div class="sechead"><h2>المعلمون</h2></div><div class="list">' + rows + '</div>';
  }

  function viewTeacher(si, ti) {
    var s = DATA.subjects[si]; if (!s) return viewHome();
    var t = s.teachers[ti]; if (!t) return viewSubject(si);
    var rows = t.chapters.map(function (c, ci) {
      return '<a class="row" href="#/c/' + si + '/' + ti + '/' + ci + '">' +
        '<span class="rownum">' + num(ci + 1) + '</span>' +
        '<span class="rowt">' + esc(c.name) + '</span><span class="spacer"></span>' +
        '<span class="badge">' + num(c.lessons.length) + ' حصة</span></a>';
    }).join('');
    $app.innerHTML = '<div class="crumbs"><a href="#/">المواد</a> · <a href="#/s/' + si + '">' + esc(s.name) + '</a></div>' +
      '<div class="hero"><h1>' + esc(t.name) + '</h1><p>' + num(t.chapters.length) + ' باب</p></div>' +
      '<div class="list">' + rows + '</div>';
  }

  function viewChapter(si, ti, ci) {
    var s = DATA.subjects[si]; if (!s) return viewHome();
    var t = s.teachers[ti]; if (!t) return viewSubject(si);
    var c = t.chapters[ci]; if (!c) return viewTeacher(si, ti);
    var rows = c.lessons.map(function (l, li) {
      return '<a class="row" href="#/l/' + si + '/' + ti + '/' + ci + '/' + li + '/0">' +
        '<span class="rownum">' + num(li + 1) + '</span>' +
        '<span class="rowt">' + esc(l.title) + '</span><span class="spacer"></span>' +
        (l.videos.length ? '<span class="badge">' + num(l.videos.length) + ' فيديو</span>' : '') +
        (l.files.length ? '<span class="badge">' + num(l.files.length) + ' ملف</span>' : '') + '</a>';
    }).join('');
    $app.innerHTML = '<div class="crumbs"><a href="#/">المواد</a> · <a href="#/s/' + si + '">' + esc(s.name) + '</a> · <a href="#/t/' + si + '/' + ti + '">' + esc(t.name) + '</a></div>' +
      '<div class="hero"><h1>' + esc(c.name) + '</h1><p>' + num(c.lessons.length) + ' حصة</p></div>' +
      '<div class="list">' + rows + '</div>';
  }

  function srcNote(kind) {
    if (kind === 'yt') return 'يوتيوب';
    if (kind === 'vm') return 'مشغّل vidmoly';
    if (kind === 'gd') return 'جوجل درايف';
    return 'مصدر خارجي';
  }

  function viewLesson(si, ti, ci, li, pi) {
    var s = DATA.subjects[si]; if (!s) return viewHome();
    var t = s.teachers[ti]; if (!t) return viewSubject(si);
    var c = t.chapters[ci]; if (!c) return viewTeacher(si, ti);
    var l = c.lessons[li]; if (!l) return viewChapter(si, ti, ci);
    var part = l.videos[pi] || l.videos[0] || null;

    var chips = l.videos.map(function (v, i) {
      return '<button class="pchip' + (i === pi ? ' on' : '') + '" data-i="' + i + '">' +
        '<span class="pn">' + num(i + 1) + '</span><span class="pl">' + esc(v.label || ('الجزء ' + (i + 1))) + '</span></button>';
    }).join('');

    var qbtns = LEVELS.map(function (L, i) {
      return '<button class="qbtn' + (i === 2 ? ' on' : '') + '" data-q="' + L.p + '">' + L.p + 'p</button>';
    }).join('');

    var files = l.files.length ? l.files.map(function (f) {
      var ext = (f.mime || '').indexOf('pdf') > -1 ? 'PDF' : (f.mime || '').indexOf('image') > -1 ? 'IMG' : 'ملف';
      return '<a class="frow" href="' + esc(f.url) + '" target="_blank" rel="noopener">' +
        '<span class="fic">' + ext + '</span>' +
        '<span><span class="fn">' + esc(f.name) + '</span><br><span class="fsub">اضغط للتحميل أو العرض</span></span>' +
        '<span class="fdl">تحميل</span></a>';
    }).join('') : '<div class="empty">مفيش ملفات على الحصة دي.</div>';

    var player = part
      ? '<div class="player" id="pwrap"><div class="empty">بنجهّز المشغل…</div></div>'
      : '<div class="empty">الحصة دي ملهاش فيديو مرفوع.</div>';

    var prev = li > 0 ? '<a href="#/l/' + si + '/' + ti + '/' + ci + '/' + (li - 1) + '/0">الحصة السابقة</a>' : '<a class="off">الحصة السابقة</a>';
    var next = li < c.lessons.length - 1 ? '<a href="#/l/' + si + '/' + ti + '/' + ci + '/' + (li + 1) + '/0">الحصة التالية</a>' : '<a class="off">الحصة التالية</a>';

    $app.innerHTML =
      '<div class="crumbs"><a href="#/">المواد</a> · <a href="#/s/' + si + '">' + esc(s.name) + '</a> · <a href="#/t/' + si + '/' + ti + '">' + esc(t.name) + '</a> · <a href="#/c/' + si + '/' + ti + '/' + ci + '">' + esc(c.name) + '</a></div>' +
      player +
      '<div class="qbar"><span class="lab">الجودة</span>' + qbtns +
      '<span class="dataest" id="dest">≈ ' + LEVELS[2].mb + ' ميجا / دقيقة</span></div>' +
      '<div class="qnote" id="qnote">' + (part ? srcNote(part.kind) : '') + '</div>' +
      (chips ? '<div class="pchips">' + chips + '</div>' : '') +
      '<h1 class="ltitle">' + esc(l.title) + '</h1>' +
      '<div class="lmeta">' + esc(t.name) + ' · ' + esc(s.name) + ' · الحصة ' + num(li + 1) + ' من ' + num(c.lessons.length) + '</div>' +
      '<div class="sechead"><h2>الملفات</h2><span class="chip">' + num(l.files.length) + '</span></div>' +
      '<div class="flist">' + files + '</div>' +
      '<div class="nav">' + prev + next + '</div>';

    Array.prototype.forEach.call(document.querySelectorAll('.pchip'), function (b) {
      b.onclick = function () { location.hash = '#/l/' + si + '/' + ti + '/' + ci + '/' + li + '/' + b.getAttribute('data-i'); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('.qbtn'), function (b) {
      b.onclick = function () {
        var p = +b.getAttribute('data-q');
        var L = LEVELS.filter(function (x) { return x.p === p; })[0];
        if (!QUAL.mode) { return; }
        Array.prototype.forEach.call(document.querySelectorAll('.qbtn'), function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        document.getElementById('dest').textContent = '≈ ' + L.mb + ' ميجا / دقيقة · ' + (L.mb * 60).toFixed(0) + ' ميجا / ساعة';
        setQuality(L);
      };
    });
    if (part) mountPlayer(part);
  }

  function embed(v) {
    if (v.kind === 'yt') {
      return 'https://www.youtube.com/embed/' + encodeURIComponent(String(v.url).split('/embed/')[1] || v.url) +
        '?rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
    }
    if (v.kind === 'vm') return String(v.url).replace(/vidmoly\.(me|to)\//i, 'vidmoly.biz/');
    if (v.kind === 'gd') return 'https://drive.google.com/file/d/' + v.url + '/preview';
    return v.url;
  }

  /* ---------- player: vidmoly m3u8 via hls.js, YouTube API, iframe fallback ---------- */
  var QUAL = { mode: null, levels: [], hls: null };

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }

  function vmId(url) {
    var m = String(url || '').match(/embed-([A-Za-z0-9]+)\.html/);
    return m ? m[1] : '';
  }

  function resolveVm(url) {
    var id = vmId(url);
    if (!id) return Promise.resolve(null);
    return fetch('https://vidmoly.biz/embed-' + id + '.html', { mode: 'cors', credentials: 'omit' })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (t) {
        if (!t) return null;
        var m = t.match(/https?:\/\/[^"'\\\s]+?\.m3u8[^"'\\\s]*/);
        return m ? m[0].replace(/\\\//g, '/') : null;
      })
      .catch(function () { return null; });
  }

  function iframeFallback(part) {
    var w = document.getElementById('pwrap');
    if (!w) return;
    w.innerHTML = '<iframe id="pframe" src="' + esc(embed(part)) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    QUAL.mode = null;
    Array.prototype.forEach.call(document.querySelectorAll('.qbtn'), function (b) { b.disabled = true; });
    var n = document.getElementById('qnote');
    if (n) n.textContent = 'المشغّل الخارجي (vidmoly) مش بيسمح بالتحكم في الجودة من موقعنا، فالفيديو بيلعب من عندهم زي ما هو — من غير أي قص أو تعديل.';
  }

  function mountPlayer(part) {
    QUAL = { mode: null, levels: [], hls: null };
    if (part.kind === 'yt') { ytPlayer(part); return; }
    if (part.kind !== 'vm') { iframeFallback(part); return; }
    var w = document.getElementById('pwrap');
    resolveVm(part.url).then(function (m3u8) {
      if (!m3u8) { iframeFallback(part); return; }
      loadScript('https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js').then(function () {
        if (!window.Hls || !window.Hls.isSupported()) { iframeFallback(part); return; }
        var v = document.createElement('video');
        v.id = 'pv'; v.controls = true; v.playsInline = true; v.setAttribute('playsinline', '');
        v.style.width = '100%'; v.style.height = '100%'; v.style.background = '#000';
        w.innerHTML = ''; w.appendChild(v);
        var hls = new window.Hls({ startLevel: -1 });
        QUAL.hls = hls; QUAL.mode = 'hls';
        hls.loadSource(m3u8);
        hls.attachMedia(v);
        hls.on(window.Hls.Events.MANIFEST_PARSED, function (e, data) {
          var lv = (data.levels || []).map(function (l, i) { return { i: i, height: l.height, bitrate: l.bitrate }; })
            .filter(function (l) { return l.height; })
            .sort(function (a, b) { return a.height - b.height; });
          QUAL.levelsMeta = lv;
          QUAL.levels = lv.map(function (l) { return l.height; });
          if (lv.length) { hls.startLevel = 0; hls.currentLevel = 0; }
          var n = document.getElementById('qnote');
          if (n) n.textContent = 'من المصدر الأصلي. الجودات المتاحة من vidmoly: ' + QUAL.levels.join(' / ') + 'p' +
            (QUAL.levels[0] > 144 ? ' — مفيش أقل من ' + QUAL.levels[0] + 'p عندهم، فالبداية على ' + QUAL.levels[0] + 'p' : '') +
            ' · الزرار بيختار أقرب جودة متاحة';
          showEstimate(lv[0]);
          Array.prototype.forEach.call(document.querySelectorAll('.qbtn'), function (b) {
            b.disabled = !QUAL.levels.length;
            b.classList.toggle('on', +b.getAttribute('data-q') === nearestLabel(lv[0].height));
          });
        });
        hls.on(window.Hls.Events.ERROR, function (e, d) {
          if (d && d.fatal) { iframeFallback(part); }
        });
      }).catch(function () { iframeFallback(part); });
    });
  }

  function ytPlayer(part) {
    var w = document.getElementById('pwrap');
    w.innerHTML = '<iframe id="pframe" src="' + esc(embed(part)) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>';
    QUAL.mode = 'yt';
    var ready = function () {
      try {
        YT_PLAYER = new window.YT.Player('pframe', { events: { onReady: function () { YT_READY = true; } } });
      } catch (e) {}
    };
    if (window.YT && window.YT.Player) ready();
    else if (!window.__ytApi) {
      window.__ytApi = true;
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
      window.onYouTubeIframeAPIReady = ready;
    } else setTimeout(ready, 400);
  }

  function nearestLabel(h) {
    return LEVELS.reduce(function (a, b) { return Math.abs(b.p - h) < Math.abs(a.p - h) ? b : a; }).p;
  }

  function showEstimate(lv) {
    var d = document.getElementById('dest');
    if (!d || !lv) return;
    if (lv.bitrate) {
      var mbmin = lv.bitrate * 60 / 8 / 1048576;
      d.textContent = lv.height + 'p · ≈ ' + mbmin.toFixed(1) + ' ميجا/دقيقة · ' + (mbmin * 60).toFixed(0) + ' ميجا/ساعة';
    } else { d.textContent = lv.height + 'p'; }
  }

  function setQuality(L) {
    var note = document.getElementById('qnote');
    if (QUAL.mode === 'yt') {
      if (!YT_PLAYER || !YT_READY) { if (note) note.textContent = 'بيتم تحميل مشغل يوتيوب…'; return; }
      YT_PLAYER.setPlaybackQuality(L.yt);
      if (note) note.textContent = 'يوتيوب بيختار أقرب جودة متاحة (المطلوب ' + L.p + 'p) · التقدير تقريبي';
      return;
    }
    if (QUAL.mode === 'hls' && QUAL.hls && QUAL.levels.length) {
      var meta = (QUAL.levelsMeta || []).reduce(function (a, b) { return Math.abs(b.height - L.p) < Math.abs(a.height - L.p) ? b : a; });
      QUAL.hls.currentLevel = meta.i;
      showEstimate(meta);
      if (note) note.textContent = 'الجودة الحالية ' + meta.height + 'p من المصدر الأصلي · التقدير من معدل البِت الفعلي';
    }
  }

  /* ---------- router ---------- */
  function route() {
    var h = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    window.scrollTo(0, 0);
    if (!h.length) return viewHome();
    var k = h[0];
    if (k === 's') return viewSubject(+h[1]);
    if (k === 't') return viewTeacher(+h[1], +h[2]);
    if (k === 'c') return viewChapter(+h[1], +h[2], +h[3]);
    if (k === 'l') return viewLesson(+h[1], +h[2], +h[3], +h[4], h[5] != null ? +h[5] : 0);
    return viewHome();
  }

  window.addEventListener('hashchange', route);

  load().then(function () {
    document.getElementById('sub').textContent = DATA.subtitle || 'الصف الثالث الثانوي';
    route();
  }).catch(function () {
    $app.innerHTML = '<div class="empty">مش قادر أحمّل المحتوى. <a href="" onclick="location.reload();return false">جرّب تحديث الصفحة</a></div>';
  });
})();
