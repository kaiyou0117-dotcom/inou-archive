/* 異能スレ アーカイブ ビューア - 静的サイト用(GitHub Pages) */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var app = $('#app');
  var ORIGIN_BOARD = 'https://bbs.animanch.com/board/';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtNum(n) { return Number(n).toLocaleString('ja-JP'); }
  function parseTs(s) {
    var m = /(\d\d)\/(\d\d)\/(\d\d).*?(\d\d):(\d\d):(\d\d)/.exec(s || '');
    if (!m) return 0;
    return Date.parse('20' + m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6] + '+09:00');
  }
  function fmtDate(ms) {
    if (!ms) return '-';
    var d = new Date(ms + 9 * 3600 * 1000);
    return d.getUTCFullYear() + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + String(d.getUTCDate()).padStart(2, '0');
  }

  /* ---------- テーマ ---------- */
  function applyTheme(dark) {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var cb = $('#darkmode'); if (cb) cb.checked = dark;
  }
  (function initTheme() {
    var dark = false;
    try {
      var v = localStorage.getItem('isou_theme');
      dark = v ? v === 'dark' : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch (e) {}
    applyTheme(dark);
    $('#darkmode').addEventListener('change', function (e) {
      applyTheme(e.target.checked);
      try { localStorage.setItem('isou_theme', e.target.checked ? 'dark' : 'light'); } catch (err) {}
      if (/^#\/extras\/theme/.test(location.hash) && typeof renderTheme === 'function') renderTheme();
    });
  })();


  /* ---------- テーマ・カラーカスタム ---------- */
  var CUSTOM_KEY = 'isou_custom';
  var THEME_VARS = [['bg', 'ページの背景'], ['panel', 'スレ・レスの背景'], ['text', '文字の色'], ['sub', '薄い文字(日付など)'],
    ['link', 'リンクの色'], ['name', '名前の色'], ['line', '区切り線'], ['badge-bg', 'レス番号の背景'], ['head-line', '見出しの線']];
  var THEME_DEF = {
    light: { bg: '#f1f1f1', panel: '#ffffff', text: '#222222', sub: '#666666', line: '#d9d9d9', link: '#1a62c9', name: '#1a62c9', 'badge-bg': '#4a86d8', 'head-line': '#2f6fcf' },
    dark: { bg: '#15171a', panel: '#1f2226', text: '#e6e6e6', sub: '#a0a0a0', line: '#3a3f45', link: '#6fa8ff', name: '#6fa8ff', 'badge-bg': '#2f5da8', 'head-line': '#4a86d8' }
  };
  var THEME_PRESETS = [
    { name: '標準', mode: 'light', c: {} },
    { name: 'セピア', mode: 'light', c: { bg: '#efe6d2', panel: '#faf3e3', text: '#4a3b28', sub: '#8a7a62', line: '#d8c9a8', link: '#a0521d', name: '#a0521d', 'badge-bg': '#b8864b', 'head-line': '#b8864b' } },
    { name: 'ミント', mode: 'light', c: { bg: '#e6f2ec', panel: '#ffffff', text: '#1f2d27', sub: '#5f7a6d', line: '#c3dccf', link: '#1d7a55', name: '#1d7a55', 'badge-bg': '#3a9d76', 'head-line': '#2f8a65' } },
    { name: 'さくら', mode: 'light', c: { bg: '#f8e9ee', panel: '#fffafc', text: '#3a2630', sub: '#8a6573', line: '#ecc9d5', link: '#c2417a', name: '#c2417a', 'badge-bg': '#d96a98', 'head-line': '#d96a98' } },
    { name: '標準(ダーク)', mode: 'dark', c: {} },
    { name: '漆黒', mode: 'dark', c: { bg: '#000000', panel: '#0d0d0f', text: '#e0e0e0', sub: '#8d8d8d', line: '#2a2a2e', link: '#7db4ff', name: '#7db4ff', 'badge-bg': '#2a4f8f', 'head-line': '#3d6fc0' } },
    { name: '紺', mode: 'dark', c: { bg: '#0e1626', panel: '#16213a', text: '#dfe7f5', sub: '#8fa0c0', line: '#2c3b5c', link: '#8cc0ff', name: '#8cc0ff', 'badge-bg': '#2f5da8', 'head-line': '#4a86d8' } }
  ];
  var THEME_FONTS = [
    ['', '標準(ゴシック体)'],
    ['"Hiragino Mincho ProN","Yu Mincho","MS PMincho",serif', '明朝体'],
    ['"MS PGothic","Osaka","IPAMonaPGothic",monospace', 'AA向け(MS Pゴシック風)'],
    ['"Hiragino Maru Gothic ProN","Rounded Mplus 1c","Meiryo",sans-serif', '丸ゴシック風']
  ];
  var custom = (function () {
    var c = { light: {}, dark: {}, scale: 100, font: '', lh: 0 };
    try {
      var r = JSON.parse(localStorage.getItem(CUSTOM_KEY) || 'null');
      if (r && typeof r === 'object') {
        c.light = r.light || {}; c.dark = r.dark || {};
        c.scale = +r.scale || 100; c.font = r.font || ''; c.lh = +r.lh || 0;
      }
    } catch (e) {}
    return c;
  })();
  function saveCustom() { try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(custom)); } catch (e) {} }
  function applyCustom() {
    var css = '';
    ['light', 'dark'].forEach(function (mode) {
      var o = custom[mode], rules = '';
      Object.keys(o).forEach(function (k) {
        if (/^#[0-9a-fA-F]{6}$/.test(o[k])) rules += '--' + k + ':' + o[k] + ';';
      });
      if (/^#[0-9a-fA-F]{6}$/.test(o.panel || '')) rules += '--popup-bg:' + o.panel + ';--input-bg:' + o.panel + ';';
      if (rules) css += ':root[data-theme="' + mode + '"]{' + rules + '}\n';
    });
    if (custom.scale && custom.scale !== 100) css += 'html{font-size:' + (62.5 * custom.scale / 100) + '%}\n';
    if (custom.font) css += 'body,button,input,select,textarea{font-family:' + custom.font + '}\n';
    if (custom.lh) css += '.resbody p{line-height:' + custom.lh + '}\n';
    var el = document.getElementById('custom-style');
    if (!el) { el = document.createElement('style'); el.id = 'custom-style'; document.head.appendChild(el); }
    el.textContent = css;
  }
  applyCustom();

  /* ---------- データ ---------- */
  var manifest = null;
  var byId = new Map();
  var byNumber = new Map();   // キーは「種類:番号」
  var MAIN_CAT = '本編';
  function catOf(t) { return t.cat || MAIN_CAT; }
  function catLabel(c) { return c === MAIN_CAT ? '表スレ' : c; }
  function numKey(t) { return catOf(t) + ':' + t.number; }
  function subTag(t) { return t.sub ? '<span class="subtag">' + esc(t.sub) + '</span>' : ''; }
  function catList() {
    var seen = {}, out = [];
    manifest.threads.forEach(function (t) { var c = catOf(t); if (!seen[c]) { seen[c] = 1; out.push(c); } });
    out.sort(function (a, b) { return a === MAIN_CAT ? -1 : b === MAIN_CAT ? 1 : a.localeCompare(b, 'ja'); });
    return out;
  }
    function numText(t) { return t.number === null || t.number === undefined ? '—' : t.number; }
  function catOptions(sel, allLabel) {
    return '<option value="all"' + (sel === 'all' ? ' selected' : '') + '>' + allLabel + '</option>' + catList().map(function (c) {
      return '<option value="' + esc(c) + '"' + (sel === c ? ' selected' : '') + '>' + esc(catLabel(c)) + 'のみ</option>';
    }).join('');
  }
  var memCache = new Map();   // id -> データ
  var normCache = new Map();  // id -> 検索用に正規化した文字列

  function norm(s) { return String(s || '').normalize('NFKC').toLowerCase(); }

  // IndexedDB(2回目以降の検索を速くするための保存場所)。使えなくても動く
  var dbp = null;
  function openDB() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve) {
      try {
        var req = indexedDB.open('isou-archive', 1);
        req.onupgradeneeded = function () { req.result.createObjectStore('threads', { keyPath: 'id' }); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return dbp;
  }
  function idbGet(id) {
    return openDB().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var r = db.transaction('threads').objectStore('threads').get(id);
          r.onsuccess = function () { resolve(r.result || null); };
          r.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    });
  }
  function idbPut(rec) {
    return openDB().then(function (db) {
      if (!db) return;
      try { db.transaction('threads', 'readwrite').objectStore('threads').put(rec); } catch (e) {}
    });
  }
  function sigOf(t) { return t.bytes + ':' + t.savedAt + (t.fb ? ':fb' + (t.rev || '') : ''); }
  // Firebase(管理用ページから追加されたスレ)の置き場。つながらなくても、GitHub上の魚拓だけで動く
  var FB_URL = (window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.databaseURL || '').replace(/\/$/, '');
  function fbFetch(path, ms) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 10000) : null;
    return fetch(FB_URL + '/' + path + '.json', ctl ? { signal: ctl.signal } : {}).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error('Firebase ' + r.status);
      return r.json();
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  function getThread(id) {
    if (memCache.has(id)) return Promise.resolve(memCache.get(id));
    var t = byId.get(id);
    if (!t) return Promise.reject(new Error('スレが見つかりません: ' + id));
    return idbGet(id).then(function (rec) {
      if (rec && rec.sig === sigOf(t)) { memCache.set(id, rec.data); return rec.data; }
      var loader = t.fb
        ? fbFetch('threads/' + encodeURIComponent(id), 30000).then(function (o) {
            if (!o || typeof o.json !== 'string') throw new Error('読み込み失敗(Firebase): ' + id);
            return JSON.parse(o.json);
          })
        : fetch('data/' + t.file).then(function (r) {
            if (!r.ok) throw new Error('読み込み失敗: ' + t.file);
            return r.json();
          });
      return loader.then(function (data) {
        memCache.set(id, data);
        idbPut({ id: id, sig: sigOf(t), data: data });
        return data;
      });
    });
  }
  function getNorm(id, data) {
    var c = normCache.get(id);
    if (c) return c;
    c = { t: data.posts.map(function (p) { return norm(p.text); }), n: data.posts.map(function (p) { return norm(p.name); }) };
    normCache.set(id, c);
    return c;
  }

  /* ---------- 文字の整形 ---------- */
  function normMap(s) {
    var n = '', map = [];
    for (var i = 0; i < s.length;) {
      var cp = s.codePointAt(i);
      var ch = String.fromCodePoint(cp);
      var nc = ch.normalize('NFKC').toLowerCase();
      for (var k = 0; k < nc.length; k++) map.push(i);
      n += nc;
      i += ch.length;
    }
    map.push(s.length);
    return { n: n, map: map };
  }
  function highlight(raw, terms) {
    if (!terms || !terms.length || !raw) return esc(raw);
    var nm = normMap(raw), ranges = [];
    terms.forEach(function (t) {
      if (!t) return;
      var from = 0, idx;
      while ((idx = nm.n.indexOf(t, from)) >= 0) {
        ranges.push([nm.map[idx], nm.map[Math.min(idx + t.length, nm.map.length - 1)]]);
        from = idx + t.length;
      }
    });
    if (!ranges.length) return esc(raw);
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var out = '', pos = 0;
    ranges.forEach(function (r) {
      if (r[1] <= pos) return;
      var s = Math.max(r[0], pos);
      out += esc(raw.slice(pos, s)) + '<mark>' + esc(raw.slice(s, r[1])) + '</mark>';
      pos = r[1];
    });
    return out + esc(raw.slice(pos));
  }
  // あにまんのスレURLが、このアーカイブに保存済みなら、アーカイブ内の移動先を返す
  function archiveRoute(href) {
    var m = /^https?:\/\/bbs\.animanch\.com\/board\/(\d+)\/?(?:\?[^#]*?\bres=(\d+))?/.exec(href || '');
    if (!m || !byId.has(m[1])) return null;
    return { id: m[1], res: m[2] ? parseInt(m[2], 10) : null };
  }
  function anchorFor(href, innerHTML, cls, curTid) {
    var r = archiveRoute(href);
    if (r) {
      return '<a class="' + cls + ' internal" href="#/t/' + r.id + (r.res ? '/' + r.res : '') + '"' +
        (r.res ? ' data-t="' + r.id + '" data-res="' + r.res + '"' : '') + '>' + innerHTML + '</a>';
    }
    return '<a class="' + cls + '" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + innerHTML + '</a>';
  }
  // 「タイトル｜あにまん掲示板説明文…bbs.animanch.com」のようなリンクカードの文字を、見やすい形にする
  // 記事のタイトルと説明文がくっついた文字から、タイトルの長さを推測する(telegra.ph など)
  var CARD_KEYS = ['使用コテ', 'キャラクター名', 'キャラ名', '氏名', '名前', '概要', '性別', '年齢', '種族'];
  function cardTitleLen(t, href) {
    // 1) telegra.ph のURLに含まれる題名と、文頭を照らし合わせる(記号の違いは無視)
    var m = /^https?:\/\/(?:telegra\.ph|graph\.org|te\.legra\.ph)\/([^?#]+)/i.exec(href || '');
    if (m) {
      var slug = '';
      try { slug = decodeURIComponent(m[1]); } catch (e) { slug = m[1]; }
      slug = slug.replace(/(-\d{2}-\d{2})(-\d+)?$/, '');
      var want = slug.replace(/[^\p{L}\p{N}]/gu, '');
      if (want.length >= 2) {
        var got = '';
        for (var i = 0; i < t.length && i < 80; i++) {
          if (/[\p{L}\p{N}]/u.test(t.charAt(i))) got += t.charAt(i);
          if (got.length === want.length) return got === want ? i + 1 : 0;
          if (got !== want.slice(0, got.length)) break;
        }
      }
    }
    // 2) 「名前」「概要」など、説明文の書き出しによくある言葉の手前までをタイトルとみなす
    var best = -1;
    CARD_KEYS.forEach(function (key) {
      var i = t.indexOf(key);
      if (i >= 1 && i <= 40 && (best < 0 || i < best)) best = i;
    });
    return best > 0 ? best : 0;
  }
  function cardHTML(link, curTid) {
    var t = String(link.raw || link.text || ''), href = link.href;
    var domain = '';
    var dm = /(bbs\.animanch\.com|w\.atwiki\.jp|[a-z0-9.-]+\.[a-z]{2,})\s*$/i.exec(t);
    if (dm && t.length > dm[0].length) { domain = dm[1]; t = t.slice(0, dm.index); }
    t = t.replace(/\s+$/, '');
    var title = '', desc = '';
    var k = t.indexOf('｜あにまん掲示板');
    var nl = t.indexOf('\n');
    if (k >= 0) { title = t.slice(0, k + '｜あにまん掲示板'.length); desc = t.slice(k + '｜あにまん掲示板'.length); }
    else if ((k = cardTitleLen(t, href)) > 0) { title = t.slice(0, k); desc = t.slice(k); }
    else if (nl > 0 && nl <= 40) { title = t.slice(0, nl); desc = t.slice(nl + 1); }
    else if (t.length <= 40) { title = t; }
    else { desc = t; }
    desc = desc.replace(/\s*\n\s*/g, ' ').trim();
    var inner = (title ? '<span class="lc-title">' + esc(title) + '</span>' : '') +
      (desc ? '<span class="lc-desc">' + esc(desc) + '</span>' : '') +
      '<span class="lc-url">' + esc(domain || href) + (archiveRoute(href) ? ' (アーカイブ内で開く)' : '') + '</span>';
    return anchorFor(href, inner, 'linkcard', curTid);
  }
  // 空白・改行の違いを無視して、text の中から needle を探し、最初に見つかった1か所を marker に置き換える
  function replaceLoose(text, needle, marker) {
    var cn = needle.replace(/\s+/g, '');
    if (cn.length < 4) return null;
    var ct = '', map = [];
    for (var i = 0; i < text.length; i++) {
      if (/\s/.test(text.charAt(i))) continue;
      ct += text.charAt(i); map.push(i);
    }
    var idx = ct.indexOf(cn);
    if (idx < 0) return null;
    var start = map[idx], end = map[idx + cn.length - 1] + 1;
    return { text: text.slice(0, start) + marker + text.slice(end), raw: text.slice(start, end) };
  }
  function inline(raw, tid, terms, links) {
    var re = /(https?:\/\/[^\s<>"\u0001]+)|(>>(\d+))|\u0001(\d+)\u0001/g, out = '', last = 0, m;
    while ((m = re.exec(raw))) {
      out += highlight(raw.slice(last, m.index), terms);
      if (m[1]) {
        out += anchorFor(m[1], esc(m[1]), 'extlink', tid);
      } else if (m[4] !== undefined) {
        var lk = links && links[parseInt(m[4], 10)];
        out += lk ? cardHTML(lk, tid) : '';
      } else {
        out += '<a class="reslink" data-t="' + esc(tid) + '" data-res="' + m[3] + '" href="#/t/' + esc(tid) + '/' + m[3] + '">&gt;&gt;' + m[3] + '</a>';
      }
      last = m.index + m[0].length;
    }
    return out + highlight(raw.slice(last), terms);
  }
  function bodyHTML(p, tid, terms) {
    var cls = p.deleted ? 'disabled' : (p.cls || 'nomal');
    // リンクカードの文字を目印に置き換えてから、行ごとに整形する
    var text = String(p.text || '');
    var links = (p.links || []).map(function (l) { return { text: l.text, href: l.href, raw: null }; });
    links.forEach(function (lk, i) {
      if (!lk.text || lk.text.length <= 3) return;
      var r = replaceLoose(text, lk.text, '\u0001' + i + '\u0001');
      if (r) { text = r.text; lk.raw = r.raw; }
    });
    var lines = text.split('\n');
    var html = lines.map(function (ln) {
      return ln === '' ? '<p><br></p>' : '<p>' + inline(ln, tid, terms, links) + '</p>';
    }).join('');
    var imgs = '';
    if (p.images && p.images.length) {
      imgs = '<div class="thumbs">' + p.images.map(function (im) {
        return '<a class="thumb" href="' + esc(im.full) + '" target="_blank" rel="noopener noreferrer">' +
          '<img src="' + esc(im.thumb || im.full) + '" loading="lazy" referrerpolicy="no-referrer" alt=""></a>';
      }).join('') + '</div>';
    }
    var rep = '';
    if (p.repliedBy && p.repliedBy.length) {
      rep = '<div class="replies">' + p.repliedBy.map(function (n) {
        return '<a class="reslink" data-t="' + esc(tid) + '" data-res="' + n + '" href="#/t/' + esc(tid) + '/' + n + '">&gt;&gt;' + n + '</a>';
      }).join('') + '</div>';
    }
    return '<div class="resbody ' + esc(cls) + '">' + html + imgs + rep + '</div>';
  }
  function headerHTML(p, extra) {
    return '<div class="resheader">' + (extra || '') +
      '<span class="resnumber">≫' + p.no + '</span>' +
      '<span class="resname">' + esc(p.name) + '</span>' +
      '<span class="resposted">' + esc(p.posted) + '</span>' +
      '<span class="heart' + (p.likes ? '' : ' zero') + '">♡ ' + (p.likes || 0) + '</span></div>';
  }


  /* ---------- ブックマーク(このブラウザ内に保存。no=0 はスレ自体) ---------- */
  var BM_KEY = 'isou_bookmarks';
  function lsGet(k, def) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function bmList() { var l = lsGet(BM_KEY, []); return Array.isArray(l) ? l : []; }
  function bmIndex(tid, no) { var l = bmList(); for (var i = 0; i < l.length; i++) if (l[i].t === tid && l[i].no === no) return i; return -1; }
  function bmBtn(tid, no) {
    var on = bmIndex(tid, no) >= 0;
    return '<button type="button" class="bm' + (on ? ' on' : '') + '" data-t="' + tid + '" data-no="' + no + '" title="ブックマークを付ける/外す">' + (on ? '★' : '☆') + '</button>';
  }
  function refreshBmButtons() {
    Array.prototype.forEach.call(document.querySelectorAll('button.bm'), function (b) {
      var on = bmIndex(b.getAttribute('data-t'), parseInt(b.getAttribute('data-no'), 10)) >= 0;
      b.classList.toggle('on', on); b.textContent = on ? '★' : '☆';
    });
  }
  function toggleBookmark(tid, no) {
    var l = bmList(), i = bmIndex(tid, no);
    if (i >= 0) { l.splice(i, 1); lsSet(BM_KEY, l); refreshBmButtons(); return Promise.resolve(); }
    var t = byId.get(tid);
    if (!t) return Promise.resolve();
    if (no === 0) {
      l.unshift({ t: tid, no: 0, num: t.number, title: t.title, at: Date.now() });
      lsSet(BM_KEY, l); refreshBmButtons();
      return Promise.resolve();
    }
    return getThread(tid).then(function (data) {
      var p = data.posts.find(function (x) { return x.no === no; });
      if (!p) return;
      var l2 = bmList();
      l2.unshift({ t: tid, no: no, num: t.number, title: t.title, name: p.name, posted: p.posted, text: (p.text || '').slice(0, 160), at: Date.now() });
      lsSet(BM_KEY, l2); refreshBmButtons();
    }).catch(function () {});
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button.bm');
    if (!b) return;
    e.preventDefault();
    var tid = b.getAttribute('data-t'), no = parseInt(b.getAttribute('data-no'), 10);
    var wasOn = bmIndex(tid, no) >= 0;
    closeMemo();
    toggleBookmark(tid, no).then(function () {
      if (!wasOn && bmIndex(tid, no) >= 0 && document.body.contains(b)) openMemo(b, tid, no);
    });
  });
  function setMemo(tid, no, text) {
    var l = bmList(), i = bmIndex(tid, no);
    if (i < 0) return;
    if (text) l[i].memo = text; else delete l[i].memo;
    lsSet(BM_KEY, l);
  }
  var memoPop = null;
  function closeMemo() { if (memoPop) { memoPop.remove(); memoPop = null; } }
  function openMemo(btn, tid, no) {
    closeMemo();
    var d = document.createElement('div');
    d.className = 'memo-pop';
    d.innerHTML = '<input type="text" maxlength="100" placeholder="一言メモ(なくてもOK)"><button type="button" class="btn">保存</button>';
    document.body.appendChild(d);
    var r = btn.getBoundingClientRect();
    d.style.top = (r.bottom + window.scrollY + 4) + 'px';
    d.style.left = Math.max(4, Math.min(r.left + window.scrollX, document.documentElement.clientWidth - d.offsetWidth - 4)) + 'px';
    var inp = d.querySelector('input');
    var save = function () { setMemo(tid, no, inp.value.trim()); closeMemo(); };
    d.querySelector('button').onclick = save;
    inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } else if (e.key === 'Escape') closeMemo(); };
    memoPop = d;
    inp.focus();
  }
  document.addEventListener('mousedown', function (e) {
    if (memoPop && !memoPop.contains(e.target) && !(e.target.closest && e.target.closest('button.bm'))) closeMemo();
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains('bm-memo')) setMemo(t.getAttribute('data-t'), parseInt(t.getAttribute('data-no'), 10), t.value.trim());
  });
  function memoInput(b) {
    return '<input type="text" class="bm-memo" maxlength="100" data-t="' + b.t + '" data-no="' + b.no + '" placeholder="一言メモ" value="' + esc(b.memo || '') + '">';
  }

  /* ---------- ルーティング ---------- */
  var currentRoute = null;
  function navigate(route) {
    if (route === currentRoute) { show(route); return; }
    currentRoute = route;
    try { if (location.hash.slice(1) !== route) location.hash = route; } catch (e) {}
    show(route);
  }
  window.addEventListener('hashchange', function () {
    var r = location.hash.slice(1);
    if (r === currentRoute) return;
    currentRoute = r;
    show(r);
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (!a) return;
    e.preventDefault();
    hidePopup();
    var rs = a.getAttribute('data-res');
    if (rs && view && a.getAttribute('data-t') === view.id) { scrollToRes(parseInt(rs, 10)); return; }
    navigate(a.getAttribute('href').slice(1));
  });

  var searchToken = 0;
  function show(route) {
    searchToken++;           // 実行中の検索を止める
    hidePopup();
    route = route || '/';
    var qi = route.indexOf('?');
    var path = qi >= 0 ? route.slice(0, qi) : route;
    var params = new URLSearchParams(qi >= 0 ? route.slice(qi + 1) : '');
    var m;
    if ((m = /^\/t\/(\d+)(?:\/(\d+))?$/.exec(path))) renderThread(m[1], m[2] ? parseInt(m[2], 10) : null);
    else if (path === '/s') renderSearch(params);
    else if (path === '/extras') renderExtras();
    else if (path === '/extras/bookmarks') renderBookmarks();
    else if (path === '/extras/miss') renderMiss();
    else if (path === '/extras/theme') renderTheme();
    else renderHome();
    if (!(m && m[2])) window.scrollTo(0, 0);
  }

  /* ---------- ホーム(スレ一覧) ---------- */
  var listState = { key: 'number', dir: -1, filter: '', cat: 'all' };
  var COLS = [
    { key: 'number', label: 'スレ番号', num: true },
    { key: 'cat', label: '種類' },
    { key: 'title', label: 'タイトル' },
    { key: 'count', label: 'レス', num: true },
    { key: 'images', label: '画像', num: true, sm: true },
    { key: 'firstTs', label: '開始', sm: true, nosort: true },
    { key: 'lastTs', label: '最終レス', sm: true, nosort: true }
  ];
  var SORT_LABELS = { number: 'スレ番号', count: 'レス数', images: '画像数' };

  function renderHome() {
    document.title = '異能スレ アーカイブ';
    var th = manifest.threads;
    var totalImgs = th.reduce(function (a, t) { return a + t.images; }, 0);
    var h = '<h1 class="title">ここだけ異能のある世界 アーカイブ</h1>';
    h += '<div class="panel-box stats">' +
      '<span>保存済みスレ <b>' + fmtNum(th.length) + '</b></span>' +
      catList().map(function (c) {
        return '<span>' + esc(catLabel(c)) + ' <b>' + fmtNum(th.filter(function (t) { return catOf(t) === c; }).length) + '</b></span>';
      }).join('') +
      '<span>画像 <b>' + fmtNum(totalImgs) + '</b></span></div>';

    h += '<div class="controls">' +
      '<label>表示 <select id="ls-cat">' + catOptions(listState.cat, 'すべて(表スレ・裏設定など)') + '</select></label>' +
      '<label>並び替え <select id="ls-key">' + Object.keys(SORT_LABELS).map(function (k) {
        return '<option value="' + k + '"' + (listState.key === k ? ' selected' : '') + '>' + SORT_LABELS[k] + '</option>';
      }).join('') + '</select></label>' +
      '<label><select id="ls-dir"><option value="-1"' + (listState.dir < 0 ? ' selected' : '') + '>大きい・新しい順 ▼</option><option value="1"' + (listState.dir > 0 ? ' selected' : '') + '>小さい・古い順 ▲</option></select></label>' +
      '<label>絞り込み <input type="text" id="ls-filter" placeholder="番号やタイトル" value="' + esc(listState.filter) + '"></label>' +
      '<span class="muted" id="ls-count"></span></div>';
    h += '<table class="threads"><thead><tr id="ls-head"></tr></thead><tbody id="ls-body"></tbody></table>';
    app.innerHTML = h;

    $('#ls-cat').onchange = function (e) { listState.cat = e.target.value; drawList(); };
    $('#ls-key').onchange = function (e) { listState.key = e.target.value; drawList(); };
    $('#ls-dir').onchange = function (e) { listState.dir = parseInt(e.target.value, 10); drawList(); };
    $('#ls-filter').oninput = function (e) { listState.filter = e.target.value; drawList(); };
    drawList();
  }
  function drawList() {
    var f = norm(listState.filter).trim();
    var rows = manifest.threads.filter(function (t) {
      if (listState.cat !== 'all' && catOf(t) !== listState.cat) return false;
      return !f || norm(t.title + ' ' + (t.number === null ? '' : t.number) + ' ' + catLabel(catOf(t)) + ' ' + (t.sub || '')).indexOf(f) >= 0;
    });
    var k = listState.key, d = listState.dir;
    rows = rows.slice().sort(function (a, b) {
      if (k === 'cat') return d * catLabel(catOf(a)).localeCompare(catLabel(catOf(b)), 'ja') || ((b.number || 0) - (a.number || 0));
      // 「スレ番号」で並べ替えるときは、そのスレの開始時刻の順にする(表スレ・裏設定などが混ざっても時系列になる)
      if (k === 'number') return d * ((a.firstTs || 0) - (b.firstTs || 0)) || d * ((a.number || 0) - (b.number || 0));
      var x = a[k], y = b[k];
      if (typeof x === 'string') return d * x.localeCompare(y, 'ja');
      return d * ((x || 0) - (y || 0)) || ((b.number || 0) - (a.number || 0));
    });
    $('#ls-head').innerHTML = COLS.map(function (c) {
      var cls = (c.num ? 'num ' : '') + (c.sm ? 'hide-sm ' : '') + (c.key === k ? 'sorted' + (d > 0 ? ' asc' : '') : '');
      return '<th data-k="' + c.key + '" class="' + cls + '">' + c.label + '</th>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#ls-head th'), function (th) {
      var key0 = th.getAttribute('data-k');
      if (key0 === 'firstTs' || key0 === 'lastTs') { th.style.cursor = 'default'; return; }
      th.onclick = function () {
        var key = th.getAttribute('data-k');
        if (listState.key === key) listState.dir = -listState.dir; else { listState.key = key; listState.dir = key === 'title' ? 1 : -1; }
        $('#ls-key').value = SORT_LABELS[listState.key] ? listState.key : $('#ls-key').value;
        $('#ls-dir').value = String(listState.dir);
        drawList();
      };
    });
    $('#ls-body').innerHTML = rows.map(function (t) {
      return '<tr><td class="num">' + numText(t) + '</td>' +
        '<td><span class="catbadge' + (catOf(t) === MAIN_CAT ? '' : ' sub') + '">' + esc(catLabel(catOf(t))) + '</span></td>' +
        '<td>' + bmBtn(t.id, 0) + '<a class="t-title" href="#/t/' + t.id + '">' + esc(t.title) + '</a></td>' +
        '<td class="num">' + t.count + '</td>' +
        '<td class="num hide-sm">' + t.images + '</td>' +
        '<td class="hide-sm">' + fmtDate(t.firstTs) + '</td>' +
        '<td class="hide-sm">' + fmtDate(t.lastTs) + '</td></tr>';
    }).join('');
    $('#ls-count').textContent = fmtNum(rows.length) + ' / ' + fmtNum(manifest.threads.length) + ' スレ';
  }

  /* ---------- スレ表示 ---------- */
  var view = null;   // { id, data, lis }

  function crumbs(title, tid) {
    return '<div class="crumbs"><span class="b"><a href="#/">TOP</a></span><span class="sep">»</span>' +
      '<span class="b"><a href="#/">カテゴリ『その他話題』</a></span><span class="sep">»</span>' +
      '<span class="b">' + (tid ? '<a href="#/t/' + tid + '">' + esc(title) + '</a>' : esc(title)) + '</span></div>';
  }

  function renderThread(id, resNo) {
    var t = byId.get(id);
    if (!t) { app.innerHTML = '<p>このスレは保存されていません。<a href="#/">一覧へ</a></p>'; return; }
    view = null;
    document.title = t.title + ' | 異能スレ アーカイブ';
    app.innerHTML = crumbs(t.title, id) + '<p class="muted">読み込み中…</p>';
    getThread(id).then(function (data) {
      if (currentRoute && currentRoute.indexOf('/t/' + id) !== 0) return;
      var prev = null, next = null, cc = catOf(t);
      if (t.number !== null && t.number !== undefined && !t.sub) { prev = byNumber.get(cc + ':' + (t.number - 1)) || null; next = byNumber.get(cc + ':' + (t.number + 1)) || null; }
      if (!prev && t.prevId && byId.has(t.prevId)) prev = byId.get(t.prevId);
      if (!next) next = manifest.threads.filter(function (x) { return x.prevId === t.id; })[0] || null;
      var lbl = function (x) { return x.number === null || x.number === undefined ? '番号なし' : x.number; };
      var h = crumbs(t.title, id) + '<h1 class="title">' + bmBtn(id, 0) + esc(t.title) + (cc === MAIN_CAT ? '' : ' <span class="catbadge sub">' + esc(catLabel(cc)) + '</span>') + (t.sub ? ' ' + subTag(t) : '') + '</h1>';
      var origUrl = ORIGIN_BOARD + id + '/';
      h += '<div class="orig-url">元のスレ(あにまん掲示板): <a href="' + esc(origUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(origUrl) + '</a></div>';
      h += '<div class="thread-tools">' +
        (prev ? '<a href="#/t/' + prev.id + '">← 前スレ(' + lbl(prev) + ')</a>' : '<span>← 前スレなし</span>') +
        (next ? '<a href="#/t/' + next.id + '">次スレ(' + lbl(next) + ') →</a>' : '<span>次スレなし →</span>') +
        '<label>レス番号へ <input type="number" id="jump" min="1" max="' + data.posts.length + '"></label>' +
        '<label>このスレ内で絞り込み <input type="text" id="tfilter" placeholder="本文・名前"></label>' +
        '<span id="tcount"></span>' +
        '</div>';
      h += '<ul class="reslist" id="reslist">' + data.posts.map(function (p) {
        return '<li class="res" id="res' + p.no + '" data-no="' + p.no + '">' + headerHTML(p, bmBtn(id, p.no)) + bodyHTML(p, id, null) + '</li>';
      }).join('') + '</ul>';
      h += '<div class="thread-tools" style="margin-top:14px">' +
        (prev ? '<a href="#/t/' + prev.id + '">← 前スレ(' + lbl(prev) + ')</a>' : '') +
        (next ? '<a href="#/t/' + next.id + '">次スレ(' + lbl(next) + ') →</a>' : '') +
        '<span>魚拓取得: ' + esc((data.savedAt || '').slice(0, 10)) + '</span></div>';
      app.innerHTML = h;
      var lis = new Map();
      Array.prototype.forEach.call(document.querySelectorAll('#reslist li.res'), function (li) { lis.set(parseInt(li.getAttribute('data-no'), 10), li); });
      view = { id: id, data: data, lis: lis };

      $('#jump').onkeydown = function (e) { if (e.key === 'Enter') { var n = parseInt(e.target.value, 10); if (n) scrollToRes(n); } };
      var nm = getNorm(id, data);
      $('#tfilter').oninput = function (e) {
        var q = norm(e.target.value).trim(), shown = 0;
        data.posts.forEach(function (p, i) {
          var ok = !q || nm.t[i].indexOf(q) >= 0 || nm.n[i].indexOf(q) >= 0;
          lis.get(p.no).classList.toggle('hidden', !ok);
          if (ok) shown++;
        });
        $('#tcount').textContent = q ? shown + ' / ' + data.posts.length + ' 件' : '';
      };
      if (resNo) setTimeout(function () { scrollToRes(resNo); }, 30);
    }).catch(function (e) {
      app.innerHTML = crumbs(t.title, id) + '<p class="warn">読み込みに失敗しました: ' + esc(e.message) + '</p>';
    });
  }
  function scrollToRes(no) {
    if (!view) return;
    var li = view.lis.get(no);
    if (!li) return;
    li.classList.remove('hidden');
    li.scrollIntoView({ block: 'start' });
    li.classList.add('hl');
    setTimeout(function () { li.classList.remove('hl'); }, 2500);
  }


  /* ---------- おまけ機能 ---------- */
  function extrasCrumbs(label) {
    return '<div class="crumbs"><span class="b"><a href="#/">TOP</a></span><span class="sep">»</span>' +
      '<span class="b">' + (label ? '<a href="#/extras">おまけ機能</a>' : 'おまけ機能') + '</span>' +
      (label ? '<span class="sep">»</span><span class="b">' + esc(label) + '</span>' : '') + '</div>';
  }
  function renderExtras() {
    document.title = 'おまけ機能 | 異能スレ アーカイブ';
    var missN = missAll().reduce(function (a, m) { return a + m.missing.length + m.dups.length; }, 0);
    app.innerHTML = extrasCrumbs() + '<h1 class="title">おまけ機能</h1>' +
      '<div class="extras-grid">' +
      '<a class="extra-card" href="#/extras/bookmarks"><b>★ ブックマーク</b><span>ブックマークしたスレとレスの一覧です(現在 ' + bmList().length + ' 件)。</span></a>' +
      '<a class="extra-card" href="#/extras/theme"><b>🎨 テーマ・カラーカスタム</b><span>色・文字の大きさ・フォントを、自由に変えられます。</span></a>' +
      '<a class="extra-card" href="#/extras/miss"><b>ミススレ立て</b><span>欠番・重複スレの一覧です(現在 ' + missN + ' 件)。</span></a>' +
      '</div><p class="muted">便利機能は、今後ここに追加していきます。</p>';
  }

  function renderTheme() {
    document.title = 'テーマ・カラーカスタム | 異能スレ アーカイブ';
    var mode = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    var cur = custom[mode], def = THEME_DEF[mode];
    var h = extrasCrumbs('テーマ・カラーカスタム') + '<h1 class="title">テーマ・カラーカスタム</h1>' +
      '<p class="muted">色の四角を押すと、好きな色を選べます。変更はすぐ画面に反映され、このブラウザの中に保存されます(端末やブラウザを変えると引き継がれません)。</p>' +
      '<h2 class="sec">編集するモード</h2><div class="theme-row">' +
      '<button type="button" class="tm-mode' + (mode === 'light' ? ' on' : '') + '" data-m="light">ライト</button>' +
      '<button type="button" class="tm-mode' + (mode === 'dark' ? ' on' : '') + '" data-m="dark">ダーク</button>' +
      '<span class="muted small">ライトとダークで、別々の色を設定できます。</span></div>' +
      '<h2 class="sec">おすすめの配色</h2><div class="theme-row">' +
      THEME_PRESETS.filter(function (p) { return p.mode === mode; }).map(function (p, i) {
        return '<button type="button" class="tm-preset" data-p="' + THEME_PRESETS.indexOf(p) + '">' + esc(p.name) + '</button>';
      }).join('') + '</div>' +
      '<h2 class="sec">色</h2><div class="theme-grid">' +
      THEME_VARS.map(function (v) {
        var val = cur[v[0]] || def[v[0]];
        return '<label class="tm-item"><input type="color" data-v="' + v[0] + '" value="' + val + '"><span>' + v[1] + '</span></label>';
      }).join('') + '</div>' +
      '<h2 class="sec">文字</h2><div class="theme-grid one">' +
      '<label class="tm-item2">文字の大きさ <input type="range" id="tm-scale" min="70" max="160" step="5" value="' + custom.scale + '"> <b id="tm-scale-v">' + custom.scale + '%</b></label>' +
      '<label class="tm-item2">レス本文の行間 <input type="range" id="tm-lh" min="0" max="2.4" step="0.1" value="' + custom.lh + '"> <b id="tm-lh-v">' + (custom.lh ? custom.lh : '標準') + '</b></label>' +
      '<label class="tm-item2">フォント <select id="tm-font">' + THEME_FONTS.map(function (f) {
        return '<option value="' + esc(f[0]) + '"' + (f[0] === custom.font ? ' selected' : '') + '>' + esc(f[1]) + '</option>';
      }).join('') + '</select></label></div>' +
      '<h2 class="sec">プレビュー</h2>' +
      '<div class="tm-preview"><div class="tm-pv-head"><span class="tm-pv-no">12</span> <span class="tm-pv-name">名無しさん</span> <span class="tm-pv-sub">2026/11/29 15:34</span></div>' +
      '<div class="tm-pv-body">これはプレビューです。<a href="javascript:void(0)">リンクの色</a>や文字の大きさを確認できます。</div></div>' +
      '<div class="theme-row" style="margin-top:14px"><button type="button" id="tm-reset-mode">このモードの色を標準に戻す</button> <button type="button" id="tm-reset-all">すべて標準に戻す</button></div>';
    app.innerHTML = h;

    function setMode(m) {
      applyTheme(m === 'dark');
      try { localStorage.setItem('isou_theme', m); } catch (e) {}
      renderTheme();
    }
    Array.prototype.forEach.call(app.querySelectorAll('.tm-mode'), function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-m')); });
    });
    Array.prototype.forEach.call(app.querySelectorAll('.tm-preset'), function (b) {
      b.addEventListener('click', function () {
        var p = THEME_PRESETS[+b.getAttribute('data-p')];
        custom[mode] = JSON.parse(JSON.stringify(p.c));
        saveCustom(); applyCustom(); renderTheme();
      });
    });
    Array.prototype.forEach.call(app.querySelectorAll('input[type=color]'), function (inp) {
      inp.addEventListener('input', function () {
        custom[mode][inp.getAttribute('data-v')] = inp.value;
        saveCustom(); applyCustom();
      });
    });
    $('#tm-scale').addEventListener('input', function (e) {
      custom.scale = +e.target.value; $('#tm-scale-v').textContent = custom.scale + '%'; saveCustom(); applyCustom();
    });
    $('#tm-lh').addEventListener('input', function (e) {
      custom.lh = +e.target.value; $('#tm-lh-v').textContent = custom.lh ? custom.lh : '標準'; saveCustom(); applyCustom();
    });
    $('#tm-font').addEventListener('change', function (e) {
      custom.font = e.target.value; saveCustom(); applyCustom();
    });
    $('#tm-reset-mode').addEventListener('click', function () {
      custom[mode] = {}; saveCustom(); applyCustom(); renderTheme();
    });
    $('#tm-reset-all').addEventListener('click', function () {
      custom = { light: {}, dark: {}, scale: 100, font: '', lh: 0 }; saveCustom(); applyCustom(); renderTheme();
    });
  }

  function renderBookmarks() {
    document.title = 'ブックマーク | 異能スレ アーカイブ';
    var l = bmList();
    var h = extrasCrumbs('ブックマーク') + '<h1 class="title">ブックマーク</h1>' +
      '<p class="muted">スレやレスの横の ☆ を押すと、ここに保存されます。ブックマークは、このブラウザの中にだけ保存されます(端末やブラウザを変えると引き継がれません)。</p>';
    if (!l.length) { app.innerHTML = h + '<p>まだブックマークがありません。</p>'; return; }
    var threads = l.filter(function (b) { return b.no === 0; });
    var res = l.filter(function (b) { return b.no !== 0; });
    h += '<div class="controls"><span class="muted">' + l.length + ' 件</span>' +
      '<button class="btn sub" id="bm-clear" type="button">すべて外す</button>' +
      '<button class="btn sub" id="bm-export" type="button">書き出し</button>' +
      '<label class="btn sub filebtn">読み込み<input type="file" id="bm-import" accept=".json,application/json" hidden></label></div>';
    h += '<h2 class="sub-title">スレ(' + threads.length + ' 件)</h2>';
    h += threads.length ? '<div class="panel-box">' + threads.map(function (b) {
      return '<div class="bm-thread">' + bmBtn(b.t, 0) + '<a href="#/t/' + b.t + '">' + esc(b.title) + '</a>' + memoInput(b) + '</div>';
    }).join('') + '</div>' : '<p class="muted">ブックマークしたスレはありません。</p>';
    h += '<h2 class="sub-title">レス(' + res.length + ' 件)</h2>';
    h += res.length ? res.map(function (b) {
      return '<div class="hit">' +
        '<div class="where"><a href="#/t/' + b.t + '/' + b.no + '">' + esc(b.title) + ' &gt;&gt;' + b.no + '</a></div>' +
        '<div class="resheader">' + bmBtn(b.t, b.no) + '<span class="resname">' + esc(b.name) + '</span><span class="resposted">' + esc(b.posted) + '</span></div>' +
        '<div class="bm-memo-row">' + memoInput(b) + '</div>' +
        '<div class="resbody"><p>' + esc(b.text || '').replace(/\n/g, '<br>') + ((b.text || '').length >= 160 ? '…' : '') + '</p></div></div>';
    }).join('') : '<p class="muted">ブックマークしたレスはありません。</p>';
    app.innerHTML = h;
    $('#bm-clear').onclick = function () { if (confirm('ブックマークをすべて外します。よろしいですか?')) { lsSet(BM_KEY, []); renderBookmarks(); } };
    $('#bm-export').onclick = function () {
      var blob = new Blob([JSON.stringify(bmList(), null, 1)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'isou-bookmarks.json';
      document.body.appendChild(a); a.click(); a.remove();
    };
    $('#bm-import').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var inc = JSON.parse(rd.result), cur = bmList(), n = 0;
          if (!Array.isArray(inc)) throw new Error('形式が違います');
          inc.forEach(function (b) { if (b && b.t && typeof b.no === 'number' && bmIndex(b.t, b.no) < 0) { cur.push(b); n++; } });
          cur.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
          lsSet(BM_KEY, cur); renderBookmarks(); alert(n + ' 件を追加しました');
        } catch (err) { alert('読み込めませんでした: ' + err.message); }
      };
      rd.readAsText(f);
    };
  }

  // 欠番・重複・レス数の不一致を調べる(種類ごとに)
  function missInfo(cat) {
    var th = manifest.threads.filter(function (t) { return catOf(t) === cat && !t.sub && t.number !== null && t.number !== undefined; });
    var nums = {}, i, min = Infinity, max = -Infinity;
    th.forEach(function (t) { (nums[t.number] = nums[t.number] || []).push(t); if (t.number < min) min = t.number; if (t.number > max) max = t.number; });
    var missing = [], dups = [];
    if (th.length) for (i = min; i <= max; i++) if (!nums[i]) missing.push(i);
    Object.keys(nums).forEach(function (k) { if (nums[k].length > 1) dups.push({ number: parseInt(k, 10), threads: nums[k] }); });
    dups.sort(function (a, b) { return a.number - b.number; });
    var short = th.filter(function (t) { return t.expectedCount !== null && t.expectedCount !== undefined && t.expectedCount !== t.count; })
      .sort(function (a, b) { return a.number - b.number; });
    return { cat: cat, missing: missing, dups: dups, short: short, min: min, max: max, n: th.length };
  }
  function missAll() { return catList().map(missInfo).filter(function (m) { return m.n > 0; }); }
  function rangesOf(a) {
    var out = [], s0 = null, p0 = null;
    a.forEach(function (n) {
      if (s0 === null) { s0 = p0 = n; }
      else if (n === p0 + 1) { p0 = n; }
      else { out.push([s0, p0]); s0 = p0 = n; }
    });
    if (s0 !== null) out.push([s0, p0]);
    return out.map(function (r) { return r[0] === r[1] ? String(r[0]) : r[0] + '〜' + r[1]; });
  }
  function renderMiss() {
    document.title = 'ミススレ立て | 異能スレ アーカイブ';
    var h = extrasCrumbs('ミススレ立て') + '<h1 class="title">ミススレ立て</h1>' +
      '<p class="muted">保存済みのスレの中で、番号が抜けているものや重なっているものの一覧です。スレ立てのミスによるものが多いですが、まだ魚拓を取れていないスレも「欠番」に出ることがあります。(別名：中の人の見落としミス探し表)</p>';
    var all = missAll();
    all.forEach(function (m) {
      h += '<h2 class="sec-title">' + esc(catLabel(m.cat)) + '</h2>';
      h += '<h2 class="sub-title">欠番(' + m.missing.length + ' 件)</h2>';
      h += m.missing.length
        ? '<div class="panel-box">' + rangesOf(m.missing).map(function (r) { return '<span class="chip">' + r + '</span>'; }).join('') + '</div>'
        : '<p class="muted">欠番はありません。</p>';
      h += '<h2 class="sub-title">同じ番号のスレが複数あるもの(' + m.dups.length + ' 件)</h2>';
      h += m.dups.length ? m.dups.map(function (d) {
        return '<div class="panel-box"><b>' + d.number + '番</b>: ' + d.threads.map(function (t) {
          return '<a href="#/t/' + t.id + '">' + esc(t.title) + '(' + t.count + 'レス・' + esc((t.first || '').slice(0, 17)) + ')</a>';
        }).join(' / ') + '</div>';
      }).join('') : '<p class="muted">重複はありません。</p>';
    });
    var short = [];
    all.forEach(function (m) { short = short.concat(m.short); });
    h += '<h2 class="sec-title">参考</h2><h2 class="sub-title">レス数がページ表記と合わないスレ(' + short.length + ' 件)</h2>';
    h += short.length ? '<div class="panel-box">' + short.map(function (t) {
      return '<a href="#/t/' + t.id + '">' + (catOf(t) === MAIN_CAT ? '' : esc(catLabel(catOf(t))) + ' ') + t.number + '</a>(表記' + t.expectedCount + ' / 保存' + t.count + ')';
    }).join(' ・ ') + '<div class="muted small">あにまんの仕様で、同時に投稿されたレスが消えることがあります。</div></div>'
      : '<p class="muted">不一致はありません。</p>';
    app.innerHTML = h;
  }

  /* ---------- >>N のポップアップ ---------- */
  var popup = null, popTimer = null;
  function hidePopup() {
    if (popTimer) { clearTimeout(popTimer); popTimer = null; }
    if (popup) { popup.remove(); popup = null; }
  }
  document.addEventListener('mouseover', function (e) {
    var a = e.target.closest && e.target.closest('a.reslink');
    if (!a) return;
    var tid = a.getAttribute('data-t'), no = parseInt(a.getAttribute('data-res'), 10);
    if (popTimer) clearTimeout(popTimer);
    popTimer = setTimeout(function () {
      getThread(tid).then(function (data) {
        var p = data.posts[no - 1];
        if (!p || p.no !== no) p = data.posts.find(function (x) { return x.no === no; });
        if (!p) return;
        hidePopup();
        popup = document.createElement('div');
        popup.className = 'popup';
        popup.innerHTML = headerHTML(p) + bodyHTML(p, tid, null);
        document.body.appendChild(popup);
        var r = a.getBoundingClientRect();
        var w = popup.offsetWidth, hgt = popup.offsetHeight;
        var left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
        var top = r.bottom + 4;
        if (top + hgt > window.innerHeight - 8) top = Math.max(8, r.top - hgt - 4);
        popup.style.left = left + 'px';
        popup.style.top = top + 'px';
        popup.addEventListener('mouseleave', hidePopup);
      }).catch(function () {});
    }, 150);
  });
  document.addEventListener('mouseout', function (e) {
    var a = e.target.closest && e.target.closest('a.reslink');
    if (!a) return;
    if (popTimer) { clearTimeout(popTimer); popTimer = null; }
    var to = e.relatedTarget;
    setTimeout(function () { if (popup && !popup.matches(':hover')) hidePopup(); }, 250);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hidePopup(); });
  document.addEventListener('error', function (e) {
    var im = e.target;
    if (im && im.tagName === 'IMG' && im.closest && im.closest('.thumbs')) {
      var a = im.closest('a.thumb');
      if (a) { a.innerHTML = '<span class="broken">画像を表示できません(リンクを開く)</span>'; }
    }
  }, true);

  /* ---------- 検索 ---------- */
  var SEARCH_SORTS = [['new', '投稿が新しい順'], ['old', '投稿が古い順'], ['likes', 'いいねが多い順'], ['thread', 'スレ番号が新しい順'], ['threadold', 'スレ番号が古い順']];

  function parseQuery(q) {
    var inc = [], exc = [], re = /"([^"]+)"|(\S+)/g, m;
    while ((m = re.exec(q))) {
      var tok = m[1] !== undefined ? m[1] : m[2];
      if (m[1] === undefined && tok.length > 1 && tok[0] === '-') exc.push(norm(tok.slice(1)));
      else inc.push(norm(tok));
    }
    return { inc: inc.filter(Boolean), exc: exc.filter(Boolean) };
  }

  var FIELD_LABELS = [['text', '本文'], ['name', '名前(コテハン)'], ['both', '本文+名前']];

  // URLから条件の一覧を読み取る(c=対象|除外|ワード を何個でも / 古い形式の q= も読める)
  function rowsFromParams(params) {
    var rows = [];
    params.getAll('c').forEach(function (v) {
      var m = /^(text|name|both)\|([01])\|([\s\S]*)$/.exec(v);
      if (m) rows.push({ f: m[1], ex: m[2] === '1', q: m[3] });
    });
    if (!rows.length && (params.get('q') || '')) {
      var txt = params.get('text') !== '0', nm = params.get('name') === '1';
      rows.push({ f: txt && nm ? 'both' : (nm ? 'name' : 'text'), ex: false, q: params.get('q') });
    }
    if (!rows.length) rows.push({ f: 'text', ex: false, q: '' });
    return rows;
  }
  function condRowHTML(r, i) {
    return '<div class="cond-row">' +
      '<span class="cond-no">' + (i === 0 ? '条件' : 'かつ') + '</span>' +
      '<select class="c-f">' + FIELD_LABELS.map(function (x) {
        return '<option value="' + x[0] + '"' + (r.f === x[0] ? ' selected' : '') + '>' + x[1] + '</option>';
      }).join('') + '</select>' +
      '<input type="text" class="c-q" placeholder="検索ワード(スペースでAND / -語で除外 / &quot;…&quot;で完全一致)" value="' + esc(r.q) + '">' +
      '<label class="c-ex"><input type="checkbox" class="c-x"' + (r.ex ? ' checked' : '') + '> 含まない</label>' +
      '<button type="button" class="btn sub c-del" title="この条件を消す">✕</button></div>';
  }

  function renderSearch(params) {
    var rows = rowsFromParams(params);
    var o = {
      rows: rows,
      from: params.get('from') || '',
      to: params.get('to') || '',
      sort: params.get('sort') || 'new',
      cat: params.get('cat') || 'all'
    };
    var first = rows.filter(function (r) { return r.q.trim(); })[0];
    document.title = (first ? '「' + first.q + '」の検索結果' : 'レス検索') + ' | 異能スレ アーカイブ';
    var tq = $('#q-top'); if (tq) tq.value = first ? first.q : '';
    app.innerHTML = '<h1 class="title">レス検索</h1>' +
      '<form id="sform" class="panel-box">' +
      '<div id="conds"></div>' +
      '<div class="controls"><button type="button" class="btn sub" id="add-cond">＋ 条件を追加</button>' +
      '<button class="btn" type="submit">検索</button></div>' +
      '<div class="muted small">条件を満たすレスを探します。例: 名前で「〇〇」、本文で「△△」 → 「〇〇さんが△△と書いたレス」</div>' +
      '<div class="controls">' +
      '<label>対象 <select id="s-cat">' + catOptions(o.cat, 'すべてのスレ') + '</select></label>' +
      '<label>スレ番号 <input type="number" id="s-from" min="1" placeholder="最小" value="' + esc(o.from) + '"> 〜 <input type="number" id="s-to" min="1" placeholder="最大" value="' + esc(o.to) + '"></label>' +
      '<label>並び替え <select id="s-sort">' + SEARCH_SORTS.map(function (s) {
        return '<option value="' + s[0] + '"' + (o.sort === s[0] ? ' selected' : '') + '>' + s[1] + '</option>';
      }).join('') + '</select></label></div></form>' +
      '<div id="s-status" class="muted"></div><div class="progress"><div id="s-bar"></div></div><div id="s-results"></div>';

    var conds = $('#conds');
    function redrawConds(list) {
      conds.innerHTML = list.map(condRowHTML).join('');
      Array.prototype.forEach.call(conds.querySelectorAll('.c-del'), function (btn, i) {
        btn.style.visibility = list.length > 1 ? 'visible' : 'hidden';
        btn.onclick = function () { var cur = readConds(); cur.splice(i, 1); redrawConds(cur.length ? cur : [{ f: 'text', ex: false, q: '' }]); };
      });
    }
    function readConds() {
      return Array.prototype.map.call(conds.querySelectorAll('.cond-row'), function (row) {
        return { f: row.querySelector('.c-f').value, ex: row.querySelector('.c-x').checked, q: row.querySelector('.c-q').value };
      });
    }
    redrawConds(rows);
    $('#add-cond').onclick = function () {
      var cur = readConds(); cur.push({ f: 'text', ex: false, q: '' }); redrawConds(cur);
      var qs = conds.querySelectorAll('.c-q'); qs[qs.length - 1].focus();
    };
    $('#sform').onsubmit = function (e) {
      e.preventDefault();
      var p = new URLSearchParams();
      readConds().forEach(function (r) { if (r.q.trim()) p.append('c', r.f + '|' + (r.ex ? 1 : 0) + '|' + r.q); });
      if ($('#s-cat').value !== 'all') p.set('cat', $('#s-cat').value);
      if ($('#s-from').value) p.set('from', $('#s-from').value);
      if ($('#s-to').value) p.set('to', $('#s-to').value);
      p.set('sort', $('#s-sort').value);
      navigate('/s?' + p.toString());
    };
    $('#s-sort').onchange = function () { $('#sform').requestSubmit ? $('#sform').requestSubmit() : $('#sform').onsubmit(new Event('submit')); };

    // 検索用に整える(ワードの空の条件は無視)
    var compiled = [];
    rows.forEach(function (r) {
      var pq = parseQuery(r.q);
      if (pq.inc.length || pq.exc.length) compiled.push({ f: r.f, ex: r.ex, inc: pq.inc, exc: pq.exc });
    });
    if (!compiled.length) {
      $('#s-status').textContent = '検索ワードを入れてください。保存済みの全スレから探します。条件は「＋ 条件を追加」で増やせます。';
      $('#s-bar').parentNode.style.display = 'none';
      return;
    }
    runSearch(o, compiled);
  }

  function runSearch(o, conds) {
    var token = ++searchToken;
    var from = parseInt(o.from, 10) || 0, to = parseInt(o.to, 10) || Infinity;
    var scope = manifest.threads.filter(function (t) {
      if (o.cat && o.cat !== 'all' && catOf(t) !== o.cat) return false;
      var n = t.number || 0;
      return n >= from && n <= to;
    });
    var results = [], done = 0, limit = 100, dirty = true, finished = false;
    var status = $('#s-status'), bar = $('#s-bar'), box = $('#s-results');
    // 色を付ける語(本文の条件 / 名前の条件)
    var textTerms = [], nameTerms = [];
    conds.forEach(function (c) {
      if (c.ex) return;
      if (c.f !== 'name') textTerms = textTerms.concat(c.inc);
      if (c.f !== 'text') nameTerms = nameTerms.concat(c.inc);
    });

    function sortResults() {
      var k = o.sort;
      results.sort(function (a, b) {
        if (k === 'new') return b.ts - a.ts || b.t.number - a.t.number || b.p.no - a.p.no;
        if (k === 'old') return a.ts - b.ts || a.t.number - b.t.number || a.p.no - b.p.no;
        if (k === 'likes') return (b.p.likes || 0) - (a.p.likes || 0) || b.ts - a.ts;
        // 「スレ番号」順 = そのスレの開始時刻順
        if (k === 'threadold') return (a.t.firstTs || 0) - (b.t.firstTs || 0) || a.p.no - b.p.no;
        return (b.t.firstTs || 0) - (a.t.firstTs || 0) || a.p.no - b.p.no;
      });
    }
    function draw() {
      if (token !== searchToken) return;
      dirty = false;
      sortResults();
      status.textContent = fmtNum(results.length) + ' 件ヒット' + (finished ? '' : '(検索中… ' + done + ' / ' + scope.length + ' スレ)') +
        (finished ? ' / ' + scope.length + ' スレを検索' : '');
      bar.style.width = (scope.length ? done / scope.length * 100 : 100) + '%';
      if (finished) bar.parentNode.style.display = 'none';
      var shown = results.slice(0, limit);
      box.innerHTML = shown.map(function (r) {
        return '<div class="hit">' +
          '<div class="where"><a href="#/t/' + r.t.id + '/' + r.p.no + '">' + esc(r.t.title) + ' &gt;&gt;' + r.p.no + '</a></div>' +
          '<div class="resheader">' + bmBtn(r.t.id, r.p.no) + '<span class="resname">' + highlight(r.p.name, nameTerms) + '</span>' +
          '<span class="resposted">' + esc(r.p.posted) + '</span>' +
          '<span class="heart' + (r.p.likes ? '' : ' zero') + '">♡ ' + (r.p.likes || 0) + '</span></div>' +
          bodyHTML(r.p, r.t.id, textTerms) + '</div>';
      }).join('') + (results.length > limit ? '<div class="center"><button class="btn sub" id="more">もっと見る(残り ' + fmtNum(results.length - limit) + ' 件)</button></div>' : '') +
        (finished && !results.length ? '<p class="muted">見つかりませんでした。</p>' : '');
      var more = $('#more'); if (more) more.onclick = function () { limit += 100; draw(); };
    }
    var tick = setInterval(function () {
      if (token !== searchToken) { clearInterval(tick); return; }
      if (dirty) draw();
    }, 250);

    function scan(t, data) {
      var nm = getNorm(t.id, data);
      for (var i = 0; i < data.posts.length; i++) {
        var p = data.posts[i];
        if (p.deleted) continue;
        var ok = true;
        for (var c = 0; c < conds.length && ok; c++) {
          var cd = conds[c];
          var hay = cd.f === 'text' ? nm.t[i] : (cd.f === 'name' ? nm.n[i] : nm.t[i] + '\n' + nm.n[i]);
          var hit = true;
          for (var a2 = 0; a2 < cd.inc.length && hit; a2++) if (hay.indexOf(cd.inc[a2]) < 0) hit = false;
          for (var b2 = 0; b2 < cd.exc.length && hit; b2++) if (hay.indexOf(cd.exc[b2]) >= 0) hit = false;
          if (cd.ex ? hit : !hit) ok = false;
        }
        if (ok) results.push({ t: t, p: p, ts: parseTs(p.posted) });
      }
    }

    var idx = 0, active = 0, CONC = 6;
    function pump() {
      if (token !== searchToken) return;
      while (active < CONC && idx < scope.length) {
        (function (t) {
          active++;
          getThread(t.id).then(function (data) {
            if (token !== searchToken) return;
            scan(t, data);
          }).catch(function () {}).then(function () {
            active--; done++; dirty = true;
            if (done >= scope.length) { finished = true; clearInterval(tick); draw(); }
            else pump();
          });
        })(scope[idx++]);
      }
    }
    if (!scope.length) { finished = true; clearInterval(tick); draw(); } else pump();
    draw();
  }

  /* ---------- 画面上部の検索ボックス ---------- */
  $('#top-search').addEventListener('submit', function (e) {
    e.preventDefault();
    var q = $('#q-top').value.trim();
    navigate('/s' + (q ? '?q=' + encodeURIComponent(q) : ''));
  });

  /* ---------- 起動 ---------- */
  // 管理用ページで追加されたスレの一覧を取る(失敗しても、ふだんの魚拓だけで表示する)
  function loadExtraIndex() {
    if (!FB_URL) return Promise.resolve([]);
    return fbFetch('threadIndex', 8000).then(function (o) {
      return o ? Object.keys(o).map(function (k) { var e = o[k]; e.fb = true; return e; }) : [];
    }).catch(function (e) { if (window.console) console.warn('Firebaseの追加分は読み込めませんでした:', e); return []; });
  }
  function sortThreads(list) {
    list.sort(function (a, b) {
      return ((catOf(a) === MAIN_CAT ? 0 : 1) - (catOf(b) === MAIN_CAT ? 0 : 1)) || catOf(a).localeCompare(catOf(b)) || ((b.number || 0) - (a.number || 0));
    });
  }
  Promise.all([
    fetch('data/manifest.json').then(function (r) {
      if (!r.ok) throw new Error('data/manifest.json が見つかりません');
      return r.json();
    }),
    loadExtraIndex()
  ]).then(function (res) {
    var m = res[0], extra = res[1];
    if (extra.length) {
      var ids = {};
      extra.forEach(function (e) { ids[e.id] = e; });
      m.threads = m.threads.filter(function (t) { return !ids[t.id]; }).concat(extra);   // 同じスレがあれば、Firebase側を優先
      sortThreads(m.threads);
      m.total = m.threads.length;
    }
    manifest = m;
    m.threads.forEach(function (t) { byId.set(t.id, t); if (t.number !== null && t.number !== undefined && !t.sub) byNumber.set(numKey(t), t); });
    currentRoute = location.hash.slice(1);
    show(currentRoute);
  }).catch(function (e) {
    app.innerHTML = '<p class="warn">読み込みに失敗しました: ' + esc(e.message) + '</p>';
  });
})();
