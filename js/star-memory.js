/* 星の記憶：star-memory.html 専用。
   詩・書き換え・台詞は「小説家になろう」公開本文からの引用。保存機能は使わず、集めた星はページを離れると消える。 */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const IMG = "/tarot-breaker/img/";
  const NOVEL = "https://ncode.syosetu.com/n8578lq/";
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SLOTS = ["コンパス", "トリガー", "ルート"];

  /* x,y は星の位置（%）。六つそろうと天秤になる。cards は [カード名, 添える本文] */
  const WORDS = [
    { ep: 1, x: 50, y: 20, up: true, label: "言いたいのに、\n言えない", who: "美羽の沈黙の詩",
      poem: "言いたいのに、言えない。\n黙れば、誰も傷つかない。\nでも、黙るほど、私が消えていく。",
      cards: [["Justice", "「……裁くためじゃない」"], ["Two of Swords", "「……抱えたままじゃ、息できないよな」"], ["The Star", "派手な光じゃない、消えない灯り。"]],
      turn: "「……今は、分からないままでもいい」\n「でも――自分の言葉で選べるところまで、戻ろう」", turnEp: 2,
      after: "《……この先も悩むけど……今日は、少し眠れそう》", afterSrc: "美羽　第2話より" },
    { ep: 5, x: 17, y: 34, up: true, label: "混ざったら\n壊れそうで", who: "名のない沈黙の詩",
      poem: "混ざったら壊れそうで、\n離れたまま、同じ場所にいた。",
      cards: [["Temperance"], ["Two of Swords"], ["Page of Cups"]],
      turn: "「混ざれないのは、弱さじゃない。\n壊したくないものが、ちゃんとあったんだ。\nだから今は、ひとつにしなくていい」",
      after: "《明日、ひとことだけ言ってみる》", afterSrc: "相談者　第5話より" },
    { ep: 10, x: 83, y: 34, up: true, label: "当たった瞬間", who: "ユウキの相談から生まれた沈黙の詩",
      poem: "当たった瞬間、\n未来が一本になるのが、怖い。",
      cards: [["Temperance", "「混ぜれば整う」"], ["Ace of Swords", "「一つに決める」"], ["Six of Cups", "子ども。過去。無垢。\n戻れない原点。"]],
      turn: "『未来を一本にしないために、\n選べる道を増やす。』", etera: true,
      after: "「……いま、音、戻ってきたぴょん」", afterSrc: "しおぽん　第10話より" },
    { ep: 4, x: 17, y: 66, label: "ここにいるのに", who: "名のない沈黙の詩",
      poem: "息ができないのに、助けてと言えなかった。\nここにいるのに、名前がない。",
      cards: [["The Hermit"], ["Two of Swords"], ["Six of Cups"]],
      silent: "……でも、ゲートは開かない。\n今夜は、呼ばれていない。", turn: "「……届かない夜もある」",
      after: "《……見ないでくれて、助かった》", afterSrc: "名前のない通知　第4話より" },
    { ep: 6, x: 83, y: 66, label: "触れないまま", who: "名のない沈黙の詩",
      poem: "触れないまま、\nここにいられると思っていた。",
      cards: [["The Lovers"], ["Two of Cups"], ["Four of Pentacles"]], fourth: true,
      turn: "「混ざらなくても、間違いじゃない。\n結ばれなくても、消えない」",
      after: "「まだ……ここに、いる」", afterSrc: "ほどけていく影　第6話より" },
    { ep: 16, x: 50, y: 84, label: "名前を\n呼ばれないまま", who: "シオンの胸に生まれた沈黙の詩",
      poem: "正しくても、ここに立てない夜がある。\n名前を呼ばれないまま、息だけが残る。",
      cards: [["Justice", "正しさは、救いではない。"], ["The Hanged Man", "動けないのに、正しい形で止まってしまう。"], ["The Star", "呼ばれていなくても、そこに残る光を、取り落とさない。"]],
      turn: "「……“正しい”を、やめるんじゃない。\n“正しいだけ”を、やめる」",
      after: "「……うん。それ、しおぽん、好き」", afterSrc: "しおぽん　第16話より" }
  ];
  const LINKS = [[1, 0], [0, 2], [1, 3], [2, 4], [0, 5]];
  const picked = WORDS.map(() => "");
  let current = 0;
  let token = 0;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const button = (cls, text, fn) => {
    const b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  };

  /* ---- 音（押したときだけ） ---- */
  let audio = null;
  let soundOn = false;
  function chime(notes, step = 0.13) {
    if (!soundOn || !audio) return;
    notes.forEach((f, i) => {
      const t = audio.currentTime + i * step;
      [1, 2.76].forEach((m, k) => {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.frequency.value = f * m;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(k ? 0.018 : 0.09, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (k ? 0.9 : 2.2));
        o.connect(g).connect(audio.destination);
        o.start(t);
        o.stop(t + 2.3);
      });
    });
  }
  $("soundBtn").addEventListener("click", () => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio = audio || new AC();
    audio.resume();
    soundOn = !soundOn;
    $("soundBtn").setAttribute("aria-pressed", String(soundOn));
    $("soundBtn").textContent = soundOn ? "音を止める" : "音を鳴らす";
    chime([659, 988]);
  });

  /* ---- カードの絵（本編の絵がない札は、同じ額縁の線画で描く） ---- */
  const PHOTO = { "Justice": "card-justice.webp", "Two of Swords": "card-two-swords.webp", "The Star": "card-star.webp" };
  const cup = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-11-12H11C11 2 6 7 0 7S-11 2-11-12Z" fill="#f1d59533"/><path d="M0 7V17M-7 18H7"/></g>`;
  const coin = (x, y, r = 11) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f1d59526"/><path d="M${x} ${y - r * .7}L${x + r * .42} ${y + r * .58}L${x - r * .68} ${y - r * .2}H${x + r * .68}L${x - r * .42} ${y + r * .58}Z"/>`;
  const person = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#f1d59533"/><path d="M${x} ${y + 9}C${x - 13} ${y + 14} ${x - 13} ${y + 42} ${x - 15} ${y + 54}H${x + 15}C${x + 13} ${y + 42} ${x + 13} ${y + 14} ${x} ${y + 9}Z" fill="#f1d5951f"/>`;
  const spark = (x, y, r) => `<path d="M${x} ${y - r}L${x + r * .14} ${y - r * .14}L${x + r} ${y}L${x + r * .14} ${y + r * .14}L${x} ${y + r}L${x - r * .14} ${y + r * .14}L${x - r} ${y}L${x - r * .14} ${y - r * .14}Z" fill="#fff1c9" stroke="none"/>`;
  const ART = {
    "The Hermit": `<path d="M38 116C36 82 40 52 54 44C68 52 74 84 74 116Z" fill="#f1d5951f"/><path d="M46 62C48 52 60 52 62 62C62 72 46 72 46 62Z" fill="#070a24"/><path d="M42 74L28 62M28 40V62M20 116L28 62"/><path d="M22 48H34L32 62H24Z" fill="#f1d59540"/>${spark(28, 55, 13)}`,
    "Temperance": `${cup(34, 52, 1.2)}${cup(66, 92, 1.2)}<path d="M44 44C62 44 52 76 66 78M42 48C56 50 48 78 62 80" stroke="#8fd0ff"/>${spark(66, 40, 12)}`,
    "The Lovers": `${person(34, 60)}${person(66, 60)}<path d="M41 84H59" stroke-dasharray="2 4"/>${spark(50, 38, 17)}`,
    "The Hanged Man": `<path d="M24 32H76M30 32V116M70 32V116M50 32V54M50 54L50 78M50 66L61 58L50 56"/><path d="M42 78H58L56 96H44Z" fill="#f1d59526"/><circle cx="50" cy="104" r="7" fill="#f1d59533"/><circle cx="50" cy="104" r="12" stroke-dasharray="1 4"/>`,
    "Ace of Swords": `<path d="M50 26L55 36V90H45V36Z" fill="#f1d59526"/><path d="M50 36V88M34 90H66M50 90V108"/><circle cx="50" cy="112" r="4"/><path d="M36 48C40 38 60 38 64 48"/>${spark(72, 38, 9)}${spark(28, 62, 7)}`,
    "Six of Cups": [[34, 44], [66, 44], [34, 72], [66, 72], [34, 100], [66, 100]].map(([x, y]) => cup(x, y, .85)).join(""),
    "Page of Cups": `${person(42, 50)}${cup(68, 74, 1.1)}<path d="M62 56C66 48 74 50 74 56C74 62 66 63 62 56ZM62 56L57 52V60Z" fill="#8fd0ff40" stroke="#8fd0ff"/><path d="M24 116Q37 110 50 116T76 116"/>`,
    "Two of Cups": `${cup(34, 84, 1.25)}${cup(66, 84, 1.25)}<path d="M34 66C36 46 64 60 66 40M66 66C64 46 36 60 34 40"/>${spark(50, 40, 11)}`,
    "Four of Pentacles": `${coin(50, 42)}${coin(50, 78, 14)}${coin(32, 108)}${coin(68, 108)}<path d="M34 66C26 78 34 92 50 95C66 92 74 78 66 66"/>`
  };
  function face(name) {
    if (PHOTO[name]) {
      const i = el("img");
      i.src = IMG + PHOTO[name];
      i.alt = "";
      return i;
    }
    const t = document.createElement("template");
    t.innerHTML = `<svg viewBox="0 0 100 150" aria-hidden="true" fill="none" stroke="#f1d595" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><rect width="100" height="150" fill="#0b0f33" stroke="none"/><circle cx="50" cy="74" r="43" fill="#251f62" stroke="none"/><rect x="4" y="4" width="92" height="142" rx="4"/><rect x="7" y="7" width="86" height="136" rx="2" stroke-width=".5"/><circle cx="50" cy="74" r="43" stroke-width=".5" stroke-dasharray="1 3"/><path d="M7 24Q24 24 24 7M93 24Q76 24 76 7M7 126Q24 126 24 143M93 126Q76 126 76 143" stroke-width=".7"/>${ART[name] || spark(50, 74, 30)}<circle cx="50" cy="136" r="3" stroke-width=".7"/></svg>`;
    return t.content.firstChild;
  }
  function flipCard(i, name) {
    const c = button("card", "", () => {});
    c.style.setProperty("--i", i);
    const f = el("span", "flip");
    const back = el("img");
    back.src = IMG + "tarot-back.webp";
    back.alt = "";
    f.append(back);
    if (name) f.append(face(name));
    c.append(f);
    return c;
  }

  /* ---- 星座 ---- */
  const sky = $("constellation");
  const lineEls = LINKS.map(([a, b]) => {
    const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
    [["x1", WORDS[a].x], ["y1", WORDS[a].y], ["x2", WORDS[b].x], ["y2", WORDS[b].y]].forEach(([k, v]) => l.setAttribute(k, v));
    $("lines").append(l);
    return l;
  });
  const starEls = WORDS.map((w, i) => {
    const s = button("star-btn", "", () => openRitual(i));
    s.style.left = w.x + "%";
    s.style.top = w.y + "%";
    s.style.setProperty("--d", i * -0.7 + "s");
    s.append(el("b"), el("span", "", w.label));
    if (w.up) s.classList.add("up");
    sky.append(s);
    return s;
  });
  function paintSky() {
    const n = picked.filter(Boolean).length;
    starEls.forEach((s, i) => {
      s.classList.toggle("voiced", picked[i] === "voiced");
      s.classList.toggle("kept", picked[i] === "kept");
      s.classList.toggle("first", n === 0 && i === 0);
      s.setAttribute("aria-label", WORDS[i].label.replace("\n", "") + (picked[i] === "voiced" ? "（声にした言葉）" : picked[i] ? "（胸に置いた言葉）" : "（まだ拾われていない言葉）"));
    });
    lineEls.forEach((l, i) => {
      l.classList.toggle("on", LINKS[i].every((k) => picked[k]));
      l.classList.toggle("hint", n > 0);
    });
    $("count").textContent = `拾った言葉　${n} / ${WORDS.length}`;
    const done = n === WORDS.length;
    $("ending").hidden = !done;
    sky.classList.toggle("done", done);
    if (done) {
      const v = picked.filter((p) => p === "voiced").length;
      $("tally").textContent = `声にした言葉　${v}　　胸に置いた言葉　${n - v}`;
    }
    return done;
  }
  $("resetBtn").addEventListener("click", () => {
    picked.fill("");
    paintSky();
    window.scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" });
    starEls[0].focus({ preventScroll: true });
  });

  /* ---- タロット展開 ---- */
  const dlg = $("ritual");
  const stage = $("stage");
  const poem = $("poem");
  let closedEarly = true;

  function setPoem(text, old) {
    poem.textContent = text;
    poem.className = "poem" + (old ? " old" : " fade");
  }
  function show(node) {
    node.classList.add("fade");
    stage.append(node);
    return node;
  }
  function reveal(node) {
    node.scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" });
  }
  /* 閉じたり別の星を開いたりしたあとに、前の星の続きが出ないようにする */
  function later(fn, ms) {
    const t = token;
    window.setTimeout(() => { if (t === token && dlg.open) fn(); }, calm.matches ? 0 : ms);
  }

  function openRitual(i) {
    current = i;
    token++;
    closedEarly = true;
    const w = WORDS[i];
    dlg.classList.remove("is-etera");
    $("poemWho").textContent = `${w.who}　第${w.ep}話より`;
    setPoem(w.poem);
    stage.replaceChildren();
    dlg.showModal();
    dlg.scrollTop = 0;
    $("poemWho").focus({ preventScroll: true });
    chime([523, 784]);

    const lines = ["詩は形", "韻は響き", "祈は還り"];
    const chant = el("p", "chant");
    const deck = button("deck", "", () => {
      const n = chant.childElementCount;
      if (n >= lines.length) return;
      chant.append(el("span", "", lines[n]));
      deck.style.setProperty("--lit", n + 1);
      chime([[392], [494], [587, 784, 988]][n]);
      hint.textContent = n < 2 ? "もう一度、触れる" : "タロット展開";
      if (n === 2) later(deal, 1100);
    });
    const back = el("img");
    back.src = IMG + "tarot-back.webp";
    back.alt = "";
    const hint = el("span", "", "カードに触れて、詠唱する");
    deck.append(back, hint);
    show(deck);
    stage.append(chant);
  }

  function deal() {
    const w = WORDS[current];
    stage.replaceChildren();
    setPoem(w.poem, true);
    const row = el("div", "cards");
    let opened = 0;
    w.cards.forEach(([name, line], i) => {
      const c = flipCard(i, name);
      const cap = el("small", "", SLOTS[i]);
      c.append(cap);
      c.setAttribute("aria-label", `${SLOTS[i]}のカードをめくる`);
      c.addEventListener("click", () => {
        if (c.classList.contains("open")) return;
        c.classList.add("open");
        c.setAttribute("aria-label", `${SLOTS[i]}｜${name}${line ? "　" + line : ""}`);
        cap.append(el("em", "", name));
        if (line) c.append(el("q", "fade", line));
        chime([[440, 659], [494, 740], [587, 880]][i]);
        if (++opened === 3) later(w.fourth ? fourth : turn, 1000);
      });
      row.append(c);
    });
    stage.append(row);
    show(el("p", "note", "三枚のカードをめくってください。")).id = "flipNote";
    row.firstChild.focus({ preventScroll: true });
  }

  /* 第6話：引いていないのに滑り出る、伏せられたままの四枚目 */
  function fourth() {
    $("flipNote").remove();
    const c = flipCard(1, "");
    c.classList.add("fourth");
    c.setAttribute("aria-label", "引いていないのに出てきた、伏せられたままの四枚目");
    const n = el("p", "note", "四枚目が――勝手に滑り出る。");
    c.addEventListener("click", () => {
      if (c.disabled) return;
      c.disabled = true;
      chime([233, 220], 0.05);
      n.textContent = "今はまだ、見てはいけない気がした。";
      later(turn, 1500);
    });
    stage.append(c);
    show(n);
    reveal(n);
    c.focus({ preventScroll: true });
  }

  function turn() {
    const w = WORDS[current];
    $("flipNote")?.remove();
    if (w.silent) show(el("p", "note", w.silent));
    show(el("p", "say", w.turn));
    show(el("p", "src", `シオン　第${w.turnEp || w.ep}話より`));
    show(el("p", "ask", w.silent ? "開かないままの言葉も、ここに置いておけます。" : "この言葉を、あなたならどうしますか。"));
    const acts = el("div", "acts");
    if (!w.silent) acts.append(button("btn", "声にする", () => finish("voiced")));
    acts.append(button("btn keep", w.silent ? "そばに置く" : "まだ、胸に置いておく", () => finish("kept")));
    if (w.etera) acts.append(button("btn quiet", "Eteraに決めてもらう", etera));
    show(acts);
    reveal(acts);
  }

  function etera() {
    dlg.classList.add("is-etera");
    $("poemWho").textContent = "Etera　幸せな未来を固定する";
    setPoem("《最適》");
    stage.replaceChildren();
    chime([880, 880, 880], 0.3);
    show(el("p", "note", "迷いは消えました。\nあなたの言葉も、見えなくなりました。"));
    later(() => {
      show(el("p", "say", "「言葉が、食べられそうな音！」"));
      show(el("p", "src", "しおぽん　第1話より"));
      const b = button("btn", "まだ、選び直せる", () => {
        dlg.classList.remove("is-etera");
        $("poemWho").textContent = `${WORDS[current].who}　第${WORDS[current].ep}話より`;
        setPoem(WORDS[current].poem, true);
        stage.replaceChildren();
        turn();
        stage.querySelector(".btn").focus({ preventScroll: true });
      });
      const acts = el("div", "acts");
      acts.append(b);
      show(acts);
      b.focus({ preventScroll: true });
    }, 1700);
  }

  function finish(how) {
    const w = WORDS[current];
    picked[current] = how;
    closedEarly = false;
    const done = paintSky();
    stage.replaceChildren();
    setPoem(how === "voiced" ? "言葉は金の星になって、\n空へ還りました。" : "言葉は青い星のまま、\nあなたのそばに残りました。");
    stage.append(el("span", "orb " + how));
    chime([523, 659, 784, 1047]);
    show(el("p", "say", w.after));
    show(el("p", "src", w.afterSrc));
    show(el("p", "say", "「タロットクローズ。……大丈夫だよ」"));
    show(el("p", "src", "シオン"));
    const acts = el("div", "acts");
    const back = button("btn", done ? "六つの星を見る" : "夜空へ戻る", () => dlg.close());
    const read = el("a", "btn quiet", `この場面を読む（第${w.ep}話）`);
    read.href = `${NOVEL}${w.ep}/`;
    acts.append(back, read);
    show(acts);
    dlg.scrollTop = 0;
    back.focus({ preventScroll: true });
  }

  $("closeBtn").addEventListener("click", () => dlg.close());
  dlg.addEventListener("close", () => {
    token++;
    const all = picked.every(Boolean);
    if (all && !closedEarly) {
      $("ending").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
      $("ending").focus({ preventScroll: true });
    } else {
      starEls[current].focus({ preventScroll: true });
    }
  });

  /* ---- 背景の星 ---- */
  const cv = $("sky");
  const cx = cv.getContext("2d");
  let dots = [];
  let raf = 0;
  let lastW = 0;
  function sizeSky() {
    /* スマホのアドレスバー開閉（高さだけの変化）では描き直さない */
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    const r = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = cv.clientWidth * r;
    cv.height = cv.clientHeight * r;
    dots = Array.from({ length: Math.round(Math.min(260, 90 + lastW / 7)) }, () => ({
      x: Math.random() * cv.width, y: Math.random() * cv.height,
      s: (Math.random() ** 3 * 1.5 + 0.4) * r, p: Math.random() * 6.28, v: 0.3 + Math.random()
    }));
    draw(0);
  }
  function draw(t) {
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.fillStyle = "#e9edff";
    dots.forEach((d) => {
      cx.globalAlpha = 0.45 + 0.4 * Math.sin(d.p + (t / 1000) * d.v);
      cx.beginPath();
      cx.arc(d.x, d.y, d.s, 0, 6.3);
      cx.fill();
    });
  }
  let lastT = 0;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - lastT < 50 || dlg.open) return;
    lastT = t;
    draw(t);
  }
  function motion() {
    cancelAnimationFrame(raf);
    if (!calm.matches && !document.hidden) raf = requestAnimationFrame(loop);
  }
  window.addEventListener("resize", sizeSky);
  document.addEventListener("visibilitychange", motion);
  calm.addEventListener?.("change", motion);

  /* ---- 門をくぐる ---- */
  let gateTimer = null;
  let navigating = false;
  document.querySelectorAll("a.crystal-gate").forEach((gate) => {
    gate.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!navigating && calm.matches) return;
      e.preventDefault();
      if (navigating) return;
      navigating = true;
      const core = gate.classList.contains("gate-core");
      document.body.classList.add(core ? "core-transition-active" : "page-fade-out");
      gateTimer = window.setTimeout(() => window.location.assign(gate.href), core ? 1700 : 860);
    });
  });
  function resetGate() {
    window.clearTimeout(gateTimer);
    navigating = false;
    document.body.classList.remove("page-fade-out", "core-transition-active");
  }
  window.addEventListener("pagehide", resetGate);
  window.addEventListener("pageshow", resetGate);

  paintSky();
  sizeSky();
  motion();
})();
