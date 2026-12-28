/* TAROT BREAKER 公式サイト（/tarot-breaker/next/）
 * 試作C案（Claude Design）からの移植。演出の秒数・構図は CSS 側（next.css）にそのまま残している。
 * このファイルは状態の切り替え・音・カード抽選だけを受け持つ。
 */
(function () {
  'use strict';

  const M = [
        ['愚者', './img/pamera-fool.webp', '風初のアレノン'],
        ['魔術師', './img/pamera-magician-full.webp', '起鍵のベルキス'],
        ['女教皇', './img/pamera-high-priestess.webp', '静秘のヴィメル'],
        ['女帝', './img/pamera-empress.webp', '花環のダリエル'],
        ['皇帝', './img/pamera-emperor.webp', '王座のヘザロン']
      ];
  const N = 'https://ncode.syosetu.com/n8578lq/';
  const SC = [
        { card: 'JUSTICE', cardJa: '正義', quote: '「言いたいのに、言えない。黙れば、誰も傷つかない。でも、黙るほど、私が消えていく。」', source: '第1話『揺れる秤、眠れる刃』', ep: '第1話', href: N + '1/' },
        { card: 'THE HIGH PRIESTESS', cardJa: '女教皇', quote: '「私が言い終わるまで、待って」', source: '第46話『呼ばれなかった祈り』', ep: '第46話', href: N + '46/' },
        { card: 'TWO OF CUPS', cardJa: 'カップの2', quote: '《もう一回、おはようって言って？》\n「さっき言っただろ？」\n《ボク、録音したいの！》', source: '第48話『もう一回、おはよう』', ep: '第48話', href: N + '48/' },
        { card: 'THREE OF CUPS', cardJa: 'カップの3', quote: '星の形をした人参の上に、雫が落ちた。', source: '第49話『湯気の向こうのあなた』', ep: '第49話', href: N + '49/' }
      ];

  var Sound = {
    _bells: function (events) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ac = this._ac || (this._ac = new AC()); if (ac.state === 'suspended') ac.resume();
      if (this._out) { try { this._out.disconnect(); } catch (e) {} } const out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); this._out = out;
      const dl = ac.createDelay(); dl.delayTime.value = 0.28; const fb = ac.createGain(); fb.gain.value = 0.35;
      dl.connect(fb); fb.connect(dl); dl.connect(out);
      events.forEach(([t, f, len, vol]) => {
        [[1, 1], [2.76, 0.25], [5.4, 0.08]].forEach(([m, a]) => {
          const o = ac.createOscillator(); const g = ac.createGain();
          o.type = 'sine'; o.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, ac.currentTime + t);
          g.gain.exponentialRampToValueAtTime(vol * a, ac.currentTime + t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + len);
          o.connect(g); g.connect(out); g.connect(dl); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + len + 0.1);
        });
      });
    } catch (e) {}
  },
    unlock: function () {
      try {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        var ac = this._ac || (this._ac = new AC()); if (ac.state === 'suspended') ac.resume();
      } catch (e) {}
    },
    _stopSound: function () { if (this._out) { try { this._out.disconnect(); } catch (e) {} this._out = null; } },
    playNight: function () {
    const D = 8.8, e = [];
    [[3.9, 392], [4.5, 440], [5.1, 523]].forEach(([t, f]) => e.push([D + t, f, 1.8, 0.2]));
    [[6.65, 784], [6.95, 988], [7.25, 1175]].forEach(([t, f]) => e.push([D + t, f, 1.4, 0.18]));
    [587, 880, 1175, 1760].forEach((f, i) => e.push([D + 7.95 + i * 0.04, f, 2.4, 0.1]));
    this._bells(e);
  },
    playChant: function () {
    const e = [];
    [[0.5, 659], [1.65, 784], [2.95, 988], [3.35, 1109], [3.75, 1175], [4.7, 1319], [5.1, 1568]].forEach(([t, f]) => e.push([t, f, 2.0, 0.2]));
    [523, 659, 784, 1047, 2093].forEach((f, i) => e.push([5.7 + i * 0.03, f, 4.2, 0.12]));
    this._bells(e);
  }
  };

  var st = { glitch: false, chanted: false, chantSkip: false, scene: -1, lastScene: -1,
             revealed: false, idx: 0, last: -1, menuOpen: false, charIdx: 0 };

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  function show(name, on) {
    $$('[data-if="' + name + '"]').forEach(function (el) { el.hidden = !on; });
  }

  function render() {
    var night = $('#tb-stage-night');
    if (night) {
      night.classList.toggle('tb-night1', st.glitch);
      night.classList.toggle('tb-chant2', st.chanted);
      night.classList.toggle('tb-skip', st.chantSkip);
    }
    var phone = $('#tb-phone');
    if (phone) phone.classList.toggle('tb-glitch', st.glitch);
    var after = $('#tb-after');
    if (after) after.classList.toggle('tb-after-now', st.chantSkip);

    show('notGlitch', !st.glitch);
    show('waitChant', st.glitch && !st.chanted);
    show('showSkip', st.glitch && !st.chantSkip);
    show('chanted', st.chanted);
    show('noScene', st.scene < 0);
    show('hasScene', st.scene >= 0);
    show('menuOpen', st.menuOpen);

    var mb = $('[data-menubtn]');
    if (mb) {
      mb.setAttribute('aria-expanded', st.menuOpen ? 'true' : 'false');
      mb.setAttribute('aria-label', st.menuOpen ? 'メニューを閉じる' : 'メニューを開く');
    }

    if (st.scene >= 0) {
      var sc = SC[st.scene];
      $$('[data-scene]').forEach(function (el) { el.textContent = sc[el.getAttribute('data-scene')]; });
      var a = $('[data-scene-href]');
      if (a) a.setAttribute('href', sc.href);
    }

    var front = $('#tb-pamera-front');
    if (front) {
      if (st.revealed && front.getAttribute('src') !== M[st.idx][1]) front.src = M[st.idx][1];
      front.alt = st.revealed ? M[st.idx][2] + '（' + M[st.idx][0] + '）' : '';
      front.style.opacity = st.revealed ? '1' : '0';
    }
    var nm = $('#tb-pamera-name'), arc = $('#tb-pamera-arc');
    if (nm) nm.textContent = st.revealed ? M[st.idx][2] : '';
    if (arc) arc.textContent = st.revealed ? '（' + M[st.idx][0] + '）' : '';

    $$('[data-dot]').forEach(function (el) {
      el.style.background = (+el.getAttribute('data-dot') === st.charIdx) ? '#FFFFFF' : 'rgba(255,255,255,0.25)';
    });
  }

  function pick(n, avoid) {
    var pool = [];
    for (var i = 0; i < n; i++) if (i !== avoid) pool.push(i);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // 最初の画面より下の画像は、画面に入ったときに読み込む（ブラウザの先読みに任せない）
  function loadImg(im) {
    var src = im.getAttribute('data-src');
    if (!src) return;
    im.src = src; im.removeAttribute('data-src');
  }
  function whenLoaded(im) {
    if (!im.getAttribute('data-src') && im.complete && im.naturalWidth) return Promise.resolve();
    return new Promise(function (res) { im.addEventListener('load', res, { once: true }); im.addEventListener('error', res, { once: true }); });
  }
  function timeout(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }

  var lazyIO = ('IntersectionObserver' in window) ? new IntersectionObserver(function (ents) {
    ents.forEach(function (en) { if (en.isIntersecting) { loadImg(en.target); lazyIO.unobserve(en.target); } });
  }) : null;
  // 物語の舞台の画像（配信部屋を除く）は下の順番読み込みで扱う
  $$('img[data-src]').forEach(function (im) {
    if (im.closest('#tb-stage-night') && !im.classList.contains('tb-s-img')) return;
    if (lazyIO) lazyIO.observe(im); else loadImg(im);
  });

  // 物語の始まりの画像は、演出で使う順に読み込む
  //  第1群：配信部屋と、配信開始から約6秒で使う絵（揃ってから演出を始める）
  //  第2群：約9秒以降に使う絵と、詠唱後のシオリエル（1枚ずつ順に読み込む）
  var G1 = ['stream-room', 'stream-live', 'shion.webp', 'card-justice', 'shiopon-ready'];
  var G2 = ['shion-card', 'card-two-swords', 'card-star', 'shioriel-full'];
  function stageImgsOf(key) {
    return $$('#tb-stage-night img').filter(function (im) {
      return (im.getAttribute('data-src') || im.getAttribute('src') || '').indexOf(key) !== -1;
    });
  }
  var g1Promise = null, g2Promise = null;
  function loadG1() {
    if (g1Promise) return g1Promise;
    var ims = [];
    G1.forEach(function (k) { ims = ims.concat(stageImgsOf(k)); });
    ims.forEach(loadImg);
    g1Promise = Promise.all(ims.map(whenLoaded));
    return g1Promise;
  }
  function loadG2() {
    if (g2Promise) return g2Promise;
    g2Promise = loadG1().then(function () {
      return G2.reduce(function (p, k) {
        return p.then(function () {
          var ims = stageImgsOf(k);
          ims.forEach(loadImg);
          return Promise.all(ims.map(whenLoaded));
        });
      }, Promise.resolve());
    });
    return g2Promise;
  }
  function loadStage() { loadG1(); loadG2(); }
  var stageEl = $('#tb-stage-night');
  if (stageEl && 'IntersectionObserver' in window) {
    var stageIO = new IntersectionObserver(function (ents) {
      if (ents.some(function (en) { return en.isIntersecting; })) { loadStage(); stageIO.disconnect(); }
    }, { threshold: 0.3 });
    stageIO.observe(stageEl);
  }

  // ボタンを押したら：音はタップの中で準備し（iPhoneの制約）、必要な絵がそろってから進める
  // 待っている間に別の操作（スキップ・もう一度など）が入ったら、前の待機は取り消してボタンの表示も戻す
  var startToken = 0, busy = null;
  function clearBusy() {
    if (!busy) return;
    clearTimeout(busy.timer);
    if (busy.labeled && busy.btn) { busy.btn.innerHTML = busy.html; }
    if (busy.btn) busy.btn.removeAttribute('aria-busy');
    busy = null;
  }
  function cancelWait() { startToken++; clearBusy(); }
  function whenReady(btn, wait, maxMs, go) {
    if (busy && busy.btn === btn) return;
    cancelWait();
    Sound.unlock();
    var token = startToken;
    var b = { btn: btn, html: btn ? btn.innerHTML : '', labeled: false, timer: null };
    busy = b;
    if (btn) {
      btn.setAttribute('aria-busy', 'true');
      b.timer = setTimeout(function () {
        if (busy === b) { b.labeled = true; btn.textContent = '読み込み中…'; }
      }, 150);
    }
    Promise.race([wait, timeout(maxMs)]).then(function () {
      if (token !== startToken) return;
      clearBusy();
      go();
      render();
    });
  }

  // Pamera：絵が読み込めてから、絵と名前を同時に出す
  var cardToken = 0;
  function revealCard(btn, i) {
    var token = ++cardToken;
    if (btn) btn.setAttribute('aria-busy', 'true');
    var im = new Image();
    var ready = new Promise(function (res) { im.onload = res; im.onerror = res; });
    im.src = M[i][1];
    Promise.race([ready, timeout(8000)]).then(function () {
      if (token !== cardToken) return;
      if (btn) btn.removeAttribute('aria-busy');
      st.revealed = true; st.idx = i; st.last = i;
      render();
    });
  }

  var actions = {
    onOpenSkip: function () { var t = $('#top'); if (t) t.classList.add('tb-open-skip'); },
    toggleMenu: function () { st.menuOpen = !st.menuOpen; },
    closeMenu: function () { st.menuOpen = false; },
    onGlitch: function (el) {
      loadStage();
      whenReady(el, loadG1(), 15000, function () {
        st.glitch = true; st.chanted = false; st.chantSkip = false; Sound.playNight();
      });
    },
    onChant: function (el) {
      var riel = stageImgsOf('shioriel-full');
      riel.forEach(loadImg);
      whenReady(el, Promise.all(riel.map(whenLoaded)), 10000, function () {
        st.chanted = true; Sound.playChant();
      });
    },
    onSkip: function (el) {
      Sound._stopSound();
      stageImgsOf('').forEach(loadImg);
      var riel = stageImgsOf('shioriel-full');
      whenReady(el, Promise.all(riel.map(whenLoaded)), 10000, function () {
        Sound._stopSound(); st.chanted = true; st.chantSkip = true;
      });
    },
    resetNight: function () { cancelWait(); Sound._stopSound(); st.glitch = false; st.chanted = false; st.chantSkip = false; },
    drawScene: function () { var i = pick(SC.length, st.lastScene); st.scene = i; st.lastScene = i; },
    onCard: function (el) {
      if (st.revealed) { cardToken++; st.revealed = false; return; }
      if (el && el.getAttribute('aria-busy') === 'true') return;
      revealCard(el, pick(M.length, st.last));
    }
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var fn = actions[el.getAttribute('data-act')];
    if (!fn) return;
    fn(el);
    render();
  });

  var row = $('[data-charrow]');
  if (row) {
    row.addEventListener('scroll', function () {
      var i = Math.max(0, Math.min(3, Math.round(row.scrollLeft / 314)));
      if (i !== st.charIdx) { st.charIdx = i; render(); }
    }, { passive: true });
  }

  // 2回目以降の訪問、または「動きを減らす」設定ではオープニングを出さない
  try {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || window.localStorage.getItem('tb_opening_seen') === '1') actions.onOpenSkip();
    window.localStorage.setItem('tb_opening_seen', '1');
  } catch (err) {}

  // 試作は幅390pxで組んであるため、画面幅に合わせて全体を等倍で拡大縮小する（第2段階の暫定対応）
  function fit() {
    var w = Math.min(document.documentElement.clientWidth || window.innerWidth, 480);
    document.documentElement.style.setProperty('--tbz', (w / 390).toFixed(4));
  }
  fit();
  window.addEventListener('resize', fit);

  render();
})();
