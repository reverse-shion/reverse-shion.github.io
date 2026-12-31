/* TAROT BREAKER 公式サイト（/tarot-breaker/）
 * 試作C案（Claude Design）からの移植。演出の秒数・構図は CSS 側（next.css）にそのまま残している。
 * このファイルは状態の切り替え・音・カード抽選だけを受け持つ。
 */
(function () {
  'use strict';

  // Pamera：カード番号順。正式名称は Notion「07｜Pamera」の22柱の表に合わせる
  const M = [
        ['愚者', './img/pamera-fool.webp', '風初のアレノン'],
        ['魔術師', './img/pamera-magician-full.webp', '起鍵のベルキス'],
        ['女教皇', './img/pamera-high-priestess.webp', '静秘のヴィメル'],
        ['女帝', './img/pamera-empress.webp', '花環のダリエル'],
        ['皇帝', './img/pamera-emperor.webp', '王座のヘザロン'],
        ['教皇', './img/pamera-hierophant.webp', '継導のヴァレン'],
        ['恋人', './img/pamera-lovers.webp', '双響のザイン'],
        ['戦車', './img/pamera-chariot.webp', '装星のケセロン'],
        ['力', './img/pamera-strength.webp', '獅心のテオリス'],
        ['隠者', './img/pamera-hermit.webp', '夜灯のヨディル'],
        ['運命の輪', './img/pamera-wheel-of-fortune.webp', '巡環のカフィエル'],
        ['正義', './img/pamera-justice.webp', '衡律のラメドル'],
        ['吊るされた男', './img/pamera-hanged-man.webp', '逆観のメーヴェン'],
        ['死神', './img/pamera-death.webp', '終新のヌヴェリス'],
        ['節制', './img/pamera-temperance.webp', '調流のサメリュン'],
        ['悪魔', './img/pamera-devil.webp', '縛欲のアイノク'],
        ['塔', './img/pamera-tower.webp', '断雷のペルガス'],
        ['星', './img/pamera-star.webp', '星祈のツァリエル'],
        ['月', './img/pamera-moon.webp', '幻汐のコフェル'],
        ['太陽', './img/pamera-sun.webp', '輝命のレシオン'],
        ['審判', './img/pamera-judgement.webp', '呼醒のシェルム']
        // 21 世界（全環のタヴィオル）は絵がそろってから追加する
      ];
  const N = 'https://ncode.syosetu.com/n8578lq/';
  const SC = [
        { card: 'JUSTICE', cardJa: '正義', quote: '「言いたいのに、言えない。黙れば、誰も傷つかない。でも、黙るほど、私が消えていく。」', source: '第1話『揺れる秤、眠れる刃』', ep: '第1話', href: N + '1/' },
        { card: 'THE HIGH PRIESTESS', cardJa: '女教皇', quote: '「私が言い終わるまで、待って」', source: '第46話『呼ばれなかった祈り』', ep: '第46話', href: N + '46/' },
        { card: 'TWO OF CUPS', cardJa: 'カップの2', quote: '《もう一回、おはようって言って？》\n「さっき言っただろ？」\n《ボク、録音したいの！》', source: '第48話『もう一回、おはよう』', ep: '第48話', href: N + '48/' },
        { card: 'THREE OF CUPS', cardJa: 'カップの3', quote: '星の形をした人参の上に、雫が落ちた。', source: '第49話『湯気の向こうのあなた』', ep: '第49話', href: N + '49/' }
      ];

  // 音は「詠唱を始める」を押したときの、シオリエルの曲のイントロだけ（作者提供『星がその名を呼ぶとき ― SHIORIEL ―』の冒頭12.45秒。歌い出し（約12.6秒）の手前で消える）
  // ほかの場面では音を出さない。iPhoneの制約のため、タップの中で音の準備（unlock）をしてから、読み込めた時点で鳴らす
  var SONG_URL = './audio/shioriel-intro.mp3';
  var Sound = {
    _ac: null, _buf: null, _bufP: null, _src: null, _out: null,
    ctx: function () {
      if (this._ac) return this._ac;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { this._ac = new AC(); } catch (e) { this._ac = null; }
      return this._ac;
    },
    unlock: function () {
      // iPhoneのマナーモードでも曲が聞こえるようにする（対応している端末のみ）
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      var ac = this.ctx();
      // 再開を待っているあいだは、重ねて呼ばない
      if (ac && (ac.state === 'suspended' || ac.state === 'interrupted') && !this._resuming) {
        var self = this; this._resuming = true;
        try {
          this._resumeP = ac.resume().catch(function () {}).then(function () { self._resuming = false; });
        } catch (e) { this._resuming = false; }
      }
    },
    // 音を出せる状態（running）になるまで待つ。再開できない端末では、待ちの上限で音なしのまま進む
    isRunning: function () { var ac = this._ac; return !ac || ac.state === 'running'; },
    whenRunning: function () {
      var ac = this.ctx();
      if (!ac) return Promise.resolve();
      if (ac.state === 'running') return Promise.resolve();
      return new Promise(function (res) {
        var done = function () { if (ac.state === 'running') { ac.removeEventListener('statechange', done); res(); } };
        ac.addEventListener('statechange', done);
        if (this && this._resumeP && this._resumeP.then) this._resumeP.then(done, function () {});
      }.bind(this));
    },
    // iPhoneでは Web Audio の音がマナーモードで消える。タップの中で無音の音声（audio要素）を流しておくと
    // 音楽の再生として扱われ、マナーモードでも曲が聞こえる。他の場面では流さない（聴いている音楽を止めないため）
    // iPhoneのSafari（Claudeアプリ内のブラウザを含む）だけで使う。iPhone版Chromeなどでは、これを流すと曲が鳴らなくなるため使わない
    keepOk: function () {
      var ua = navigator.userAgent || '';
      var ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      return ios && /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|YaBrowser|DuckDuckGo|Line\/|FBAN|FBAV|Instagram|Twitter/.test(ua);
    },
    keepAlive: function () {
      if (!this.keepOk()) return;
      try {
        if (!this._keep) {
          var a = new Audio('./audio/silence.mp3');
          a.loop = true; a.setAttribute('playsinline', ''); a.preload = 'auto';
          this._keep = a;
        }
        var p = this._keep.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    },
    keepStop: function () {
      try { if (this._keep) this._keep.pause(); } catch (e) {}
    },
    loadSong: function () {
      var self = this;
      if (this._bufP) return this._bufP;
      this._bufP = fetch(SONG_URL).then(function (r) { if (!r.ok) throw new Error('song'); return r.arrayBuffer(); })
        .then(function (ab) {
          var ac = self.ctx();
          if (!ac) return null;
          return new Promise(function (res, rej) { ac.decodeAudioData(ab, res, rej); });
        })
        .then(function (buf) { self._buf = buf; return buf; })
        .catch(function () { self._bufP = null; return null; });
      return this._bufP;
    },
    // 戻り値：今から何秒後に音が聞こえ始めるか（画面の動きをこの秒数だけ遅らせて合わせる）
    LEAD: 0.12,
    playSong: function () {
      this._kill();
      var ac = this.ctx();
      if (!ac || !this._buf || ac.state !== 'running') { this.keepStop(); return 0; }
      try {
        var out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
        var src = ac.createBufferSource(); src.buffer = this._buf; src.connect(out);
        var at = ac.currentTime + this.LEAD;
        src.start(at);
        var selfS = this;
        src.onended = function () { if (selfS._src === src) selfS.keepStop(); };
        this._src = src; this._out = out; this._startAt = at;
        var lat = ac.outputLatency || ac.baseLatency || 0;
        return { delay: this.LEAD + (lat > 0 && lat < 0.5 ? lat : 0), at: at, ac: ac };
      } catch (e) { return 0; }
    },
    // 止めるときは0.3秒で小さくしてから止める（ぶつ切りにしない）。フェード中の音は _fading に残し、次の再生の前に必ず止める
    _fading: [],
    _stopSound: function () {
      var ac = this._ac, src = this._src, out = this._out;
      this._src = null; this._out = null;
      this.keepStop();
      if (!src || !out || !ac) return;
      // まだ鳴り始めていなければ、開始の予約ごと取り消す（閉じたあとに鳴らさない）
      if (ac.currentTime < (this._startAt || 0)) {
        try { src.stop(0); } catch (e) {} try { out.disconnect(); } catch (e) {}
        return;
      }
      try {
        out.gain.setValueAtTime(out.gain.value, ac.currentTime);
        out.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.3);
        src.stop(ac.currentTime + 0.32);
        var self = this, pair = [src, out];
        this._fading.push(pair);
        src.onended = function () { self._fading = self._fading.filter(function (x) { return x !== pair; }); try { out.disconnect(); } catch (e) {} };
      } catch (e) { try { out.disconnect(); } catch (e2) {} }
    },
    // 鳴っている音・フェード中の音を、その場ですべて止める（二重に鳴らさない）
    _kill: function () {
      var list = this._fading.slice();
      if (this._src && this._out) list.push([this._src, this._out]);
      this._src = null; this._out = null; this._fading = [];
      list.forEach(function (x) { try { x[0].onended = null; x[0].stop(0); } catch (e) {} try { x[1].disconnect(); } catch (e) {} });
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
    if (typeof FS !== 'undefined') FS.sync();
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
      // 読み込めたURL（読み直したときは読み直したURL）をそのまま使う。読めなかったときは表の絵を出さない
      if (st.revealed && st.faceSrc && front.src !== new URL(st.faceSrc, location.href).href) front.src = st.faceSrc;
      // 今回の抽選で読み込めた絵（st.faceSrc）を表に出しているときだけ、表の絵を見せる
      var faceOk = st.revealed && !!st.faceSrc && front.src === new URL(st.faceSrc, location.href).href && front.complete && front.naturalWidth > 0;
      front.alt = faceOk ? M[st.idx][2] + '（' + M[st.idx][0] + '）' : '';
      front.style.opacity = faceOk ? '1' : '0';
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
    // 読み込みに失敗したら1回だけ読み直す
    im.addEventListener('error', function retry() {
      im.removeEventListener('error', retry);
      setTimeout(function () { im.src = src + (src.indexOf('?') < 0 ? '?' : '&') + 'r=' + Date.now(); }, 400);
    });
    im.src = src; im.removeAttribute('data-src');
  }
  function whenLoaded(im) {
    if (!im.getAttribute('data-src') && im.complete && im.naturalWidth) return Promise.resolve();
    // 1回目の失敗では待ち続ける（読み直しの結果を待つ）。2回目の失敗で諦める
    return new Promise(function (res) {
      var fails = 0;
      im.addEventListener('load', res, { once: true });
      im.addEventListener('error', function onErr() { if (++fails >= 2) { im.removeEventListener('error', onErr); res(); } });
    });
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
  function loadStage() { loadG1(); loadG2().then(function () { Sound.loadSong(); }); }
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
  function whenReady(btn, wait, maxMs, go, quiet) {
    if (busy && busy.btn === btn) return;
    cancelWait();
    Sound.unlock();
    var token = startToken;
    var b = { btn: btn, html: btn ? btn.innerHTML : '', labeled: false, timer: null };
    busy = b;
    if (btn) {
      btn.setAttribute('aria-busy', 'true');
      if (!quiet) b.timer = setTimeout(function () {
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
    var im = new Image(), tries = 0;
    var ready = new Promise(function (res) {
      im.onload = function () { if (token === cardToken) { st.faceSrc = im.src; if (st.revealed) render(); } res(); };
      im.onerror = function () { if (++tries >= 2) { if (token === cardToken) st.faceSrc = null; res(); return; } setTimeout(function () { im.src = M[i][1] + '?r=' + Date.now(); }, 400); };
    });
    // 表の絵に使うURLは、実際に読み込めたときだけ入れる（上限で名前を先に出しても、表の絵は読めてから）
    st.faceSrc = null;
    im.src = M[i][1];
    Promise.race([ready, timeout(8000)]).then(function () {
      if (token !== cardToken) return;
      if (btn) btn.removeAttribute('aria-busy');
      st.revealed = true; st.idx = i; st.last = i;
      render();
    });
  }


  // ---- シオリエル顕現を画面いっぱいに映す ----
  // 詠唱を始めたときだけ開く。ページ内の演出はそのまま裏で進むので、閉じれば同じ場面に戻る
  var FS = {
    el: null, prevFocus: null,
    fit: function () {
      if (!FS.el) return;
      var s = Math.min(window.innerWidth / 342, window.innerHeight / 500);
      FS.el.style.setProperty('--fss', String(Math.max(0.6, s)));
    },
    key: function (e) { if (e.key === 'Escape') { FS.close(); } },
    open: function (info) {
      var delay = info && info.delay ? info.delay : 0;
      var mw = $('.tb-mw');
      if (!mw || FS.el) return;
      var w = document.createElement('div');
      w.className = 'tb-fs';
      w.setAttribute('role', 'dialog');
      w.setAttribute('aria-modal', 'true');
      w.setAttribute('aria-label', 'シオリエル顕現');
      function cl(sel, extra) {
        var o = mw.querySelector(sel);
        if (!o) return null;
        var c = o.cloneNode(true);
        if (o.tagName === 'IMG') { c.removeAttribute('loading'); c.removeAttribute('data-src'); c.src = o.currentSrc || o.src; }
        if (extra) c.className += ' ' + extra;
        return c;
      }
      [cl('.tb-m-riel', 'tb-fs-bg'), cl('.tb-m-dim', 'tb-fs-bg')].forEach(function (c) { if (c) w.appendChild(c); });
      var box = document.createElement('div');
      box.className = 'tb-fs-box';
      var pulse = document.createElement('span');
      pulse.className = 'tb-fs-pulse'; pulse.setAttribute('aria-hidden', 'true');
      box.appendChild(pulse);
      ['.tb-m-ring', '.tb-m-light', '.tb-m-k', '.tb-m-p1', '.tb-m-p2', '.tb-m-st1', '.tb-m-st2', '.tb-m-st3', '.tb-m-p4a', '.tb-m-p4b']
        .forEach(function (sel) { var c = cl(sel); if (c) box.appendChild(c); });
      w.appendChild(box);
      var nm = cl('.tb-m-name', 'tb-fs-name');
      if (nm) w.appendChild(nm);
      var skip = document.createElement('button');
      skip.type = 'button'; skip.className = 'tb-fs-skip tb-skip2'; skip.setAttribute('data-act', 'onSkip');
      skip.textContent = 'スキップ ›';
      var x = document.createElement('button');
      x.type = 'button'; x.className = 'tb-fs-x'; x.setAttribute('data-act', 'closeChantFs');
      x.innerHTML = '閉じる <span aria-hidden="true">×</span>';
      w.appendChild(skip); w.appendChild(x);
      // 音が聞こえ始める時刻に、画面の動きの始まりを合わせる
      w.style.setProperty('--fsd', (delay > 0 ? delay : 0).toFixed(3) + 's');
      FS.prevFocus = document.activeElement;
      FS.el = w;
      FS.fit();
      document.body.appendChild(w);
      FS.align(w, info);
      var stage = $('.tb-stage'); if (stage) stage.setAttribute('inert', '');
      document.documentElement.classList.add('tb-fs-lock');
      window.addEventListener('resize', FS.fit);
      document.addEventListener('keydown', FS.key);
      try { x.focus({ preventScroll: true }); } catch (e) { x.focus(); }
    },
    // 音の時計（AudioContext）を画面の時計（document.timeline）に換算し、演出の始まりを「音が聞こえ始める瞬間」に合わせる
    // 換算できないブラウザでは、--fsd（予約の秒数＋出力の遅れ）で遅らせる方法のまま
    align: function (w, info) {
      if (!info || !info.ac || !w.getAnimations || !document.timeline) return;
      var ac = info.ac, ts = null;
      try { ts = ac.getOutputTimestamp ? ac.getOutputTimestamp() : null; } catch (e) { ts = null; }
      if (!ts || !ts.performanceTime || ts.contextTime === undefined) return;
      var target = ts.performanceTime + (info.at - ts.contextTime) * 1000;
      var now = document.timeline.currentTime;
      if (!(target > now - 100 && target < now + 1000)) return;
      // 合わせる対象のアニメーションが1本も取れなければ、--fsd で遅らせる方法のままにする
      var list = [];
      try { list = w.getAnimations({ subtree: true }).filter(function (a) { return a.animationName && a.animationName.indexOf('tbF_') === 0; }); } catch (e) { list = []; }
      if (!list.length) return;
      w.style.setProperty('--fsd', '0s');
      getComputedStyle(w).opacity;
      list.forEach(function (a) { try { a.startTime = target; } catch (e) {} });
    },
    sync: function () {
      if (!FS.el) return;
      FS.el.classList.toggle('tb-skip', st.chantSkip);
      var sk = FS.el.querySelector('.tb-fs-skip');
      if (sk) sk.hidden = st.chantSkip;
      if (!st.chanted) FS.close();
    },
    close: function () {
      if (!FS.el) return;
      Sound._stopSound();
      FS.el.remove(); FS.el = null;
      var stage = $('.tb-stage'); if (stage) stage.removeAttribute('inert');
      document.documentElement.classList.remove('tb-fs-lock');
      window.removeEventListener('resize', FS.fit);
      document.removeEventListener('keydown', FS.key);
      // 戻り先：結果欄のリンクが見えていればそこへ。まだ見えていなければ、物語の舞台そのものへ
      var back = $('#tb-after a');
      if (!back || back.closest('[hidden]') || getComputedStyle(back).visibility === 'hidden' || getComputedStyle(back.closest('#tb-after')).visibility === 'hidden') {
        back = $('#tb-stage-night');
        if (back && !back.hasAttribute('tabindex')) back.setAttribute('tabindex', '-1');
      }
      if (back && back.focus) { try { back.focus({ preventScroll: true }); } catch (e) {} }
    }
  };

  var actions = {
    onOpenSkip: function () { var t = $('#top'); if (t) t.classList.add('tb-open-skip'); },
    toggleMenu: function () { st.menuOpen = !st.menuOpen; },
    closeMenu: function () { st.menuOpen = false; },
    onGlitch: function (el) {
      loadStage();
      whenReady(el, loadG1(), 15000, function () {
        st.glitch = true; st.chanted = false; st.chantSkip = false;
      });
    },
    onChant: function (el) {
      Sound.keepAlive();
      Sound.unlock();
      var riel = stageImgsOf('shioriel-full');
      riel.forEach(loadImg);
      // シオリエルの絵と曲がそろってから始める（曲が読めなければ、音なしで進める）
      whenReady(el, Promise.all(riel.map(whenLoaded).concat([Sound.loadSong(), Sound.whenRunning()])), 10000, function () {
        function start() { st.chanted = true; FS.open(Sound.playSong()); }
        // 待っているあいだに音が中断された場合は、始める直前に最大3秒だけ回復を待つ（戻らなければ音なしで進む）
        if (Sound.isRunning()) { start(); return; }
        var token = startToken;
        Sound.unlock();
        Promise.race([Sound.whenRunning(), timeout(3000)]).then(function () {
          if (token !== startToken || st.chanted) return;
          start(); render();
        });
      });
    },
    onSkip: function (el) {
      Sound._stopSound();
      stageImgsOf('').forEach(loadImg);
      var riel = stageImgsOf('shioriel-full');
      whenReady(el, Promise.all(riel.map(whenLoaded)), 10000, function () {
        Sound._stopSound(); st.chanted = true; st.chantSkip = true;
      }, true);
    },
    closeChantFs: function () { FS.close(); },
    resetNight: function () { cancelWait(); Sound._stopSound(); st.glitch = false; st.chanted = false; st.chantSkip = false; },
    drawScene: function () { var i = pick(SC.length, st.lastScene); st.scene = i; st.lastScene = i; },
    onCard: function (el) {
      if (st.revealed) { cardToken++; st.revealed = false; st.faceSrc = null; return; }
      if (el && el.getAttribute('aria-busy') === 'true') return;
      // カードを引いたら、読者の目はカードへ。しおぽんの吹き出しは閉じる（このセクションでは閉じたまま。しおぽんを押せばまた開く）
      if (pon.open) ponUserClose();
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

  var frontImg = $('#tb-pamera-front');
  if (frontImg) {
    frontImg.addEventListener('load', function () { render(); });

  }

  var row = $('[data-charrow]');
  if (row) {
    row.addEventListener('scroll', function () {
      var i = Math.max(0, Math.min(3, Math.round(row.scrollLeft / 314)));
      if (i !== st.charIdx) { st.charIdx = i; render(); }
    }, { passive: true });
  }


  // ================= しおぽん案内（第3段階） =================
  // 作者承認済みの正式採用稿（2026-12-28）。句読点・語尾・感嘆符を含め、作者の承認なしに変更しない
  var PON_LINES = {
    enter:     ['smile',   'ここからは、しおぽんが案内するの！\n{name}、いっしょに行こっ！'],
    cards:     ['excited', 'ねぇねぇ、一枚引いてみて！\n物語のひと場面と言葉に出会えるの！'],
    character: ['smile',   'しおぽんのことは、もう知ってるよね？\nじゃあ、みんなのことも紹介するの！'],
    summon:    ['excited', 'あっ、しっぽがぴくぴくする……！\n誰が来てくれるかな？'],
    game:      ['smile',   '千年前に行ってみる？\nなんだか、ドキドキしてきたの！'],
    music:     ['excited', 'どれも大好きで、選べないの！\n{name}は、どの曲が好き？'],
    world:     ['worry',   '幸せな未来が決まっていたら……\n{name}は、うれしい？'],
    novel:     ['smile',   'あの夜、何があったのか……\nしおぽんと、見に行こっ！']
  };
  var PON_SECS = ['cards', 'character', 'summon', 'game', 'music', 'world', 'novel'];

  // 呼び方：リュミエールの間で登録した名前（sv_user_name、読むだけ）。未登録・ゲストは「きみ」。敬称は付けない
  function ponName() {
    var n = '';
    try { n = (window.localStorage.getItem('sv_user_name') || '').trim(); } catch (e) {}
    n = n.replace(/(さん|さま|様|ちゃん|くん|君)$/, '').trim();
    if (!n || /^(ゲスト|guest)$/i.test(n)) return 'きみ';
    // 見た目の1文字（絵文字を含む）単位で12文字まで
    var chars;
    try { chars = Array.from(new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(n), function (x) { return x.segment; }); }
    catch (e) { chars = Array.from(n); }
    return chars.length > 12 ? chars.slice(0, 12).join('') : n;
  }

  var PP = './img/shiopon/';
  var pon = {
    box: $('.tb-bubble'), text: $('[data-pon-text]'), btn: $('.tb-ponbtn'),
    L: {}, mood: 'neutral', open: false, sec: null, last: null, mouthTimer: null
  };
  $$('[data-pl]').forEach(function (im) { pon.L[im.getAttribute('data-pl')] = im; });
  var ponMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var ponReduce = !!(ponMQ && ponMQ.matches);
  // 閲覧中に「動きを減らす」を切り替えても追従する
  if (ponMQ) {
    var onMQ = function () {
      ponReduce = ponMQ.matches;
      if (ponReduce) { clearInterval(pon.mouthTimer); setMood(pon.mood); ponMaybeReady(); }
    };
    if (ponMQ.addEventListener) ponMQ.addEventListener('change', onMQ); else if (ponMQ.addListener) ponMQ.addListener(onMQ);
  }
  var happy = function (m) { return m === 'smile' || m === 'excited'; };

  function layer(name, file) {
    var im = pon.L[name]; if (!im) return;
    if (!file) { im.hidden = true; return; }
    im.hidden = false;
    if (im.getAttribute('data-src')) im.setAttribute('data-src', PP + file);
    else if ((im.getAttribute('src') || '').indexOf(file) < 0) im.src = PP + file;
  }
  function eyesOpen(m) { return happy(m) ? 'eyes_smile.webp' : (m === 'worry' ? 'eyes_half.webp' : 'eyes_open.webp'); }
  function mouthRest(m) { return happy(m) ? 'mouth_smile.webp' : 'mouth_close.webp'; }
  function setMood(m) {
    pon.mood = m;
    layer('shadow', happy(m) ? 'shadow_up.webp' : 'shadow_base.webp');
    layer('ear', happy(m) ? 'ear_up.webp' : 'ear_neutral.webp');
    layer('extra', happy(m) ? 'face_blush.webp' : (m === 'worry' ? 'face_sweat.webp' : null));
    layer('eyes', eyesOpen(m));
    layer('mouth', mouthRest(m));
  }

  // 口パク：話し始めに、文字数に合わせて口を動かす（既存しおぽんと同じ口の絵の順）
  function talk(textLen) {
    clearInterval(pon.mouthTimer);
    if (ponReduce) return;
    var seq = happy(pon.mood) ? ['mouth_close.webp', 'mouth_smile2.webp', 'mouth_smile.webp'] : ['mouth_open1.webp', 'mouth_open2.webp', 'mouth_close.webp'];
    var i = 0, until = Date.now() + Math.min(3200, textLen * 75);
    pon.mouthTimer = setInterval(function () {
      if (Date.now() > until) { clearInterval(pon.mouthTimer); layer('mouth', mouthRest(pon.mood)); return; }
      layer('mouth', seq[i++ % 3]);
    }, 120);
    if (pon.btn) { pon.btn.classList.remove('tb-talk'); void pon.btn.offsetWidth; pon.btn.classList.add('tb-talk'); }
  }

  // まばたき・耳ぴょこ（既存しおぽんと同じ間隔）。「動きを減らす」設定では止める
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a)); }
  function blink() {
    // 途中で「動きを減らす」になったら、その場で目を開いた状態に戻す
    function step(file, next) {
      if (ponReduce) { layer('eyes', eyesOpen(pon.mood)); return; }
      layer('eyes', file); if (next) setTimeout(next, 40);
    }
    step('eyes_half.webp', function () { step('eyes_closed.webp', function () { step('eyes_half.webp', function () { layer('eyes', eyesOpen(pon.mood)); }); }); });
  }
  // 既存しおぽんと同じ：耳を上げて140ms後に通常の位置へ戻す（笑顔のときも同じ）
  function earPyon() {
    layer('ear', 'ear_up.webp'); layer('shadow', 'shadow_up.webp');
    setTimeout(function () { layer('ear', 'ear_neutral.webp'); layer('shadow', 'shadow_base.webp'); if (ponReduce) setMood(pon.mood); }, 140);
  }
  if (pon.btn) {
    (function loopB() { setTimeout(function () { if (!ponReduce) blink(); loopB(); }, rnd(4000, 7000)); })();
    (function loopE() { setTimeout(function () { if (!ponReduce) earPyon(); loopE(); }, rnd(5000, 9000)); })();
  }

  // 表情のパーツは、自由エリアが近づいたら先に読み込んでおく
  var ponPreloaded = false;
  function ponPreload() {
    if (ponPreloaded) return; ponPreloaded = true;
    ['shadow_up', 'ear_up', 'face_blush', 'face_sweat', 'eyes_smile', 'eyes_half', 'eyes_closed', 'mouth_open1', 'mouth_open2', 'mouth_smile', 'mouth_smile2']
      .forEach(function (n) { var im = new Image(); im.src = PP + n + '.webp'; });
  }

  function ponShow(sec) {
    var line = PON_LINES[sec] || PON_LINES.enter;
    pon.sec = sec; pon.open = true; pon.shownAt = Date.now();
    setMood(line[0]);
    var nm = ponName();
    var txt = line[1].replace(/\{name\}/g, function () { return nm; });
    if (pon.text) pon.text.textContent = txt;
    if (pon.box) pon.box.hidden = false;
    ponDodge();
    talk(txt.replace(/\s/g, '').length);
  }
  /* 吹き出しが「よけるべき操作」（data-pon-avoid）に重なる間だけ、吹き出しを一時的に隠す。
     台詞は変えず、閉じた扱いにもしない。読者がしおぽんを押して開いたときは隠さない */
  function ponDodge() {
    if (!pon.box) return;
    var dodge = false;
    if (pon.open && !pon.manual && !pon.box.hidden) {
      var b = pon.box.getBoundingClientRect(), vh = window.innerHeight || 800, m = 8;
      $$('[data-pon-avoid]').forEach(function (el) {
        if (dodge) return;
        var r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        if (r.left < b.right + m && r.right > b.left - m && r.top < b.bottom + m && r.bottom > b.top - m) dodge = true;
      });
    }
    pon.box.classList.toggle('tb-bubble-dodge', dodge);
  }
  function ponHide() {
    pon.open = false; pon.manual = false;
    if (pon.box) pon.box.hidden = true;
    clearInterval(pon.mouthTimer); layer('mouth', mouthRest(pon.mood));
  }

  // 今いるセクション：見出しが画面の真ん中あたりを越えたら、そのセクション
  function ponCurSec() {
    var free = $('.tb-free'); if (!free) return null;
    var vh = window.innerHeight || 800, sec = null;
    if (free.getBoundingClientRect().top < vh * 0.7) sec = 'enter';
    PON_SECS.forEach(function (id) { var el = document.getElementById(id); if (el && el.getBoundingClientRect().top < vh * 0.55) sec = id; });
    return sec;
  }
  // セクションが変わったら自動で話す。閉じたあとは、次のセクションに入るまで勝手に開かない
  // 一つの台詞は最低2.5秒は出しておく（区切りと01が近いため。速くスクロールしてもちらつかない）
  var PON_MIN_MS = 2500, ponWait = null;
  var ponWrap = $('.tb-pon'), ponRing = $('.tb-pring');
  // 現れ終わってから操作できるようにする。タイマーではなく、絵の表示（不透明度の変化）が実際に終わった時点で解禁する。
  // それまでは inert で、タップもキーボード操作も受け付けない
  function ponSetReady(on) {
    if (!ponWrap) return;
    ponWrap.classList.toggle('tb-pon-ready', on);
    if (on) ponWrap.removeAttribute('inert'); else ponWrap.setAttribute('inert', '');
  }
  function ponIsReady() { return !!(ponWrap && ponWrap.classList.contains('tb-pon-ready')); }
  function ponMaybeReady() {
    if (!ponWrap || !ponWrap.classList.contains('tb-pon-on')) return;
    if (ponReduce || !ponRing || parseFloat(getComputedStyle(ponRing).opacity) >= 0.999) ponSetReady(true);
  }
  if (ponRing) {
    ponRing.addEventListener('transitionend', function (e) { if (e.target === ponRing && e.propertyName === 'opacity') ponMaybeReady(); });
    ponRing.addEventListener('transitioncancel', function (e) { if (e.target === ponRing) window.requestAnimationFrame(ponMaybeReady); });
  }
  ponSetReady(false);
  function ponVisible(on) {
    if (!ponWrap) return;
    if (on === ponWrap.classList.contains('tb-pon-on')) return;
    ponSetReady(false);
    ponWrap.classList.toggle('tb-pon-on', on);
    if (on && ponReduce) ponMaybeReady();
    // 出入りが同じフレームで起きると不透明度が変わらず transitionend が来ないため、次の描画後にも確かめる
    if (on) window.requestAnimationFrame(function () { window.requestAnimationFrame(ponMaybeReady); });
  }

  function ponCheck() {
    ponCheckSec();
    ponDodge();
  }
  function ponCheckSec() {
    var sec = ponCurSec();
    if (sec) ponPreload();
    ponVisible(!!sec);
    if (sec === pon.last) return;
    pon.manual = false;
    if (sec && pon.open && pon.shownAt) {
      var rest = PON_MIN_MS - (Date.now() - pon.shownAt);
      if (rest > 0) { clearTimeout(ponWait); ponWait = setTimeout(ponCheck, rest + 20); return; }
    }
    pon.last = sec;
    if (!sec) { ponHide(); return; }
    ponShow(sec);
  }
  if (pon.btn) {
    var ponRaf = 0;
    window.addEventListener('scroll', function () {
      if (!ponRaf) ponRaf = window.requestAnimationFrame(function () { ponRaf = 0; ponCheck(); });
    }, { passive: true });
    window.addEventListener('resize', ponCheck);
    ponCheck();
  }
  // 読者が閉じたとき：待っている切り替えも取り消し、今いるセクションでは閉じたままにする
  function ponUserClose() {
    clearTimeout(ponWait);
    pon.last = ponCurSec() || pon.last;
    ponHide();
  }
  actions.onPon = function () {
    if (!ponIsReady()) return;
    // よけて見えていないときに押されたら、閉じずにその場で見せる
    if (pon.open && pon.box && pon.box.classList.contains('tb-bubble-dodge')) { pon.manual = true; ponDodge(); return; }
    if (pon.open) { ponUserClose(); return; }
    clearTimeout(ponWait);
    var sec = ponCurSec() || pon.last || 'enter';
    pon.last = sec;
    pon.manual = true;
    ponShow(sec);
  };
  actions.ponClose = function () { if (ponIsReady()) ponUserClose(); };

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
