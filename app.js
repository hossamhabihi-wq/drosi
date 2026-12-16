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
    var totalL = 0, totalV = 0, totalF = 0;
    var cards = DATA.courses.map(function (c, i) {
      var k = counts(c);
      totalL += k.l; totalV += k.v; totalF += k.f;
      return '<a class="card" href="#/c/' + i + '">' +
        '<div class="sub">' + esc(c.subject) + '</div>' +
        '<div class="ttl">' + esc(c.title) + '</div>' +
        '<div class="who">' + esc(c.teacher) + '</div>' +
        '<div class="meta">' +
        '<span class="pill">' + num(k.l) + ' حصة</span>' +
        '<span class="pill">' + num(k.v) + ' فيديو</span>' +
        '<span class="pill">' + num(k.f) + ' ملف</span>' +
        '</div></a>';
    }).join('');
    document.getElementById('footstats').textContent =
      num(DATA.courses.length) + ' كورس · ' + num(totalL) + ' حصة · ' + num(totalV) + ' فيديو · ' + num(totalF) + ' ملف';
    $app.innerHTML =
      '<div class="hero"><h1>حصص ومراجعات</h1>' +
      '<p>اختار الكورس، وبعدها الحصة. الفيديوهات من مصادرها الأصلية، والملفات تحت كل حصة.</p></div>' +
      '<div class="grid">' + cards + '</div>';
  }

  function viewCourse(ci) {
    var c = DATA.courses[ci];
    if (!c) return viewHome();
    var k = counts(c);
    var rows = c.lessons.map(function (l, li) {
      return '<a class="row" href="#/c/' + ci + '/' + li + '/0">' +
        '<span class="rownum">' + num(li + 1) + '</span>' +
        '<span class="rowt">' + esc(l.title) + '</span>' +
        '<span class="spacer"></span>' +
        (l.videos.length ? '<span class="badge">' + num(l.videos.length) + ' فيديو</span>' : '') +
        (l.files.length ? '<span class="badge">' + num(l.files.length) + ' ملف</span>' : '') +
        '</a>';
    }).join('');
    $app.innerHTML =
      '<div class="crumbs"><a href="#/">الرئيسية</a> · ' + esc(c.subject) + '</div>' +
      '<div class="hero"><h1>' + esc(c.title) + '</h1>' +
      '<p>' + esc(c.teacher) + ' · ' + esc(c.subject) + '</p></div>' +
      '<div class="sechead"><h2>الحصص</h2><span class="chip">' + num(k.l) + ' حصة</span></div>' +
      '<div class="list">' + rows + '</div>';
  }

  function srcNote(kind) {
    if (kind === 'yt') return 'يوتيوب — التحكم في الجودة متاح';
    if (kind === 'vm') return 'مشغّل خارجي (vidmoly) — مش ممكن التحكم في جودته';
    if (kind === 'gd') return 'جوجل درايف — مش ممكن التحكم في جودته';
    return 'مصدر خارجي — مش ممكن التحكم في جودته';
  }

  function viewLesson(ci, li, pi) {
    var c = DATA.courses[ci]; if (!c) return viewHome();
    var l = c.lessons[li]; if (!l) return viewCourse(ci);
    var part = l.videos[pi] || l.videos[0] || null;
    var isYT = part && part.kind === 'yt';

    var chips = l.videos.map(function (v, i) {
      return '<button class="pchip' + (i === pi ? ' on' : '') + '" data-i="' + i + '">' +
        '<span class="pn">' + num(i + 1) + '</span><span class="pl">' + esc(v.label || ('الجزء ' + (i + 1))) + '</span></button>';
    }).join('');

    var qbtns = LEVELS.map(function (L, i) {
      return '<button class="qbtn' + (i === 2 ? ' on' : '') + '" data-q="' + L.p + '"' + (isYT ? '' : ' disabled') + '>' +
        L.p + 'p</button>';
    }).join('');

    var files = l.files.length ? l.files.map(function (f) {
      var ext = (f.mime || '').indexOf('pdf') > -1 ? 'PDF' : (f.mime || '').indexOf('image') > -1 ? 'IMG' : 'ملف';
      return '<a class="frow" href="' + esc(f.url) + '" target="_blank" rel="noopener">' +
        '<span class="fic">' + ext + '</span>' +
        '<span><span class="fn">' + esc(f.name) + '</span><br><span class="fsub">' + mb(f.bytes) + ' · اضغط للتحميل</span></span>' +
        '<span class="fdl">تحميل</span></a>';
    }).join('') : '<div class="empty">مفيش ملفات على الحصة دي.</div>';

    var player = part
      ? '<div class="player"><iframe id="pframe" src="' + esc(embed(part)) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>'
      : '<div class="empty">الحصة دي ملهاش فيديو مرفوع.</div>';

    var prev = li > 0 ? '<a href="#/c/' + ci + '/' + (li - 1) + '/0">الحصة السابقة</a>' : '<a class="off">الحصة السابقة</a>';
    var next = li < c.lessons.length - 1 ? '<a href="#/c/' + ci + '/' + (li + 1) + '/0">الحصة التالية</a>' : '<a class="off">الحصة التالية</a>';

    $app.innerHTML =
      '<div class="crumbs"><a href="#/">الرئيسية</a> · <a href="#/c/' + ci + '">' + esc(c.title) + '</a></div>' +
      player +
      '<div class="qbar"><span class="lab">الجودة</span>' + qbtns +
      '<span class="dataest" id="dest">≈ ' + LEVELS[2].mb + ' ميجا / دقيقة</span></div>' +
      '<div class="qnote" id="qnote">' + (part ? srcNote(part.kind) : '') +
      ' · التقدير تقريبي (≈ ' + (LEVELS[2].mb * 60).toFixed(0) + ' ميجا للساعة على 300p)' + '</div>' +
      (chips ? '<div class="pchips">' + chips + '</div>' : '') +
      '<h1 class="ltitle">' + esc(l.title) + '</h1>' +
      '<div class="lmeta">' + esc(c.teacher) + ' · ' + esc(c.subject) + ' · الحصة ' + num(li + 1) + ' من ' + num(c.lessons.length) + '</div>' +
      '<div class="sechead"><h2>الملفات</h2><span class="chip">' + num(l.files.length) + '</span></div>' +
      '<div class="flist">' + files + '</div>' +
      '<div class="nav">' + prev + next + '</div>';

    Array.prototype.forEach.call(document.querySelectorAll('.pchip'), function (b) {
      b.onclick = function () { location.hash = '#/c/' + ci + '/' + li + '/' + b.getAttribute('data-i'); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('.qbtn'), function (b) {
      b.onclick = function () {
        Array.prototype.forEach.call(document.querySelectorAll('.qbtn'), function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        var p = +b.getAttribute('data-q');
        var L = LEVELS.filter(function (x) { return x.p === p; })[0];
        document.getElementById('dest').textContent = '≈ ' + L.mb + ' ميجا / دقيقة · ' + (L.mb * 60).toFixed(0) + ' ميجا / ساعة';
        setQuality(L);
      };
    });
    if (isYT) setupYT();
  }

  function embed(v) {
    if (v.kind === 'yt') {
      return 'https://www.youtube.com/embed/' + encodeURIComponent(v.url.split('/embed/')[1] || '') +
        '?rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
    }
    if (v.kind === 'vm') return String(v.url).replace(/vidmoly\.(me|to)\//i, 'vidmoly.biz/');
    return v.url;
  }

  /* ---------- YouTube quality control ---------- */
  function setupYT() {
    YT_PLAYER = null;
    YT_READY = false;
    YT_PENDING = null;
    if (window.YT && window.YT.Player) { attachYT(); return; }
    if (!window.__ytApi) {
      window.__ytApi = true;
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
      window.onYouTubeIframeAPIReady = attachYT;
    } else {
      setTimeout(attachYT, 300);
    }
  }
  function attachYT() {
    var f = document.getElementById('pframe');
    if (!f || !window.YT || !window.YT.Player) return;
    try {
      YT_PLAYER = new window.YT.Player('pframe', {
        events: {
          onReady: function () {
            YT_READY = true;
            if (YT_PENDING) { YT_PLAYER.setPlaybackQuality(YT_PENDING); YT_PENDING = null; }
          }
        }
      });
    } catch (e) { YT_PLAYER = null; }
  }
  function setQuality(L) {
    var note = document.getElementById('qnote');
    if (!YT_PLAYER || !YT_READY) { YT_PENDING = L.yt; if (note) note.textContent = 'بيتم تحميل مشغل يوتيوب…'; return; }
    YT_PLAYER.setPlaybackQuality(L.yt);
    if (note) note.textContent = 'يوتيوب بيختار أقرب جودة متاحة للفيديو ده (المطلوب ' + L.p + 'p → ' + L.yt + ') · التقدير تقريبي';
  }

  /* ---------- router ---------- */
  function route() {
    var h = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    window.scrollTo(0, 0);
    if (!h.length) return viewHome();
    if (h[0] === 'c' && h[1] != null) {
      var ci = +h[1];
      if (h[2] != null) return viewLesson(ci, +h[2], h[3] != null ? +h[3] : 0);
      return viewCourse(ci);
    }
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
