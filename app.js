// 体を当てる占い（試作）の動き。台本と、流れ・数の調整は data.js（flow と tune）。
// 2026-11-22 に作りかえた。桜井さんの原則から入れたもの（docs/11、docs/13）:
// - 遊ぶ人が、先に悩みをひとつ心に決める。なつめは、それを当てにいく
// - 問いと当てを交互に出す（途中にごほうび）。外れたら、問いを足してから、もう一度当てにいく
// - 答えるたびに水晶が澄む（目の前に吊られたごほうび）。どの答えにも、水晶と音が返る（ノーリアクションを排除）
// - 当たった瞬間は、画面を一拍止めてから、光・音・表情（ヒットストップ。悩みの当てがいちばん大きい）
// - 悩みを言う前は、ゆっくり、暗く、ためる。肝心の言葉は一度に出す（ギュッとしてパッと）
// - 外れは短く。待ちは、どこを押しても進む（遅さは罪）
(function () {
  "use strict";

  const D = window.URANAI;
  const TU = D.tune;
  const $ = function (id) { return document.getElementById(id); };
  const q = new URLSearchParams(location.search);
  let FAST = q.has("fast"); // 確かめる用。文字送りと間をなくす（戻るボタンで、そこまでを早送りするときにも、いちど true にする）
  const FAST0 = FAST;
  // ---------- 戻るボタン（2026-11-28）----------
  // 遊ぶ人がえらんだことを、順に覚えておく（LOG）。「戻る」を押すと、さいごの1つを外して、ページを開きなおし、そこまでを早送りでやりなおす。
  // 覚えたものは、開きなおす間だけ、このブラウザの中（sessionStorage）に置き、読んだらすぐ消す。どこにも送らない
  const MODORU_KEY = "uranai_modoru";
  let LOG = [], REPLAY = [];
  function logPush(e) { LOG.push(e); modoruMiseru(); }
  function modoruMiseru() { const b = document.getElementById("modoru"); if (b) b.hidden = !(LOG.length && !REPLAYING && S && !S.done); }
  let MODOTTA = false; // 「戻る」で開きなおした所か
  let REPLAYING = false; // 早送りの途中か
  function replayOwari() {
    KUJI_MODORU = null; // 早送りが終わったら、前のくじは、もう使わない（次に「もう一度」を押したら、引きなおす）
    REPLAY = []; REPLAYING = false; FAST = FAST0; modoruMiseru();
    if (MODOTTA) { // もどった先の画面で、ひとこと出す
      MODOTTA = false;
      const el = document.getElementById("modotta");
      if (el) { el.hidden = false; setTimeout(function () { el.hidden = true; }, 1900); }
    }
  }
  // 確かめる用の記録（2026-11-27）。開く場所の終わりに ?kiroku をつけたときだけ動く。
  // 答えと、そのつどの体質の点を、このページの中（window.URANAI_KIROKU）にだけ残す。どこにも送らない。保存もしない（閉じると消える）
  const KIROKU = q.has("kiroku");
  window.URANAI_KIROKU = [];
  function rec(nani, moji) {
    if (!KIROKU) return;
    const ten = {};
    Object.keys(S.scores).forEach(function (t) { ten[D.types[t].term.replace(/（.*/, "")] = Math.round(S.scores[t] * 10) / 10; });
    window.URANAI_KIROKU.push({ nani: nani, moji: moji, ten: ten });
  }
  // 画面の動きの記録（Clarity）につける、しるし（2026-12-18）。選んだ答えと、読んだ体質を、ここにためて、終わりの画面で、まとめてつける。
  // 戻るボタンでやりなおしても、さいごの答えだけが残る（S は、やりなおすたびに作りなおすので）。表紙のしるしを外した人の分は、どこにも送らない
  function shirushi(k, v) { (S.tag = S.tag || {})[k] = v; }
  let SHIRUSHI_MAE = "";
  // 外へ送るのは、公開のページで開いたときだけ（2026-12-23）。パソコンの中や、家の Wi-Fi で試した分が、記録にまざらないように。公開の場所を変えたら、ここも直す
  const HONBAN = location.hostname === "koshihara-pharm.github.io";
  function formOkuru(v) {
    if (!HONBAN) return;
    const K = TU.okuriKou || {}, body = new URLSearchParams();
    Object.keys(v).forEach(function (k) { if (K[k] && v[k] !== "") body.append(K[k], v[k]); });
    try { fetch(TU.okuriSaki, { method: "POST", mode: "no-cors", body: body }).catch(function () {}); } catch (err) { /* 送れなくても、止めない */ }
  }
  function shirushiOkuru(lost) {
    const t = S.tag || {}, mijikai = function (x) { return String(x).replace(/（.*/, ""); };
    t.han = String(D.han || "");
    t.kekka = S.heiwa ? "かたよりなし" : lost ? "外れ" : "当たり";
    t.taishitsu = S.heiwa ? "かたよりなし" : lost ? "決まらなかった" : D.types[S.type] ? mijikai(D.types[S.type].term) : "";
    if (!S.heiwa) t.tekichu = String(S.rate);
    if (lost && S.oshieta) t.oshieta = D.types[S.oshieta] ? mijikai(D.types[S.oshieta].term) : S.oshieta === "heiwa" ? "こまっていない" : S.oshieta === "iwanai" ? "言いたくない" : "この中にない";
    if (q.get("tameshi")) t.tameshi = q.get("tameshi"); // 確かめる用。?tameshi=◯◯ で開くと、試しの分だと見分けられる
    window.URANAI_SHIRUSHI = t; // このページの中で、確かめるため。これだけでは、どこにも送らない
    // Google フォームにも、1人につき1行送る（2026-12-18）。表紙のしるしを入れたまま始めた人だけ。外れて「使っていいよ」と答えた人は、そこでもう送っているので、送らない
    // 送るもの: 的中の割合、読んだ体質、教えてくれた1枚、しるしのまとめ。自分で書いた言葉と、はじめの札（年代・性別・体型）は、入れない
    const sig = JSON.stringify(t);
    if (TU.clarityId && TU.okuriSaki && $("kirokuOk").checked && !S.okutta && sig !== SHIRUSHI_MAE) {
      SHIRUSHI_MAE = sig; // 同じ中身を、2度は送らない
      formOkuru({ tekichu: t.tekichu || "", yonda: t.taishitsu, oshieta: t.oshieta || "", kotoba: "", kiroku: JSON.stringify({ han: D.han, tag: t }) });
    }
    if (typeof window.clarity !== "function") return; // 記録の道具が動いていない（しるしを外した、番号が空）ときは、何もしない
    Object.keys(t).forEach(function (k) { if (t[k] !== "" && !(Array.isArray(t[k]) && !t[k].length)) window.clarity("set", k, t[k]); });
  }
  const CALM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); // 光やゆれを弱める
  const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, FAST ? 0 : ms); }); };

  // ---------- 音（その場で作る） ----------
  // 当たりの音は、出だしを強く、余韻は短めに
  const SCALE = [523, 587, 659, 784, 880, 988, 1047, 1175, 1319, 1568, 1760];
  const SND = {
    ctx: null, on: true,
    init: function () {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } }
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
      // if (this.ctx) this.suzumushi(); // 鈴虫は、いったん止めている（音がまだ微妙なので）。もどすときは、この行の頭の // を消す
    },
    // 鈴虫（夜の店の外で、小さく鳴いている）。はじめたら、ずっと鳴る。「音 なし」と、画面をはなれたときは、だまる
    mushi: null,
    suzumushi: function () {
      if (this.mushi || !this.ctx) return;
      const s = this, c = this.ctx, out = c.createGain();
      out.gain.value = 0;
      out.connect(c.destination);
      this.mushi = out;
      // 1ぴき分。高い音を、こまかくふるわせて「リーン」にする
      // f 音の高さ / vol 大きさ / pan 左右（-1〜1） / furu ふるえの速さ / ma 鳴くあいだの長さ（秒）
      function ippiki(f, vol, pan, furu, ma) {
        const o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain();
        const trem = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), env = c.createGain();
        o.type = "sine"; o.frequency.value = f;
        o2.type = "sine"; o2.frequency.value = f * 2.01; g2.gain.value = 0.12; // 上にうすく重ねて、鈴っぽくする
        lfo.type = "sine"; lfo.frequency.value = furu;
        trem.gain.value = 0.5; lg.gain.value = 0.5;
        lfo.connect(lg).connect(trem.gain);
        env.gain.value = 0.0001;
        o.connect(trem); o2.connect(g2).connect(trem);
        let saki = trem.connect(env);
        if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; saki = saki.connect(p); }
        saki.connect(out);
        o.start(); o2.start(); lfo.start();
        let nokori = 3 + Math.floor(Math.random() * 5);
        (function naku() {
          const len = 0.85 + Math.random() * 0.4;
          if (c.state === "running") {
            const t = c.currentTime + 0.05;
            env.gain.cancelScheduledValues(t);
            env.gain.setValueAtTime(0.0001, t);
            env.gain.exponentialRampToValueAtTime(vol, t + len * 0.3);
            env.gain.setValueAtTime(vol, t + len * 0.55);
            env.gain.exponentialRampToValueAtTime(0.0001, t + len);
          }
          let yasumi = len + ma * (0.6 + Math.random() * 0.8);
          nokori--;
          if (nokori <= 0) { nokori = 3 + Math.floor(Math.random() * 6); yasumi += 1.5 + Math.random() * 4; } // ときどき、ひと休み
          setTimeout(naku, yasumi * 1000);
        })();
      }
      ippiki(4200, 0.011, -0.35, 27, 0.35);                              // 近くの1ぴき
      setTimeout(function () { ippiki(3950, 0.005, 0.5, 24, 0.6); }, 1700); // 遠くの1ぴき
      document.addEventListener("visibilitychange", function () { s.mushiAwase(); });
      this.mushiAwase();
    },
    // 鈴虫を、鳴らすか、だまらせるか（ふわっと変える）
    mushiAwase: function () {
      if (!this.mushi || !this.ctx) return;
      this.mushi.gain.setTargetAtTime(this.on && !document.hidden ? 1 : 0, this.ctx.currentTime, 0.25);
    },
    tone: function (f, dur, type, vol, when) {
      if (!this.on || !this.ctx) return;
      const c = this.ctx, t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(vol || 0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    },
    tick: function () { this.tone(900, 0.03, "triangle", 0.025); },
    // 札に、朱で丸をつける（筆をおく、小さな音）
    maru: function () { this.tone(190, 0.07, "triangle", 0.07); this.tone(740, 0.05, "triangle", 0.022, 0.015); },
    // 札が、水晶に吸いこまれる（上がっていく音）
    suu: function () {
      if (!this.on || !this.ctx) return;
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(1568, t + 0.55);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.62);
    },
    nudge: function () { this.tone(1320, 0.07, "sine", 0.018); },
    // 答えるたびに、少しずつ高くなる（近づいている感じ）
    answer: function (step) {
      const f = SCALE[Math.min(Math.max(step, 1), SCALE.length) - 1];
      this.tone(f, 0.38, "sine", 0.06); this.tone(f * 2, 0.22, "sine", 0.022, 0.03);
    },
    thump: function (v) { this.tone(150, 0.11, "triangle", v); this.tone(75, 0.16, "sine", v); },
    // 当たった瞬間（画面を止めるのと同時）
    impact: function (size) {
      if (size === "l") { this.thump(0.22); this.tone(2093, 0.12, "triangle", 0.1); }
      else if (size === "m") { this.thump(0.15); this.tone(1175, 0.4, "triangle", 0.11); this.tone(1760, 0.42, "sine", 0.07, 0.04); this.tone(2349, 0.45, "sine", 0.04, 0.09); }
      else { this.thump(0.1); this.tone(1319, 0.3, "triangle", 0.09); this.tone(1976, 0.32, "sine", 0.045, 0.04); }
    },
    // 悩みが当たったとき、止めが明けた瞬間に鳴らす
    fanfare: function () {
      const s = this;
      s.thump(0.18);
      [784, 988, 1175, 1568, 1976].forEach(function (f) { s.tone(f, 0.6, "triangle", 0.075); });
      [1568, 1976, 2349, 3136].forEach(function (f, i) { s.tone(f, 0.4, "sine", 0.05, 0.1 + i * 0.07); });
    },
    some: function () { this.tone(988, 0.45, "sine", 0.07); this.tone(1319, 0.3, "sine", 0.03, 0.05); },
    miss: function () { this.tone(150, 0.3, "triangle", 0.12); this.tone(110, 0.4, "sine", 0.09, 0.08); },
    pop: function () { this.tone(1568, 0.16, "triangle", 0.07); this.tone(392, 0.2, "sine", 0.06); },
    reveal: function () { const s = this; [523, 659, 784, 1047, 1319].forEach(function (f, i) { s.tone(f, 1.4, "sine", 0.06, i * 0.11); }); },
    // 悩みを言う前の、低い音。止める関数を返す
    drone: function () {
      if (!this.on || !this.ctx || FAST) return function () {};
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
      o.type = "sine"; o.frequency.setValueAtTime(82, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 1.2);
      o.connect(g).connect(c.destination); o.start(t);
      return function () {
        const n = c.currentTime;
        try { g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), n); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.12); o.stop(n + 0.15); } catch (e) { /* もう止まっている */ }
      };
    }
  };

  // ---------- 鍋の絵 ----------
  // 体質ごとの形は、data.js の types の nabe から読む（mizu 水の量 0〜1 / hi 火の大きさ / naka 鍋の中の色 / kazari かざり）。
  // 体質が増えても、ここは直さなくてよい。かざりの部品は下の KAZARI。新しい部品がほしいときは、ここに足すか、nabe.svg に絵を直接書く
  const KAZARI = {
    // 上にのぼる、赤い湯気（からだきに近い）
    yuge: '<g class="steam" fill="none" stroke="#e8743a" stroke-width="3" stroke-linecap="round"><path d="M44 40 q-6 -9 0 -18"/><path d="M60 38 q6 -10 0 -20"/><path d="M76 40 q-6 -9 0 -18"/></g>',
    // ふたと、わきからもれる湯気
    futa: '<g class="lid"><path d="M22 50 Q60 24 98 50Z" fill="#6a5d54" stroke="#2a211a" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="33" r="5" fill="#8a7a6e" stroke="#2a211a" stroke-width="2"/></g>' +
      '<g class="steam" fill="#f3ecdf"><circle cx="13" cy="50" r="5"/><circle cx="6" cy="42" r="3.5"/><circle cx="107" cy="50" r="5"/><circle cx="114" cy="42" r="3.5"/></g>',
    // ふちからあふれる水
    afure: '<path d="M20 52 Q60 44 100 52 V58 H20Z" fill="#7fc4dc"/><g fill="#7fc4dc"><path d="M14 62 q-4 8 0 12 q4 -4 0 -12Z"/><path d="M106 66 q-4 8 0 12 q4 -4 0 -12Z"/><path d="M10 82 q-3 6 0 9 q3 -3 0 -9Z"/></g>'
  };
  function potSVG(type) {
    const N = D.types[type].nabe || {};
    const water = N.mizu == null ? 0.6 : N.mizu;
    const flame = N.hi == null ? 1 : N.hi;
    const h = 44 * water, y = 100 - h;
    const extra = [].concat(N.kazari || []).map(function (k) { return KAZARI[k] || ""; }).join("") + (N.svg || "");
    return '<svg viewBox="0 0 120 134" role="img" aria-label="' + D.types[type].name + '">' +
      '<path d="M30 104 L24 128 M90 104 L96 128" stroke="#2a211a" stroke-width="4" stroke-linecap="round"/>' +
      '<g class="flame" transform="translate(60 128) scale(' + flame + ') translate(-60 -128)"><path d="M60 100 Q76 114 68 124 Q60 131 52 124 Q44 114 60 100Z" fill="#f08a2a"/><path d="M60 110 Q68 118 64 124 Q60 128 56 124 Q52 118 60 110Z" fill="#ffd35a"/></g>' +
      '<path d="M22 52 H98 V86 Q98 104 80 104 H40 Q22 104 22 86Z" fill="#4a403a" stroke="#2a211a" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<rect x="27" y="56" width="66" height="44" rx="6" fill="' + (N.naka || "#2a2422") + '"/>' +
      '<rect x="27" y="' + y.toFixed(1) + '" width="66" height="' + h.toFixed(1) + '" rx="5" fill="#7fc4dc"/>' +
      '<rect x="27" y="' + y.toFixed(1) + '" width="66" height="3" fill="#c5e8f3"/>' +
      '<rect x="16" y="47" width="88" height="8" rx="4" fill="#6a5d54" stroke="#2a211a" stroke-width="2.5"/>' +
      '<rect x="8" y="60" width="14" height="8" rx="4" fill="#6a5d54" stroke="#2a211a" stroke-width="2"/><rect x="98" y="60" width="14" height="8" rx="4" fill="#6a5d54" stroke="#2a211a" stroke-width="2"/>' +
      extra + "</svg>";
  }

  // ---------- なつめ君の動き（natsume.js。読みこめていないときは、何もしない） ----------
  function NAT(what, a, b) {
    const n = window.NATSUME_ACT;
    if (n && n[what]) { try { n[what](a, b); } catch (e) { /* 動きがなくても、ゲームは進める */ } }
  }
  // せりふに書いた、しぐさの印（<nod> や [emotion:happy]）は、画面には出さない
  function plain(text) { return String(text).replace(/<[a-z]+>|[emotion:[a-z]+]|\{[a-z]+\}/g, ""); }

  // せりふに書いた、顔の印（{tere} 照れる / {naisho} ないしょ / {minai} 見ない / {miokuri} 見送る。docs/23）。
  // 印のある所まで文字が出たら、その顔の絵になる。印のない次のせりふで、「待つ」に戻る
  const KAO = { tere: 1, naisho: 1, minai: 1, miokuri: 1, jii: 1 };
  let kaoNow = false; // いま、印で顔を変えているか
  function setKao(name) {
    const im = document.querySelector(".chara img[data-f=\"" + name + "\"]");
    if (!im || !im.complete || !im.naturalWidth) return; // 絵がまだ届いていなければ、変えない
    $("scene").dataset.face = name;
    kaoNow = true;
    NAT("face", "think"); // 動くなつめ君の口を止める（絵に切りかわるので）
  }
  function loadKao() {
    document.querySelectorAll(".chara img[data-src]").forEach(function (im) { im.src = im.dataset.src; im.removeAttribute("data-src"); });
    if (!manabuE && D.oshieru.manabuImg) { manabuE = new Image(); manabuE.src = D.oshieru.manabuImg; }
  }

  // ---------- せりふ ----------
  const T = { typing: false, timer: null, full: "", finish: null, waitTap: null };

  // opt.ms: 文字送りの速さ / opt.quiet: 文字送りの音を出さない / opt.instant: 一度に出す / opt.sub: すぐ下に小さく出す文
  function speak(text, cls, opt) {
    opt = opt || {};
    return new Promise(function (res) {
      $("who").textContent = D.name;
      const el = $("line");
      el.className = "line" + (cls ? " " + cls : "");
      $("sub").textContent = opt.sub || "";
      $("more").hidden = true;
      clearInterval(T.timer);
      // 顔の印: どの顔に、何文字めで変えるか
      let kao = null;
      const km = /\{([a-z]+)\}/.exec(String(text));
      if (km && KAO[km[1]]) kao = { name: km[1], at: plain(String(text).slice(0, km.index)).length };
      text = String(text).replace(/\{[a-z]+\}/g, "");
      if (!kao && kaoNow) { kaoNow = false; if (KAO[$("scene").dataset.face]) { $("scene").dataset.face = "matsu"; NAT("face", null); } }
      const doKao = function () { if (kao) { setKao(kao.name); kao = null; } };
      if (kao && kao.at === 0) doKao();
      NAT("say", text, cls); // 口と、しぐさ
      text = plain(text);
      T.full = text;
      if (FAST || opt.instant) { doKao(); el.textContent = text; T.typing = false; T.finish = null; NAT("said"); res(); return; }
      let i = 0;
      el.textContent = "";
      T.typing = true;
      T.finish = function () { clearInterval(T.timer); T.typing = false; doKao(); el.textContent = T.full; T.finish = null; NAT("said"); res(); };
      T.timer = setInterval(function () {
        i++;
        if (kao && i >= kao.at) doKao();
        el.textContent = T.full.slice(0, i);
        if (!opt.quiet && i % 3 === 0) SND.tick();
        if (i >= T.full.length) T.finish();
      }, opt.ms || TU.mojiMs);
    });
  }

  // 押されるまで待つ（▼ を出す）
  function pause() {
    if (FAST) return Promise.resolve();
    return new Promise(function (res) {
      $("more").hidden = false;
      T.waitTap = function () { T.waitTap = null; $("more").hidden = true; res(); };
    });
  }

  // 少しだけ待つ。押せば、すぐ進む
  function beat(ms) {
    if (FAST) return Promise.resolve();
    return new Promise(function (res) {
      const t = setTimeout(done, ms);
      function done() { clearTimeout(t); T.waitTap = null; res(); }
      T.waitTap = done;
    });
  }

  // どこを押しても、何かが起きる: 文字送り中 → 全文 / 待ち → 次へ / 答えを選ぶところ → 水晶が小さくゆれる
  function tap() {
    if (T.typing && T.finish) { T.finish(); return; }
    if (T.waitTap) { T.waitTap(); return; }
    if (S && !S.done) { pulse(); SND.nudge(); NAT("nudged"); }
  }

  async function say(lines, cls) {
    for (const ln of [].concat(lines)) { await speak(ln, cls); await pause(); }
  }

  // 短いひとこと。読める長さだけ待って、自分で進む（押せば、すぐ進む）
  async function sayShort(text, cls, base) {
    await speak(text, cls || "soft");
    await beat((base || TU.echoMs) + plain(text).length * (TU.mojiYomuMs || 50));
  }

  // 読める記録: そのとき出ていたせりふ（はじめの20字）と、押したボタンの言葉。送ってよいと言われたときだけ、いっしょに送る（docs/32）。
  // はじめの札（年代・性別・体型）は、ここを通らないので、入らない
  let YOMERU = [];
  function yomu(kotae) { YOMERU.push([plain(T.full || "").slice(0, 20), String(kotae || "")]); }
  function choose(options, layout) {
    if (REPLAY.length) {
      const e = REPLAY[0];
      if (e.k === "c" && options[e.i]) { REPLAY.shift(); LOG.push(e); yomu(options[e.i].label); $("answers").innerHTML = ""; return Promise.resolve(options[e.i]); }
    }
    if (REPLAYING) replayOwari();
    return new Promise(function (res) {
      const box = $("answers");
      box.innerHTML = "";
      box.className = "answers" + (layout ? " " + layout : "");
      options.forEach(function (o) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn" + (o.cls ? " " + o.cls : "");
        if (o.icon) { b.innerHTML = o.icon; const sp = document.createElement("span"); sp.textContent = o.label; b.append(sp); b.classList.add("with-icon"); }
        else b.textContent = o.label;
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          if (T.typing && T.finish) T.finish();
          box.innerHTML = "";
          NAT("answered");
          logPush({ k: "c", i: options.indexOf(o) });
          yomu(o.label);
          if (o.tap) o.tap(); // 押したその場で動かすもの（スマホの共有の画面は、押したその場でないと開けない）
          res(o);
        });
        box.append(b);
      });
    });
  }

  // いくつも選べる問い（2026-12-10）。押すたびに、つく・消える。下の「これで」で決める。選んだものを、ならびで返す
  // 点のない答え（「とくにない」「ふつう」）は、ほかと一緒には選べない
  // naisho: 記録に入れない答え（月のものの問い）。戻るボタンのためには覚えるが、外へは送らない
  function chooseMulti(options, layout, okLabel, naisho) {
    if (REPLAY.length) {
      const e = REPLAY[0];
      if (e.k === "cm" && e.is.every(function (i) { return options[i]; })) { REPLAY.shift(); LOG.push(e); yomu(e.is.map(function (i) { return options[i].label; }).join("・")); $("answers").innerHTML = ""; return Promise.resolve(e.is.map(function (i) { return options[i]; })); }
    }
    if (REPLAYING) replayOwari();
    return new Promise(function (res) {
      const box = $("answers"), on = [], bs = [];
      const nai = function (o) { return !o.w || !Object.keys(o.w).length; };
      box.innerHTML = "";
      box.className = "answers multi" + (layout ? " " + layout : "");
      const ok = document.createElement("button");
      ok.type = "button";
      ok.className = "btn yes kimeru";
      ok.textContent = okLabel;
      ok.disabled = true;
      function draw() {
        bs.forEach(function (b, i) { const x = on.indexOf(options[i]) !== -1; b.classList.toggle("on", x); b.setAttribute("aria-pressed", x ? "true" : "false"); });
        ok.disabled = !on.length;
      }
      options.forEach(function (o) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn";
        b.textContent = o.label;
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          if (T.typing && T.finish) T.finish();
          const at = on.indexOf(o);
          if (at !== -1) on.splice(at, 1);
          else {
            if (nai(o) || (on[0] && nai(on[0]))) on.length = 0;
            on.push(o);
          }
          SND.maru();
          draw();
        });
        bs.push(b);
        box.append(b);
      });
      ok.addEventListener("click", function (e) {
        e.stopPropagation();
        if (!on.length) return;
        const picked = options.filter(function (o) { return on.indexOf(o) !== -1; });
        box.innerHTML = "";
        NAT("answered");
        logPush(naisho ? { k: "cm", is: picked.map(function (o) { return options.indexOf(o); }), x: 1 } : { k: "cm", is: picked.map(function (o) { return options.indexOf(o); }) });
        yomu(picked.map(function (o) { return o.label; }).join("・"));
        res(picked);
      });
      box.append(ok);
      draw();
    });
  }

  // ---------- 場面の動き ----------
  const scene = $("scene");
  const stage = $("stage");
  // 場面の名前ごとに、占い師の表情の絵を切りかえる（待つ / 見る / 当たり / 外れ）
  const FACE = { think: "miru", hit: "atari", miss: "hazure" };
  function fx(name) {
    scene.classList.remove("think", "hit", "miss", "stop", "hit-s", "hit-m", "hit-l", "flare");
    scene.dataset.face = FACE[name] || "matsu";
    NAT("face", name);
    if (name) { void scene.offsetWidth; scene.classList.add(name); }
  }
  function stamp(text, cls) {
    const s = $("stamp");
    s.className = "stamp" + (cls ? " " + cls : "");
    s.textContent = text;
    void s.offsetWidth;
    s.classList.add("show");
    clearTimeout(stamp.t);
    stamp.t = setTimeout(function () { s.classList.remove("show"); }, 1900); // 動きを弱めているときも、印が残らないように
  }
  function renderDots(el, marks, total) {
    el.innerHTML = "";
    for (let i = 0; i < Math.max(total, marks.length); i++) {
      const d = document.createElement("div");
      d.className = "dot" + (marks[i] ? " " + marks[i] : "") + (i === marks.length - 1 ? " pop" : "");
      el.append(d);
    }
  }

  // 水晶の澄みぐあい（0 くもり 〜 1 澄みきる）。数字は見せない。光と、くもりの濃さで見せる
  function setClear(v) {
    scene.style.setProperty("--clear", String(Math.max(0, Math.min(1, v))));
  }
  // 水晶から、輪がひとつ広がる
  function pulse() {
    const r = $("ring");
    r.classList.remove("go");
    void r.offsetWidth;
    r.classList.add("go");
  }
  // 水晶から、光の粒が飛ぶ
  function sparks(n) {
    if (CALM || FAST) return;
    const box = $("sparks");
    box.innerHTML = "";
    for (let i = 0; i < n; i++) {
      const s = document.createElement("i");
      s.style.setProperty("--a", Math.round(360 / n * i + Math.random() * 24) + "deg");
      s.style.setProperty("--d", Math.round(80 + Math.random() * 110) + "px");
      s.style.animationDelay = Math.round(Math.random() * 90) + "ms";
      box.append(s);
    }
    clearTimeout(sparks.t);
    sparks.t = setTimeout(function () { box.innerHTML = ""; }, 1400);
  }
  function quake() {
    if (CALM || FAST) return;
    stage.classList.remove("quake");
    void stage.offsetWidth;
    stage.classList.add("quake");
    clearTimeout(quake.t);
    quake.t = setTimeout(function () { stage.classList.remove("quake"); }, 700);
  }

  // 当たりの手応え: 一拍止める → 光・音・表情。size: s 小さな当て / m 体のしるし / l 悩み
  async function hitFx(size) {
    scene.classList.remove("think", "miss", "dim", "hit", "hit-s", "hit-m", "hit-l", "flare");
    scene.dataset.face = "atari";
    NAT("face", "hit");
    scene.classList.add("stop");
    SND.impact(size);
    await sleep(TU.tome[size] * (CALM ? 0.5 : 1));
    scene.classList.remove("stop");
    void scene.offsetWidth;
    scene.classList.add("hit", "hit-" + size);
    stamp("的中", size === "l" ? "big" : size === "s" ? "small" : "");
    if (size === "l") { SND.fanfare(); quake(); sparks(18); }
    else if (size === "m") sparks(7);
  }
  function missFx() {
    scene.classList.remove("dim");
    fx("miss");
    stamp("はずれ", "miss");
    SND.miss();
  }
  function someFx(text) {
    scene.classList.remove("dim");
    fx(null);
    pulse();
    if (text) stamp(text, "small");
    SND.some();
  }

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.classList.remove("show"); }, 1800);
  }

  // ---------- 占いの状態 ----------
  // 体質の一覧は、data.js の types から読む（数も名前も、ここには書かない。同じ点のときは、types に書いた順）
  const ORDER = Object.keys(D.types);
  // 体の当ての数（flow の ate の n の合計）。印の数は、これに悩みの当て（1〜3回）が足される
  const BODY = D.flow.reduce(function (n, st) { return n + (st.do === "ate" ? (st.n || 1) : st.do === "kagami" ? 1 : st.do === "meguri" ? 1 : st.do === "ichiran" ? 6 : 0); }, 0); // まぜた絵の一覧（mazeru）は、的中に数えない
  let S = null;

  function reset() {
    LOG = []; YOMERU = [];
    kujiHiku();
    delete scene.dataset.sumi;
    S = {
      scores: ORDER.reduce(function (o, t) { o[t] = 0; return o; }, {}),
      profile: {}, shita: {}, phase: "", done: false,
      asked: 0, askedNames: {}, answers: [],      // 問い
      usedGuess: {}, last: null, lastMiss: false, // 体の当て
      marks: [], bodyMarks: [], hitWords: [], guessMissCats: {},
      itta: [], // 今夜、なつめが言ったこと（結果の札に、〇×つきで出す）
      nayamiUsed: {}, nayamiMissCats: {}, nayamiTries: 0, // 悩みの当て
      nayami: "", nayamiCat: "", nayamiHow: "",   // nayamiHow: atari 当たり / chikai 近い / kiita 教えてもらった / ""
      told: "", toldLabel: "",
      type: null, act: "", rate: 0, lost: false,
      times: { start: performance.now(), firstGuess: 0, end: 0 }
    };
    scene.classList.remove("reveal", "vision", "dim", "manabu-on"); // 学ぶ場面の絵も、はじめに戻すときに消す
    hideHyou();
    stage.classList.remove("quake");
    fx(null);
    setClear(0);
    $("inBall").innerHTML = "";
    $("sparks").innerHTML = "";
    $("answers").innerHTML = "";
    $("sub").textContent = "";
    $("profile").hidden = true;
    setChip("");
    renderDots($("dots"), [], BODY + 1);
    $("dots").hidden = true;
  }

  function setChip(t) { $("chip").textContent = t; }
  // せりふの窓に、見本の図を出す（空の文字なら、しまう）
  function mihon(src) { const el = $("mihon"); if (src) el.src = src; el.hidden = !src; }

  // 点の高い順に並べた体質。同じ点なら、くじの順（2026-12-26。前は、いつも ORDER の順で、気虚が先になっていた）
  // くじは、はじめるたびに1回だけ引く。戻るボタンで開きなおしたときは、前のくじを使う（まぜた絵が、入れかわらないように）
  let KUJI = null, KUJI_MODORU = null;
  function kujiHiku() {
    const ok = KUJI_MODORU && ORDER.every(function (t) { return typeof KUJI_MODORU[t] === "number"; });
    if (ok) KUJI = KUJI_MODORU;
    else { KUJI = {}; shuffled(ORDER).forEach(function (t, i) { KUJI[t] = i; }); }
  }
  function ranked() {
    return ORDER.slice().sort(function (a, b) { return S.scores[b] - S.scores[a] || KUJI[a] - KUJI[b]; });
  }
  function top() { return ranked()[0]; }

  function addW(w) {
    Object.keys(w || {}).forEach(function (t) { if (t in S.scores) S.scores[t] += w[t]; });
  }

  function mainType(o) {
    let best = null;
    Object.keys(o.w).forEach(function (k) { if (best === null || o.w[k] > o.w[best]) best = k; });
    return best;
  }

  function shuffled(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function pickReply(kind) {
    const list = D.replies[kind];
    return list[S.marks.length % list.length];
  }

  function mark(kind, body) {
    S.marks.push(kind);
    if (body) S.bodyMarks.push(kind);
    $("dots").hidden = false;
    renderDots($("dots"), S.marks, BODY + 1);
  }

  // 札の答えは、1つのときも、いくつものとき（配列）もある。どれか1つでも入っていれば、当たり
  function hasAny(list, v) { return [].concat(v).some(function (x) { return list.indexOf(x) !== -1; }); }
  function matches(when) {
    return Object.keys(when).every(function (k) { return hasAny(when[k], S.profile[k]); });
  }

  const ANS3 = [{ label: "ある", v: "hit", cls: "yes" }, { label: "ときどき", v: "some" }, { label: "ない", v: "miss" }];
  const ANS_N = [{ label: "当たり", v: "hit", cls: "yes" }, { label: "近い", v: "some" }, { label: "はずれ", v: "miss" }];

  // ---------- はじめの札（年齢、性別、体型）。1枚の札の上で、押して選ぶ。当たりやすくするために、裏で使う ----------
  function askProfile(P0) {
    return new Promise(function (res) {
      const P = P0 || D.profile, picked = {};
      S.phase = "fuda";
      $("pfTitle").textContent = P.title;
      $("pfLead").textContent = P.lead;
      $("pfNote").textContent = (TU.okuru && TU.okuriSaki) ? D.oshieru.noteOkuru : P.note;
      const ok = $("pfOk");
      ok.textContent = P.ok;
      const rowsEl = $("pfRows");
      rowsEl.innerHTML = "";
      const rowEls = {};
      const card = $("pfCard"), sheet = $("profile");
      card.classList.remove("stamped", "go");
      sheet.classList.remove("busy");
      $("pfInJi").textContent = P.seal || "";
      $("pfIn").classList.toggle("naga", (P.seal || "").length > 1); // 2文字より長いはんこは、小さい字でたてに並べる

      function shown(row) {
        return !row.onlyIf || Object.keys(row.onlyIf).every(function (k) { return (picked[k] ? picked[k][0].v : S.profile[k]) === row.onlyIf[k]; });
      }
      function clearRow(id) {
        delete picked[id];
        rowEls[id].classList.remove("picked");
        rowEls[id].querySelectorAll(".pf-chip").forEach(function (x) { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); });
      }
      function refresh() {
        let done = true;
        P.rows.forEach(function (row) {
          const vis = shown(row);
          rowEls[row.id].hidden = !vis;
          if (!vis) clearRow(row.id);
          else if (!picked[row.id]) done = false;
        });
        ok.disabled = !done;
      }

      P.rows.forEach(function (row) {
        const wrap = document.createElement("div");
        wrap.className = "pf-row";
        const lab = document.createElement("div");
        lab.className = "pf-label";
        lab.textContent = row.label;
        const chips = document.createElement("div");
        chips.className = "pf-chips" + (row.options[0].img || row.options[0].icon ? " icons" : "");
        row.options.forEach(function (o) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "pf-chip";
          if (o.img || o.icon) {
            if (o.img) { const im = document.createElement("img"); im.src = o.img; im.alt = ""; b.append(im); }
            else b.innerHTML = o.icon;
            const sp = document.createElement("span"); sp.textContent = o.label; b.append(sp);
          }
          else b.textContent = o.label.replace(/｜/g, "\n"); // 「｜」は、そこで行を折る印（画面には出ない）
          if (o.label.length >= 6) b.classList.add("long");
          b.setAttribute("aria-pressed", "false");
          b.addEventListener("click", function () {
            if (sheet.classList.contains("busy")) return;
            // いくつも選べる札: 押すたびに、丸がついたり消えたりする。「ふつう」「とくにない」は、ほかと一緒には選べない
            const naiO = function (x) { return !x.w && !x.wIf; };
            if (P.multi && !naiO(o) && picked[row.id] && !naiO(picked[row.id][0])) {
              const at = picked[row.id].indexOf(o);
              if (at !== -1) picked[row.id].splice(at, 1); else picked[row.id].push(o);
              const on = at === -1;
              b.classList.toggle("on", on);
              b.setAttribute("aria-pressed", on ? "true" : "false");
              if (!picked[row.id].length) clearRow(row.id);
            } else {
              const onaji = P.multi && picked[row.id] && picked[row.id].length === 1 && picked[row.id][0] === o;
              clearRow(row.id);
              if (!onaji) {
                picked[row.id] = [o];
                wrap.classList.add("picked");
                b.classList.add("on");
                b.setAttribute("aria-pressed", "true");
              }
            }
            SND.maru();
            refresh();
          });
          chips.append(b);
        });
        wrap.append(lab, chips);
        rowsEl.append(wrap);
        rowEls[row.id] = wrap;
      });
      refresh();

      ok.onclick = async function () {
        if (ok.disabled || sheet.classList.contains("busy")) return;
        sheet.classList.add("busy");
        P.rows.forEach(function (row) {
          const os = picked[row.id] || [];
          S.profile[row.id] = P.multi ? os.map(function (o) { return o.v; }) : (os[0] ? os[0].v : "");
          os.forEach(function (o) { if (o.w) addW(o.w); });
        });
        // wIf: はじめの札の答えが合う人にだけ足す点（「冷えのぼせ」は、年齢と月のもので、読み方が変わる）
        P.rows.forEach(function (row) {
          (picked[row.id] || []).forEach(function (o) {
            if (o.wIf) o.wIf.forEach(function (c) { if (matches(c.when)) addW(c.w); });
          });
        });
        logPush({ k: "p", picks: P.rows.reduce(function (m, row) { if (picked[row.id]) m[row.id] = picked[row.id].map(function (o) { return row.options.indexOf(o); }); return m; }, {}) });
        rec("札", P.title + "｜" + P.rows.filter(function (row) { return picked[row.id]; }).map(function (row) { return row.label + ": " + picked[row.id].map(function (o) { return o.label.replace(/｜/g, ""); }).join("・"); }).join(" / "));
        if (S.profile.sex === "m") S.profile.tsuki = "nai";
        // わたす: なつめのはんこが落ちる → 一拍 → 札が水晶に吸いこまれる → 水晶が返事をする
        if (!FAST) {
          sheet.scrollTop = 0;
          card.classList.add("stamped");
          await sleep(150);
          SND.thump(0.2); quake();
          await sleep(CALM ? 500 : 620);
          if (!CALM) {
            const a = card.getBoundingClientRect(), o = $("orb").getBoundingClientRect();
            card.style.setProperty("--fx", Math.round(o.left + o.width / 2 - (a.left + a.width / 2)) + "px");
            card.style.setProperty("--fy", Math.round(o.top + o.height / 2 - (a.top + a.height / 2)) + "px");
            card.classList.add("go");
            SND.suu();
            await sleep(600);
          }
        }
        sheet.hidden = true;
        sheet.classList.remove("busy");
        card.classList.remove("stamped", "go");
        pulse();
        SND.some();
        res();
      };
      $("profile").hidden = false;
      $("profile").scrollTop = 0;
      // 早送り: 覚えた丸をつけて、そのままわたす
      if (REPLAY.length && REPLAY[0].k === "p") {
        const e = REPLAY.shift();
        P.rows.forEach(function (row) {
          const i = e.picks[row.id];
          if (i != null && !rowEls[row.id].hidden) [].concat(i).forEach(function (n) { rowEls[row.id].querySelectorAll(".pf-chip")[n].click(); });
        });
        if (!ok.disabled) ok.onclick();
        else replayOwari();
      } else if (REPLAYING) replayOwari();
    });
  }

  // ---------- 問い ----------
  // ひとつ聞く。答えたら、必ず水晶と音が返る。返しのひとことがある答えには、なつめが返す
  async function askScene(sc) {
    S.phase = "toi";
    fx(null);
    scene.classList.add("vision");
    setChip(sc.chip != null ? sc.chip : "水晶の中　" + sc.time);
    await speak(sc.text);
    const o = await choose(shuffled(sc.options));
    addW(o.w);
    S.answers.push({ sc: sc, o: o });
    rec("問い", sc.name + ": " + o.label);
    S.askedNames[sc.name] = true;
    S.asked++;
    setClear(S.asked / TU.suishoToi);
    pulse();
    SND.answer(S.asked);
    if (o.echo) await sayShort(o.echo);
    else await sleep(160);
  }

  // 「夏の一日」の場面を、上から順に
  function nextScene() {
    return D.scenes.filter(function (sc) { return !S.askedNames[sc.name]; })[0] || null;
  }

  // その問いが、体質 a と b をどれだけ見分けられるか。a に寄る答えと、b に寄る答えの、両方があるものだけ
  function separation(sc, a, b) {
    let da = 0, db = 0;
    sc.options.forEach(function (o) {
      const wa = o.w[a] || 0, wb = o.w[b] || 0;
      da = Math.max(da, wa - wb);
      db = Math.max(db, wb - wa);
    });
    return da > 0 && db > 0 ? da + db + (sc.src === "draft" ? 0 : 0.25) : 0; // 同じなら、下書きでないほうを先に
  }

  // 手持ち（場面のあまり＋足した問い）から、いまの上位2つの体質を、いちばん見分けやすい問いを選ぶ
  function pickQuestion() {
    const r = ranked(), a = r[0], b = r[1];
    const pool = D.scenes.concat(D.extra || []).filter(function (sc) { return !S.askedNames[sc.name]; });
    let best = null, bestV = -1;
    pool.forEach(function (sc) { const v = separation(sc, a, b); if (v > bestV) { best = sc; bestV = v; } });
    return best;
  }

  // ---------- 体のしるしを当てる ----------
  // big が true のものは、体のしるしを2つ当てる段（size m）で先に使う。鏡がいるもの（check）は、あとまわし
  function nextGuess(t, wantBig, koko) {
    let best = null, bestR = 9;
    D.types[t].guesses.forEach(function (g, i) {
      if (S.usedGuess[t + i] || (g.when && !matches(g.when))) return;
      if (koko != null && !!g.koko !== koko) return; // koko: true ここだけの話だけ / false 体のしるしだけ
      const r = g.check ? 2 : (!!g.big === wantBig ? 0 : 1);
      if (r < bestR) { best = { g: g, key: t + i }; bestR = r; }
    });
    return best;
  }

  async function guessOne(size, lead, koko) {
    const t = top();
    if (S.last && t !== S.last && S.lastMiss) { fx(null); await speak(D.replies.switched, "soft"); await pause(); }
    S.last = t;
    for (;;) {
      const c = nextGuess(t, size !== "s", koko);
      if (!c) return;
      S.usedGuess[c.key] = true;
      const g = c.g;
      S.phase = "ate";
      fx("think");
      if (lead) { await speak(D.guessLead, "soft"); await beat(700); }
      else { await speak("……", "think"); await beat(450); }
      lead = false;
      if (!S.times.firstGuess) S.times.firstGuess = performance.now();
      await speak(g.text, "guess");
      const opts = g.check ? ANS3.concat([{ label: "いまは見られない", v: "skip", cls: "quiet" }]) : ANS3;
      const a = await choose(opts, "three");
      if (a.v === "skip") { fx(null); pulse(); SND.nudge(); await sayShort(D.replies.skip); continue; }
      S.scores[t] += a.v === "hit" ? TU.ten.atari : a.v === "some" ? TU.ten.tokidoki : TU.ten.hazure;
      S.lastMiss = a.v === "miss";
      rec("当て", D.types[t].term + "「" + g.text + "」→ " + (a.v === "hit" ? "ある" : a.v === "some" ? "ときどき" : "ない"));
      if (a.v === "miss" && g.cat) S.guessMissCats[g.cat] = true;
      if (a.v !== "miss" && g.word) S.hitWords.push({ t: t, word: g.word, text: g.text, big: !!g.big, cat: g.cat || "" });
      S.itta.push({ text: g.text.replace(/。$/, ""), ok: a.v });
      if (a.v === "hit") {
        await hitFx(size);
        mark("hit", true);
        await sayShort(pickReply("hit"), "soft", TU.atariMs);
      } else if (a.v === "some") {
        someFx();
        mark("some", true);
        await sayShort(pickReply("some"), "soft", TU.atariMs - 300);
      } else {
        // 外れは短く。なつめが照れて、すぐ次へ
        missFx();
        mark("miss", true);
        await speak(pickReply("miss"), "soft");
        await beat(TU.hazureMs - 300);
      }
      fx(null);
      return a.v;
    }
  }

  // ---------- 心に決めた悩みを当てる（山場） ----------
  // 次に言う悩み。いまの上位の体質の手持ちから。はじめの札に合うものを先に。もう外れた種類は言わない。
  // 体のしるしで「はずれ」だった種類は、あとまわし
  function nextNayami() {
    const r = ranked();
    for (let k = 0; k < r.length; k++) {
      const t = r[k];
      const list = D.types[t].nayami.filter(function (n) {
        return !S.nayamiUsed[t + n.short] && !S.nayamiMissCats[n.cat] && (!n.when || matches(n.when));
      });
      if (!list.length) continue;
      const rank = function (n) { return (n.saki && n.when ? 0 : 1) + (S.guessMissCats[n.cat] ? 2 : 0); };
      let best = list[0];
      list.forEach(function (n) { if (rank(n) < rank(best)) best = n; });
      return { t: t, n: best };
    }
    return null;
  }

  async function guessNayami() {
    S.phase = "nayami";
    fx(null);
    if (D.nayamiIntro && D.nayamiIntro.length) await say(D.nayamiIntro, "soft");
    let lastT = null;
    for (let i = 0; i < TU.nayamiKai; i++) {
      const c = nextNayami();
      if (!c) break;
      if (lastT && c.t !== lastT) await sayShort(D.nayamiSwitched);
      lastT = c.t;
      S.nayamiUsed[c.t + c.n.short] = true;
      S.nayamiTries = i + 1;

      // ためる: 水晶を暗くして、ゆっくり。音は引く
      S.phase = "nayami-tame";
      fx("think");
      scene.classList.add("dim");
      const stopDrone = SND.drone();
      await speak(D.nayamiTame[Math.min(i, D.nayamiTame.length - 1)], "tame", { ms: i === 0 ? TU.tameMojiMs : TU.tameMojiMs * 0.6, quiet: true });
      await beat(i === 0 ? TU.tameMs : TU.tameMs * 0.5);
      stopDrone();

      // 一気に: 肝心の言葉は、一度に出す
      scene.classList.remove("dim");
      scene.classList.add("flare");
      pulse();
      SND.pop();
      S.phase = "nayami";
      await speak(D.nayamiAsk.replace("〈悩み〉", c.n.key), "key", { instant: true, sub: c.n.detail });
      const a = await choose(ANS_N, "three");

      if (a.v === "hit") {
        S.scores[c.t] += TU.ten.nayamiAtari;
        S.nayami = c.n.short; S.nayamiCat = c.n.cat; S.nayamiHow = "atari";
        await hitFx("l");
        mark("hit");
        await speak(D.nayamiHit[0], "guess");
        await beat(TU.atariMs + 500);
        await speak(D.nayamiHit[1], "soft");
        await pause();
        fx(null);
        return;
      }
      if (a.v === "some") {
        S.scores[c.t] += TU.ten.tokidoki;
        S.nayami = c.n.short; S.nayamiCat = c.n.cat; S.nayamiHow = "chikai";
        someFx("近い");
        mark("some");
        await speak(D.nayamiSome, "soft");
        await pause();
        return;
      }
      // 外れ: 短く。問いをひとつ足して、もう一度
      S.scores[c.t] += TU.ten.nayamiHazure;
      S.nayamiMissCats[c.n.cat] = true;
      missFx();
      mark("miss");
      await speak(D.nayamiMiss[Math.min(i, D.nayamiMiss.length - 1)], "soft");
      await beat(TU.hazureMs - 400);
      if (i === TU.nayamiKai - 1) break;
      const sc = pickQuestion();
      if (!sc) continue;
      fx(null);
      await sayShort(D.nayamiMore, "soft", 500);
      await askScene(sc);
      setChip("");
      scene.classList.remove("vision");
    }

    // 3回外した: 負けを認めて、教えてもらう
    S.phase = "oshiete";
    const O = D.oshiete;
    scene.dataset.face = "hazure"; NAT("face", "miss");
    await speak(O.lose, "soft");
    await pause();
    fx(null);
    await speak(O.ask, "soft");
    const cats = O.cats.filter(function (c) { return !c.notIf || !matches(c.notIf); });
    const picked = await choose(cats, "cats");
    S.told = picked.id;
    S.toldLabel = picked.label;
    if (picked.id !== "iwanai" && picked.id !== "hoka") S.nayamiHow = "kiita";
    pulse();
    SND.some();
    await speak(picked.id === "iwanai" ? O.iwanai : picked.id === "hoka" ? O.hoka : O.got.replace("〈悩み〉", picked.label), "soft");
    await pause();
  }

  // ---------- 鍋を明かす ----------
  async function showNabe() {
    S.phase = "nabe";
    S.type = top();
    const TY = D.types[S.type];
    fx("think");
    await speak("……", "think");
    await beat(700);
    scene.classList.remove("think"); // 目をとじたまま、水晶の中に鍋が見えてくる
    $("inBall").innerHTML = potSVG(S.type);
    setClear(1);
    scene.classList.add("reveal");
    SND.reveal();
    await speak(D.seen, "guess");
    await pause();
    fx(null);

    // 当たったものだけを並べて、「根はひとつ」と言う
    const link = TY.link || {};
    const nCat = S.nayamiHow === "kiita" ? S.told : S.nayamiCat; // 悩みと同じ種類のしるしは、二重に言わない
    const words = S.hitWords.filter(function (h) { return h.t === S.type && !(nCat && h.cat === nCat); })
      .sort(function (x, y) { return (y.big ? 1 : 0) - (x.big ? 1 : 0); }) // 強いしるしを先に
      .slice(0, 2).map(function (h) { return h.word; });
    if (S.nayamiHow === "atari" || S.nayamiHow === "chikai") words.push(S.nayami);
    else if (S.nayamiHow === "kiita" && link[S.told]) words.push(S.toldLabel);
    await speak(words.length >= 2 ? D.rootLead.replace("〈しるし〉", words.map(function (w) { return w + "も"; }).join("、")) : D.rootLeadFew);
    await pause();
    await say(TY.root);

    // 悩みと、この鍋のつながり。つながらないものは、正直に「読めません」と言う
    if ((S.nayamiHow === "atari" || S.nayamiHow === "chikai") && link[S.nayamiCat]) {
      await speak(link[S.nayamiCat]);
      await pause();
    } else if (S.nayamiHow === "kiita") {
      S.linked = !!link[S.told];
      await speak(D.oshiete.linkLead.replace("〈悩み〉", S.toldLabel), "soft");
      await beat(900);
      await speak(link[S.told] || D.oshiete.linkNone);
      await pause();
    }
    await say([TY.reframe].concat(D.praise), "soft");
  }

  // ---------- 体質を、中医学のことばと、2つの表で明かす（鍋のたとえのかわり。data.js の types の shou） ----------
  // 遊ぶ人が今夜「そうだ」と教えてくれたことか（札の答え、舌の答え、当たった体のしるし）
  function oshieta(ate) {
    if (!ate) return false;
    const some = function (o, have) { return Object.keys(o || {}).some(function (k) { return hasAny(o[k], have[k]); }); };
    return some(ate.fuda, S.profile) || some(ate.shita, S.shita) ||
      (ate.word || []).some(function (w) { return S.hitWords.some(function (h) { return h.word === w; }); });
  }
  // 表を出す。朱の丸をつけた数を返す
  function showHyou(H) {
    $("hyTitle").textContent = H.title;
    const grid = $("hyGrid");
    grid.innerHTML = "";
    let n = 0;
    // when のあるますは、はじめの札が合う人にだけ出す（月のものがある人だけ、など）。合うますを、上から6つ
    H.rows.filter(function (r) { return !r.when || matches(r.when); }).slice(0, 6).forEach(function (r) {
      const cell = document.createElement("figure");
      cell.className = "hy-cell";
      if (oshieta(r.ate)) { cell.classList.add("maru"); n++; }
      const pic = document.createElement("div");
      pic.className = "hy-pic";
      // 絵がまだないますは、字だけの札にする（気虚と血虚。絵は、あとで足す）
      if (r.img) { const im = document.createElement("img"); im.src = r.img; im.alt = ""; pic.append(im); }
      else { cell.classList.add("moji"); const ji = document.createElement("span"); ji.textContent = r.ji || ""; pic.append(ji); }
      const cap = document.createElement("figcaption"); cap.textContent = r.label.replace(/｜/g, "​"); // 「｜」は、行を折ってよい所の印
      cell.append(pic, cap);
      grid.append(cell);
    });
    $("hyou").hidden = false;
    scene.classList.add("hyou-on");
    SND.pop();
    return n;
  }
  // 言い当てたことの札（表のかわり。2026-11-27）。今夜「ある／ときどき」と答えた当てに、朱の丸
  async function showAtari() {
    const F = D.atariFuda || {}, TY = D.types[S.type];
    const hits = S.hitWords.filter(function (h) { return h.t === S.type; }).map(function (h) { return h.text; });
    $("hyTitle").textContent = TY.term;
    const grid = $("hyGrid");
    grid.innerHTML = "";
    grid.classList.add("list");
    const ul = document.createElement("ul");
    hits.forEach(function (x) { const li = document.createElement("li"); li.textContent = x; ul.append(li); });
    if (!hits.length) { const li = document.createElement("li"); li.className = "nashi"; li.textContent = F.none || ""; ul.append(li); }
    grid.append(ul);
    $("hyou").hidden = false;
    scene.classList.add("hyou-on");
    SND.pop();
    if (hits.length && F.lead) { await speak(F.lead, "soft"); }
    await pause();
    hideHyou();
    grid.classList.remove("list");
  }
  // 全体像のカード（絵・呼び名・3行）を、札に出す。title は、札の題
  function drawHitori(t, title) {
    const TY = D.types[t];
    $("hyTitle").textContent = title;
    const grid = $("hyGrid");
    grid.innerHTML = "";
    grid.classList.add("hitori");
    const im = document.createElement("img"); im.src = TY.cardImg; im.alt = "";
    const na = document.createElement("h3"); na.textContent = TY.na.replace(/｜/g, "");
    const ul = document.createElement("ul");
    (TY.card || []).forEach(function (x) { const li = document.createElement("li"); li.textContent = x; ul.append(li); });
    grid.append(im, na, ul);
    $("hyou").hidden = false;
    scene.classList.add("hyou-on");
    SND.pop();
  }
  // 名前を明かすときに、全体像のカードを1枚見せる（えらばせない）
  async function showCardAto() {
    drawHitori(S.type, D.types[S.type].term);
    await speak((D.cardAto || {}).line || "", "soft");
    await pause();
    hideHyou();
    $("hyGrid").classList.remove("hitori");
  }
  function hideHyou() { $("hyou").hidden = true; scene.classList.remove("hyou-on"); }
  // 札が、置ける場所より高くなったら、絵を小さくして、おさめる（2026-12-01）。
  // 札を置ける場所の高さは、スマホの大きさ、ブラウザのバー、下のせりふの行数とボタンの数、字の大きさの設定で変わる。
  // 入りきらないと、札の中で下が切れて、字が、わく線の外に出て見える。だから、出すたびに測って合わせる。どの札にも、きく
  function hyouAwase() {
    const hy = $("hyou"), card = hy.querySelector(".hy-card"), g = $("hyGrid");
    card.style.removeProperty("--hy-e");
    if (hy.hidden) return;
    const pics = [].slice.call(g.querySelectorAll(".hy-pic, .hy-grid.hitori > img"));
    if (!pics.length) return;
    const dan = pics.map(function (p) { return p.offsetTop; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).length; // 絵が、何段あるか
    for (let k = 0; k < 3; k++) { // 絵が小さくなると、字の折れ方が変わることがあるので、少しくり返す
      const over = card.scrollHeight - hy.clientHeight;
      if (over <= 0) break;
      const ima = pics[0].offsetHeight, tsugi = Math.max(34, Math.floor(ima - over / dan - 1));
      if (tsugi >= ima) break;
      card.style.setProperty("--hy-e", tsugi + "px");
    }
  }
  (function () {
    const hy = $("hyou");
    if (window.MutationObserver) new MutationObserver(hyouAwase).observe(hy, { attributes: true, attributeFilter: ["hidden", "class"], childList: true, characterData: true, subtree: true });
    if (window.ResizeObserver) new ResizeObserver(hyouAwase).observe(hy); // 下のせりふのわくが高くなって、置ける場所がせまくなったとき
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(hyouAwase); // 字の形があとから届いて、行の高さが変わったとき
  })();

  async function showShou() {
    S.phase = "shou";
    const Z = D.types[S.type].shou;
    fx("think");
    await speak("……", "think");
    await beat(700);
    scene.classList.remove("think"); // 目をとじたまま、水晶の中に、体質の名前が見えてくる
    // 水晶の中に体質の名前の字を出すのは、やめた（2026-11-29。ユーザー: いらない）。tune.suishoJi を true にすると、また出る
    if (TU.suishoJi) { $("inBall").innerHTML = "<span class=\"in-ji\"></span>"; $("inBall").firstChild.textContent = Z.ji || ""; }
    setClear(1);
    scene.classList.add("reveal");
    SND.reveal();
    await speak(D.seen, "guess");
    await pause();
    fx(null);
    await say(Z.setsumei);
    if (TU.hyou === false && !S.ichiran) await showAtari();
    if (TU.cardAto && D.types[S.type].card) await showCardAto();
    for (const H of (TU.hyou === false ? [] : [Z.tokuchou, Z.fuchou])) {
      if (!H) continue;
      await speak(H.mae, "soft");
      await beat(900);
      const n = showHyou(H);
      await pause();
      if (n && D.hyouMaru) { await speak(D.hyouMaru, "soft"); await pause(); }
      await say(H.lines);
      hideHyou();
    }
    await say([Z.reframe].concat(D.praise), "soft");
  }

  // 場面の種明かし: その人の体質に結びついた答えを、いくつか取りあげる
  async function taneakashi() {
    S.phase = "tane";
    const hits = S.answers
      .filter(function (a) { return mainType(a.o) === S.type; })
      .sort(function (a, b) { return b.o.w[S.type] - a.o.w[S.type]; })
      // 舌の答えは点が大きいので、種明かしが舌ばかりにならないように、舌は1つまで
      .filter(function (a) { if (!a.sc.shita) return true; if (taneakashi.shita) return false; taneakashi.shita = true; return true; })
      .slice(0, TU.taneKazu);
    taneakashi.shita = false;
    if (hits.length) {
      await speak(D.tanehead, "soft");
      await pause();
      for (const a of hits) {
        await speak("「" + a.sc.name + "」で、あなたは、" + a.o.tell + "ね。" + D.taneTail.replace("〈EYE〉", a.sc.eye));
        await pause();
      }
    }
    await speak(D.taneClose, "soft");
    await pause();
  }

  // 暮らしの一手
  async function youjou() {
    S.phase = "youjou";
    const TY = D.types[S.type];
    await speak(D.pickPrompt);
    const picks = TY.picks.map(function (p) { return { label: p.label, act: p.act }; }).concat([{ label: D.pickNone, act: "", cls: "quiet" }]);
    const p = await choose(picks);
    pulse();
    SND.answer(6);
    S.act = p.act || TY.fallback;
    await speak(p.act ? D.afterPick : D.afterNone, "soft");
    await pause();
    await speak(S.act + (D.actTail || "。"), "guess");
    await pause();
  }

  // ---------- 流れ（data.js の flow を、上から順に） ----------
  const STEP = {
    kokoro: async function () {
      S.phase = "kokoro";
      const K = D.kokoro;
      await say(K.lines.slice(0, -1), "soft");
      await speak(K.lines[K.lines.length - 1], "soft");
      await choose([{ label: K.button, cls: "yes" }]);
      S.kokoro = true;
      pulse();
      SND.some();
      if (K.after) await sayShort(K.after, "soft", 700);
    },
    hajime: async function () {
      S.phase = "hajime";
      await say(D.introScenes, "soft");
    },
    // 舌を見る。遊ぶ人が鏡で見て、近い図を押す（色 → 形 → 苔）。見られない人は、とばせる
    shita: async function () {
      const Z = D.shita;
      S.phase = "shita";
      fx(null);
      await say(Z.lines.slice(0, -1), "soft");
      await speak(Z.lines[Z.lines.length - 1], "soft");
      const go = await choose([{ label: Z.button, cls: "yes", v: "go" }, { label: Z.skip, cls: "quiet", v: "skip" }]);
      if (go.v === "skip") {
        S.asked += Z.rows.length;
        setClear(S.asked / TU.suishoToi);
        await sayShort(Z.skipLine, "soft");
        return;
      }
      for (const row of Z.rows) {
        setChip(Z.chip + "　" + row.label);
        await speak(row.ask);
        const opts = row.options.map(function (o) {
          return o.img ? { label: o.label, icon: "<img src=\"" + o.img + "\" alt=\"\">", o: o } : { label: o.label, o: o };
        });
        opts.push({ label: Z.unknown, cls: "quiet", o: null });
        const c = await choose(opts, row.options[0].img ? "zu zu" + row.options.length : "two");
        S.asked++;
        setClear(S.asked / TU.suishoToi);
        pulse();
        SND.answer(S.asked);
        if (c.o) {
          addW(c.o.w);
          S.shita[row.id] = c.o.v;
          rec("舌", row.label + ": " + c.o.label);
          shirushi("shita_" + row.label, c.o.label);
          // 種明かしで取りあげられるように、場面の答えと同じ形で覚えておく
          if (c.o.tell) S.answers.push({ sc: { name: row.name, eye: c.o.eye || row.eye, shita: true }, o: c.o });
        }
        await sleep(160);
      }
      setChip("");
      if (Z.after) { await speak(Z.after, "soft"); await pause(); }
    },
    // 鏡で答え合わせ（山場）。なつめが先に言い、遊ぶ人が鏡で自分の舌を見て、確かめる
    kagami: async function (st, tt) {
      const K = D.kagami, t = tt || top();
      let c = null;
      D.types[t].guesses.forEach(function (g, i) { if (!c && g.check && !S.usedGuess[t + i]) c = { g: g, key: t + i }; });
      // 鏡で確かめるしるしが、まだない体質（いまは気滞）は、ふつうの当てを1つ
      if (!c) return await guessOne("m", !tt);
      S.phase = "kagami";
      fx(null);
      await say(K.lines.slice(0, -1), "soft");
      await speak(K.lines[K.lines.length - 1], "soft");
      const go = await choose([{ label: K.button, cls: "yes", v: "go" }, { label: K.skip, cls: "quiet", v: "skip" }]);
      if (go.v === "skip") { await sayShort(K.skipLine, "soft"); return tt ? await guessOne("m", false) : undefined; }
      S.usedGuess[c.key] = true;
      S.last = t;
      const g = c.g;
      fx("think");
      await speak(K.lead, "soft");
      await beat(900);
      mihon(g.img);
      await speak(g.text, "guess");
      const a = await choose([
        { label: K.ans.hit, v: "hit", cls: "yes" }, { label: K.ans.some, v: "some" }, { label: K.ans.miss, v: "miss" }
      ]);
      mihon("");
      S.scores[t] += a.v === "hit" ? TU.ten.atari : a.v === "some" ? TU.ten.tokidoki : TU.ten.hazure;
      S.lastMiss = a.v === "miss";
      rec("当て", D.types[t].term + "「" + g.text + "」→ " + (a.v === "hit" ? "ある" : a.v === "some" ? "ときどき" : "ない"));
      if (a.v !== "miss" && g.word) S.hitWords.push({ t: t, word: g.word, big: true, cat: g.cat || "" });
      if (a.v === "hit") {
        await hitFx("l");
        mark("hit", true);
        await say(K.hit, "soft");
      } else if (a.v === "some") {
        someFx();
        mark("some", true);
        await speak(K.some, "soft");
        await pause();
      } else {
        missFx();
        mark("miss", true);
        await say(K.miss, "soft");
      }
      fx(null);
      return a.v;
    },
    // 輪。問い → しるしを1つ言う →「ある」なら体で確かめる →「ある」なら決まり。「ない」なら、問いを足して、もう一度
    meguri: async function (st) {
      const M = D.meguri, kai = st.kai || 4;
      for (let r = 0; r < kai; r++) {
        if (r > 0) { fx(null); await sayShort(M.more[(r - 1) % M.more.length], "soft", 500); }
        const n = r === 0 ? (st.hajime == null ? 2 : st.hajime) : (st.tsugi == null ? 2 : st.tsugi);
        for (let i = 0; i < n; i++) {
          const sc = r === 0 ? nextScene() : (pickQuestion() || nextScene());
          if (!sc) break;
          await askScene(sc);
        }
        setChip("");
        scene.classList.remove("vision");
        const t = top();
        if (!(S.last && t !== S.last && S.lastMiss)) { await speak(r === 0 ? M.first : M.again[(r - 1) % M.again.length], "soft"); await pause(); }
        const a1 = await guessOne("m", false);
        if (!a1 || a1 === "miss") continue;
        await speak(M.deeper, "soft");
        await pause();
        const a2 = st.kagami === false ? await guessOne("m", false) : await STEP.kagami(null, t);
        if (!a2 || a2 === "miss") continue;
        await speak(M.kimari, "soft");
        await pause();
        return;
      }
      S.phase = "make";
      rec("負け", "決まらなかった");
      scene.dataset.face = "hazure";
      await say(D.lose, "soft");
      return "lose";
    },
    // 鍋を明かしたあと、この鍋の人に出やすいことと、食べものを言う（data.js に書いていない体質は、とばす）
    deyasui: async function () {
      const TY = D.types[S.type];
      if (TY.deyasui) { await speak(D.deyasuiLead, "soft"); await pause(); await speak(TY.deyasui); await pause(); }
    },
    shoku: async function () {
      const TY = D.types[S.type];
      if (TY.shoku) { await speak(D.shokuLead, "soft"); await pause(); await speak(TY.shoku); await pause(); }
    },
    // 漢方薬の名前（2026-12-02。ためし）。聞いて、「知りたい」人にだけ、名前の札を見せる。すすめない（せりふは data.js の kanpou）
    kanpou: async function () {
      const K = D.kanpou, TY = D.types[S.type], list = TY.kanpou;
      if (!K || !list || !list.length) return;
      S.phase = "kanpou";
      const shou = (TY.shou && TY.shou.ji) || TY.term;
      const ire = function (x) { return x.replace(/〈SHOU〉/g, shou); };
      await speak(K.ask, "soft");
      const c = await choose([{ label: K.yes, cls: "yes", v: "yes" }, { label: K.no, cls: "quiet", v: "no" }]);
      if (c.v === "no") { await sayShort(K.noLine, "soft"); return; }
      S.kanpouMita = true; // 「だれかに送る」の画面に、漢方の名前の札（自分用）を保存するボタンを出す
      $("hyTitle").textContent = ire(K.title);
      const grid = $("hyGrid");
      grid.innerHTML = "";
      grid.classList.add("kusuri");
      const ul = document.createElement("ul");
      list.forEach(function (k) {
        const li = document.createElement("li");
        const na = document.createElement("b"); na.textContent = k.na;
        const yomi = document.createElement("small"); yomi.textContent = "（" + k.yomi + "）";
        const hito = document.createElement("span"); hito.textContent = k.hito;
        li.append(na, yomi, hito);
        ul.append(li);
      });
      const note = document.createElement("p"); note.textContent = K.note;
      grid.append(ul, note);
      $("hyou").hidden = false;
      scene.classList.add("hyou-on");
      SND.pop();
      kpKoushin(); // 保存する札を、話しているあいだに作っておく（押したその場で保存できるように）
      await say([ire(K.lead)].concat(K.ato.map(ire)), "soft");
      // 2026-12-22: 札が出ているその場で、保存できるようにした（送る画面のいちばん下のボタンは、スマホでは下にずらさないと見えなかった）
      if (K.hozonAsk) {
        await speak(K.hozonAsk, "soft");
        let kekka = null;
        const h = await choose([{ label: K.hozonYes, cls: "yes", v: "hozon", tap: function () { kekka = eHozon(KP.blob, KP.url, "natsume-kanpou.jpg"); } }, { label: K.hozonNo, cls: "quiet", v: "no" }]);
        if (h.v === "hozon" && kekka) { // 「戻る」の早送りでは、tap は動かないので、保存しなおさない
          if (kekka.mada) { if (KP.machi) await KP.machi; kekka = KP.blob ? { machi: eMiseru(KP.blob) } : null; } // 札がまだできていなかったときは、絵を出して、長押しで保存してもらう
          if (kekka && kekka.machi) await kekka.machi; // 共有の画面や、絵を出した画面を、とじるまで待つ
          if (kekka && kekka.dl) await sayShort(K.hozonDone, "soft");
        }
      }
      hideHyou();
      grid.classList.remove("kusuri");
    },
    // 短い問いを、1つずつ（data.js の toi）。答えるたびに、水晶が澄む
    toi: async function () {
      S.phase = "toi";
      fx(null);
      if (D.toiMae) { await speak(D.toiMae, "soft"); await pause(); }
      for (const q of D.toi) {
        await speak(q.text);
        const os = await chooseMulti(q.options, "two", D.toiOk);
        os.forEach(function (o) {
          addW(o.w);
          if (o.tell) S.answers.push({ sc: { name: q.name, eye: o.eye || q.eye }, o: o });
        });
        S.asked++;
        setClear(S.asked / TU.suishoToi);
        pulse();
        SND.answer(S.asked);
        rec("問い", q.name + ": " + os.map(function (o) { return o.label; }).join("・"));
        shirushi("toi_" + q.name, os.map(function (o) { return o.label; }));
        await sleep(160);
      }
      // 月のものの問い（data.js の toiOnna）。はじめの札で、月のものが「ある」と答えた人にだけ聞く。
      // この答えは、しるし（Clarity・フォーム）にも、押したものの記録にも、入れない
      const TO = D.toiOnna;
      if (TO && matches(TO.when)) {
        await say(TO.mae, "soft");
        for (const q of TO.toi) {
          await speak(q.text);
          const os = await chooseMulti(q.options, "two", D.toiOk, true);
          os.forEach(function (o) {
            addW(o.w);
            if (o.tell) S.answers.push({ sc: { name: q.name, eye: o.eye || q.eye }, o: o });
          });
          pulse();
          SND.answer(S.asked);
          rec("問い", q.name + ": " + os.map(function (o) { return o.label; }).join("・"));
          await sleep(160);
        }
        await say(TO.ato, "soft");
      }
    },
    // カードを、1枚ずつめくる（2026-11-28）。点の高い順。カードには、絵・呼び名・全体像の3行。体質の名前は見せない
    card: async function () {
      const C = D.card, r = ranked(), mai = Math.min(TU.cardMaisuu || 4, r.length);
      S.phase = "card";
      fx(null);
      await say(C.mae, "soft");
      for (let k = 0; k < mai; k++) {
        const t = r[k], TY = D.types[t];
        $("hyTitle").textContent = C.title;
        const grid = $("hyGrid");
        grid.innerHTML = "";
        grid.classList.add("hitori");
        const im = document.createElement("img"); im.src = TY.cardImg; im.alt = "";
        const na = document.createElement("h3"); na.textContent = TY.na.replace(/｜/g, "");
        const ul = document.createElement("ul");
        (TY.card || []).forEach(function (x) { const li = document.createElement("li"); li.textContent = x; ul.append(li); });
        grid.append(im, na, ul);
        $("hyou").hidden = false;
        scene.classList.add("hyou-on");
        SND.pop();
        await speak(C.ask);
        const c = await choose([{ label: C.ans.hit, v: "hit", cls: "yes" }, { label: C.ans.some, v: "some" }, { label: C.ans.miss, v: "miss" }], "three");
        hideHyou();
        grid.classList.remove("hitori");
        pulse();
        SND.answer(S.asked);
        rec("カード", (k + 1) + "枚め " + TY.term + " → " + c.label);
        if (c.v !== "miss") {
          S.scores[t] += 10; // えらんだ体質で、当てにいく
          S.cardNanmaime = k + 1;
          await speak(C.after, "soft");
          await pause();
          return;
        }
        S.scores[t] -= 5;
        if (k < mai - 1) { scene.dataset.face = "hazure"; await speak(C.again[Math.min(k, C.again.length - 1)], "soft"); await pause(); scene.dataset.face = ""; }
      }
      S.phase = "make";
      scene.dataset.face = "hazure";
      await say(D.lose, "soft");
      return "lose";
    },
    // まぜた絵の一覧（2026-11-28）。点の高い3つの体質の絵を、3つずつまぜて見せる。押した絵がいちばん多い体質に、裏で決まる
    mazeru: async function () {
      const M = D.mazeru, kazuToru = TU.mazeruKazu || 3, r = ranked();
      S.phase = "mazeru";
      S.ichiran = true;
      fx(null);
      await say(M.mae, "soft");
      let saisho = null;
      for (let k = 0; k < 2; k++) {
        const kumi = r.slice(k * 3, k * 3 + 3);
        if (!kumi.length) break;
        if (k > 0) { await say(M.again, "soft"); }
        const masu = shuffled(kumi.reduce(function (list, t) {
          return list.concat((D.types[t].ichiran || []).slice(0, kazuToru).map(function (x, i) { return { t: t, key: t + ":" + i, label: x.label, img: x.img }; }));
        }, []));
        $("hyTitle").textContent = M.title;
        const grid = $("hyGrid");
        grid.innerHTML = "";
        grid.classList.add("erabu", "kyuu");
        const cells = masu.map(function (m) {
          const cell = document.createElement("figure");
          cell.className = "hy-cell";
          cell.setAttribute("role", "button");
          cell.setAttribute("aria-pressed", "false");
          cell.tabIndex = 0;
          const pic = document.createElement("div");
          pic.className = "hy-pic";
          const im = document.createElement("img"); im.src = m.img; im.alt = ""; pic.append(im);
          const cap = document.createElement("figcaption"); cap.textContent = m.label.replace(/｜/g, "\u200b");
          cell.append(pic, cap);
          const osu = function (e) {
            e.stopPropagation();
            if (grid.classList.contains("kimatta")) return;
            const on = cell.classList.toggle("maru");
            cell.setAttribute("aria-pressed", on ? "true" : "false");
            if (on) { SND.maru(); pulse(); }
          };
          cell.addEventListener("click", osu);
          cell.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); osu(e); } });
          grid.append(cell);
          return cell;
        });
        $("hyou").hidden = false;
        scene.classList.add("hyou-on");
        SND.pop();
        await speak(M.ask);
        // 戻るボタンで早送りするとき: 覚えた丸をつけなおす（並びは毎回まざるので、場所ではなく、絵の印で覚える）
        if (REPLAY.length && REPLAY[0].k === "i") { const e = REPLAY.shift(); LOG.push(e); masu.forEach(function (m, i) { if (e.on.indexOf(m.key) !== -1) { cells[i].classList.add("maru"); cells[i].setAttribute("aria-pressed", "true"); } }); }
        await choose([{ label: M.ok, cls: "yes" }]);
        const on = masu.filter(function (m, i) { return cells[i].classList.contains("maru"); });
        { const last = LOG[LOG.length - 1], mae = LOG[LOG.length - 2], keys = on.map(function (m) { return m.key; });
          if (last && last.k === "c" && !(mae && mae.k === "i")) LOG.splice(LOG.length - 1, 0, { k: "i", on: keys });
          else if (mae && mae.k === "i") mae.on = keys; }
        // 2026-12-12: 何も押さなかった人には、ワンクッション。「こまっていることが、あまりないですか」と聞く（水晶が、くもらない）
        if (!on.length && k === 0 && M.heiwaKiku) {
          hideHyou();
          grid.classList.remove("erabu", "kyuu");
          rec("まぜた一覧", "何も押さなかった");
          fx(null);
          const maeClear = scene.style.getPropertyValue("--clear");
          setClear(1); // 水晶を、すみきらせる。輪と光の粒で、気づいてもらう
          scene.dataset.sumi = "1.25"; // 生きた絵の水晶（ikita.js）を、明るく、すきとおらせる
          pulse(); sparks(10);
          await beat(500);
          await say(M.heiwaKiku.slice(0, -1), "soft");
          await speak(M.heiwaKiku[M.heiwaKiku.length - 1], "soft");
          const h = await choose([{ label: M.heiwaHai, v: "hai" }, { label: M.heiwaIie, v: "iie" }], "two");
          rec("かたよりなし", h.v);
          if (h.v === "hai") {
            // とくべつな演出: ふだんは、ここで水晶がくもって鍋が見える。この人だけ、もう一度のぞいても、すみきったまま、光る
            S.heiwa = true; S.oshieta = "heiwa";
            await speak(M.heiwaNozoku, "soft"); await pause();
            fx("think");
            await speak("……", "think");
            await beat(1100);
            scene.classList.remove("think");
            fx(null);
            scene.dataset.sumi = "1.7";
            pulse(); sparks(18); SND.reveal();
            await beat(500);
            pulse();
            await say(M.heiwaGo, "soft");
            return "lose";
          }
          scene.style.setProperty("--clear", maeClear);
          delete scene.dataset.sumi;
          await say(M.heiwaIieGo, "soft");
        }
        const kazu = {};
        on.forEach(function (m) { kazu[m.t] = (kazu[m.t] || 0) + 1; });
        // いちばん多い体質。同じ数なら、問いと舌の点が高いほう（kumi は、点の高い順）
        const t = kumi.slice().sort(function (x, y) { return (kazu[y] || 0) - (kazu[x] || 0) || kumi.indexOf(x) - kumi.indexOf(y); })[0];
        const n = kazu[t] || 0;
        rec("まぜた一覧", (k + 1) + "回め " + kumi.map(function (x) { return D.types[x].term + " " + (kazu[x] || 0); }).join(" / ") + "（押した絵: " + (on.map(function (m) { return m.label.replace(/｜/g, ""); }).join("、") || "なし") + "）");
        hideHyou();
        grid.classList.remove("erabu", "kyuu");
        // 2026-11-30: 絵の一覧は、「的中」に数えない。明かしもしない。裏で、体質を決める材料にだけ使う（ユーザー: 的中はおかしい。裏側で使えばいい。ありがとうと伝えて）
        // 決まり。やりなおしは、させない（2026-11-30。ユーザー: 1つずつ押したのに「読みちがえました」になるのは違う。押したところをふまえて、言い当てへ行きたい）。
        // 押した絵がいちばん多い体質。同じ数なら、問いと舌の点が高いほう。何も押さなければ、問いと舌の点がいちばん高い体質
        const kimari = t, kazuKimari = n;
        S.scores[kimari] += 20 + kazuKimari; // このあとの言い当ては、この体質で言う
        fx(null);
        if (M.arigatou) { await speak(M.arigatou, "soft"); await pause(); }
        return;
      }
    },
    // 絵の一覧「こういうのは、ありませんか」。体質の名前を言う前に、聞いていないことを、絵で6つ、いちどに見せる。あるものを押すと、朱の丸
    ichiran: async function () {
      const I = D.ichiran, t = top(), rows = D.types[t].ichiran || [];
      S.phase = "ichiran";
      S.ichiran = true;
      fx(null);
      await say(I.mae, "soft");
      $("hyTitle").textContent = I.title;
      const grid = $("hyGrid");
      grid.innerHTML = "";
      grid.classList.add("erabu");
      const cells = rows.map(function (r) {
        const cell = document.createElement("figure");
        cell.className = "hy-cell";
        cell.setAttribute("role", "button");
        cell.setAttribute("aria-pressed", "false");
        cell.tabIndex = 0;
        const pic = document.createElement("div");
        pic.className = "hy-pic";
        const im = document.createElement("img"); im.src = r.img; im.alt = ""; pic.append(im);
        const cap = document.createElement("figcaption"); cap.textContent = r.label.replace(/｜/g, "​");
        cell.append(pic, cap);
        const osu = function (e) {
          e.stopPropagation();
          const on = cell.classList.toggle("maru");
          cell.setAttribute("aria-pressed", on ? "true" : "false");
          if (on) { SND.maru(); pulse(); }
        };
        cell.addEventListener("click", osu);
        cell.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); osu(e); } });
        grid.append(cell);
        return cell;
      });
      $("hyou").hidden = false;
      scene.classList.add("hyou-on");
      SND.pop();
      await speak(I.ask);
      if (REPLAY.length && REPLAY[0].k === "i") { const e = REPLAY.shift(); LOG.push(e); e.on.forEach(function (i) { if (cells[i]) { cells[i].classList.add("maru"); cells[i].setAttribute("aria-pressed", "true"); } }); }
      await choose([{ label: I.ok, cls: "yes" }]);
      { // 「これで、ぜんぶ」の前に、押した丸を覚えておく（戻ったとき、丸がついたままになる）
        const on = cells.map(function (c, i) { return c.classList.contains("maru") ? i : -1; }).filter(function (i) { return i >= 0; });
        const last = LOG[LOG.length - 1], mae = LOG[LOG.length - 2];
        if (last && last.k === "c" && !(mae && mae.k === "i")) LOG.splice(LOG.length - 1, 0, { k: "i", on: on });
        else if (mae && mae.k === "i") mae.on = on;
      }
      let n = 0;
      cells.forEach(function (cell, i) {
        const on = cell.classList.contains("maru"), text = rows[i].label.replace(/｜/g, "");
        if (on) { n++; S.hitWords.push({ t: t, word: text, text: text, big: false, cat: "" }); }
        mark(on ? "hit" : "miss", true);
      });
      S.scores[t] += n * TU.ten.atari + (rows.length - n) * TU.ten.hazure * 0.3;
      rec("一覧", D.types[t].term + " " + n + " / " + rows.length + "（" + cells.map(function (c, i) { return (c.classList.contains("maru") ? "〇" : "×") + rows[i].label.replace(/｜/g, ""); }).join("、") + "）");
      hideHyou();
      grid.classList.remove("erabu");
      if (n < (TU.ichiranMake || 2)) {
        S.phase = "make";
        scene.dataset.face = "hazure";
        await say(D.lose, "soft");
        return "lose";
      }
      await hitFx(n >= 4 ? "l" : "m");
      await say(n >= 4 ? I.ooi : I.sukoshi, "soft");
      fx(null);
    },
    // 2枚目の札（ふだんの体のこと）。2026-11-27 から、流れでは使っていない
    fuda2: async function () {
      const P = D.profile2;
      if (P.mae) { await speak(P.mae, "soft"); await beat(900); }
      await askProfile(P);
    },
    bamen: async function (st) { await questions(st, nextScene); },
    shibori: async function (st) { await questions(st, pickQuestion); },
    ate: async function (st) {
      if (st.mae) { fx(null); await speak(st.mae, "soft"); await pause(); }
      // ここだけの話の数は、体質ごとに変えられる（types の kokoKazu）
      const n = st.koko ? (D.types[top()].kokoKazu || st.n || 1) : (st.n || 1);
      let uketa = false;
      for (let i = 0; i < n; i++) {
        const r = await guessOne(st.size || "m", !!st.lead && i === 0, !!st.koko);
        if (st.uke && r === "hit" && !uketa) { uketa = true; await speak(st.uke, "soft"); await pause(); } // 当てて終わりにしない。受けてから、次へ（受けるのは、はじめの1回だけ）
      }
    },
    // ここまでの体の当てが少なすぎたら、負けを認めて終わる
    shoubu: async function () {
      const got = S.bodyMarks.filter(function (m) { return m === "hit"; }).length + 0.5 * S.bodyMarks.filter(function (m) { return m === "some"; }).length;
      // 確かめる用の ?taishitsu= がついているときは、負けにしない（負けると、体質を明かす所も、漢方の札も、出ないので）
      if (S.bodyMarks.length && got < TU.makeMiman && !D.types[q.get("taishitsu")]) {
        S.phase = "make";
      rec("負け", "決まらなかった");
        scene.dataset.face = "hazure"; NAT("face", "miss");
        await oshieteMorau(); // 2026-12-11: 「負け」と言わずに、教えてもらう
        return "lose";
      }
    },
    nayami: guessNayami,
    nabe: showNabe,
    // 体質を明かす。中医学のことばと表（shou）が書いてある体質は、それで。まだの体質は、いままでどおり、鍋と、出やすいこと
    shou: async function () {
      S.type = top();
      // 確かめる用。開く場所の終わりに ?taishitsu=kikyo などをつけると、その体質に決まったことにする
      if (D.types[q.get("taishitsu")]) S.type = q.get("taishitsu");
      rec("決まり", D.types[S.type].term);
      if (D.types[S.type].shou) return await showShou();
      await showNabe();
      await STEP.deyasui();
    },
    tane: taneakashi,
    youjou: youjou,
    okuri: async function () {
      S.phase = "okuri";
      const TY = D.types[S.type];
      await say([(TY.shou && TY.shou.close) || TY.close].concat(D.sendoff), "soft");
    }
  };

  // ---------- 外したとき、教えてもらう（2026-12-11。計画は docs/plan_oshiete.html）----------
  // 8枚の絵（7つの体質と「こまっていない」）から、近い1枚をえらんでもらう。「この中に、ない」なら、ひとこと書ける。「言いたくない」なら、聞かない。
  // 答えを外に送るのは、受け口が書いてあって（tune.okuriSaki）、聞いて「いいよ」と言われたときだけ。名前も、その人の番号も、つけない
  function okuruOn() { return !!(TU.okuru && TU.okuriSaki) || q.has("okuritest"); } // ?okuritest は確かめる用。聞く画面は出るが、受け口が空なら、何も送らない
  async function oshieteMorau() {
    const O = D.oshieru;
    S.phase = "oshieru";
    S.oshieta = ""; S.kotoba = "";
    await say(O.mae, "soft");
    const rows = ORDER.filter(function (t) { return D.types[t].cardImg && D.types[t].na; })
      .map(function (t) { return { id: t, na: D.types[t].na, img: D.types[t].cardImg }; })
      .concat([{ id: "heiwa", na: O.heiwa.na, img: O.heiwa.img }]);
    $("hyTitle").textContent = O.title;
    const grid = $("hyGrid");
    grid.innerHTML = "";
    grid.classList.add("kyuu", "erabu");
    const shita = [{ label: O.nai, v: "nai" }, { label: O.iwanai, v: "iwanai", cls: "quiet" }];
    const eranda = new Promise(function (res) {
      rows.forEach(function (r, i) {
        const cell = document.createElement("figure");
        cell.className = "hy-cell";
        cell.setAttribute("role", "button");
        cell.tabIndex = 0;
        const pic = document.createElement("div"); pic.className = "hy-pic";
        const im = document.createElement("img"); im.src = r.img; im.alt = ""; pic.append(im);
        const cap = document.createElement("figcaption"); cap.textContent = r.na.replace(/｜/g, "​");
        cell.append(pic, cap);
        const osu = function (e) {
          e.stopPropagation();
          if (T.typing && T.finish) T.finish();
          cell.classList.add("maru"); SND.maru(); pulse();
          $("answers").innerHTML = "";
          logPush({ k: "c", i: shita.length + i }); // 戻るボタン用。下の2つのボタンのあとの番号にする
          setTimeout(function () { res({ v: r.id }); }, FAST ? 0 : 450);
        };
        cell.addEventListener("click", osu);
        cell.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); osu(e); } });
        grid.append(cell);
      });
    });
    $("hyou").hidden = false;
    scene.classList.add("hyou-on");
    SND.pop();
    await speak(O.ask);
    let c;
    const mae = REPLAY[0];
    if (mae && mae.k === "c" && rows[mae.i - shita.length]) { REPLAY.shift(); LOG.push(mae); c = { v: rows[mae.i - shita.length].id }; }
    else c = await Promise.race([eranda, choose(shita, "two")]);
    hideHyou();
    grid.classList.remove("kyuu", "erabu");
    S.oshieta = c.v;
    rec("教えてもらった", c.v);
    fx(null); // 外れの顔から、待つ顔にもどす（顔を空にすると、なつめ君が消えてしまう）
    if (c.v === "iwanai") { await say(O.iwanaiGo, "soft"); return; }
    if (c.v === "nai") {
      // ひとこと、書いてもらう
      $("hyTitle").textContent = O.kakuTitle;
      grid.innerHTML = "";
      grid.classList.add("kaku");
      const ta = document.createElement("textarea");
      ta.maxLength = O.kakuMax; ta.rows = 2; ta.setAttribute("data-clarity-mask", "true"); // 書いた言葉は、画面の記録に入れない
        ta.setAttribute("aria-label", O.kakuTitle);
      const kazu = document.createElement("div"); kazu.className = "kaku-kazu";
      const note = document.createElement("p"); note.textContent = O.kakuNote;
      const kazoeru = function () { kazu.textContent = ta.value.length + " / " + O.kakuMax + " 字"; };
      ta.addEventListener("input", kazoeru);
      ta.addEventListener("click", function (e) { e.stopPropagation(); });
      kazoeru();
      grid.append(ta, kazu, note);
      $("hyou").hidden = false;
      scene.classList.add("hyou-on");
      await speak(O.kakuAsk);
      const k = await choose([{ label: O.kakuOk, v: "ok", cls: "yes" }, { label: O.kakuNashi, v: "nashi", cls: "quiet" }], "two");
      S.kotoba = k.v === "ok" ? ta.value.replace(/\s+/g, " ").trim().slice(0, O.kakuMax) : "";
      hideHyou();
      grid.classList.remove("kaku");
      grid.innerHTML = "";
      await say(O.kakuGo, "soft");
    } else if (c.v === "heiwa") await say(O.heiwaGo, "soft");
    else await say(O.typeGo, "soft");
    if (!okuruOn()) { await manabuBamen(); return; }
    // 送ってよいか、聞く
    await say(O.kiku.slice(0, -1), "soft");
    const okuruKotoba = TU.okuruKotoba && S.kotoba;
    $("hyTitle").textContent = O.kikuTitle;
    grid.innerHTML = "";
    grid.classList.add("okuri-chui");
    O.kikuNote.replace("〈言葉〉", okuruKotoba ? "と、書いた言葉「" + S.kotoba + "」" : "").split("\n").forEach(function (gyou) {
      const p = document.createElement("p");
      const k = gyou.indexOf("：");
      if (k > 0) { const b = document.createElement("b"); b.textContent = gyou.slice(0, k); p.append(b, gyou.slice(k + 1)); p.className = "koumoku"; }
      else p.textContent = gyou;
      grid.append(p);
    });
    $("hyou").hidden = false;
    scene.classList.add("hyou-on");
    await speak(O.kiku[O.kiku.length - 1], "soft");
    const a = await choose([{ label: O.kikuHai, v: "hai" }, { label: O.kikuIie, v: "iie" }], "two");
    hideHyou();
    grid.classList.remove("okuri-chui");
    grid.innerHTML = "";
    rec("送ってよいか", a.v);
    if (a.v === "hai") { okuruKiroku(!!okuruKotoba); await say(O.haiGo, "soft"); }
    else await say(O.iieGo, "soft");
    await manabuBamen();
  }
  // 学ぶ場面: 教えてもらったあと、夜ふけに本を読むなつめ君の絵を、部屋の上に出す。結果に移るまで、出したまま
  let manabuE = null; // 学ぶ絵（「はじめる」を押してから読みこむ）
  async function manabuBamen() {
    const O = D.oshieru;
    if (!O.manabu || !O.manabu.length) return;
    if (manabuE && manabuE.complete && manabuE.naturalWidth) {
      scene.dataset.face = "";
      $("manabu").style.backgroundImage = "url(\"" + O.manabuImg + "\")";
      scene.classList.add("manabu-on");
      await beat(1600);
    }
    await say(O.manabu, "soft");
  }
  // 送る。1回だけ。届いたかどうかは、こちらでは分からない（どちらでも、ゲームは同じように進む）
  // 送るもの: 版、的中の数、押したボタンの番号（はじめの札＝年代・性別・体型は、入れない）、読んだ体質、言い当ての答え、教えてくれた1枚、書いた言葉
  function okuruKiroku(kotobaMo) {
    const K = TU.okuriKou || {};
    if (!TU.okuru || !TU.okuriSaki) return;
    const marks = S.marks, hit = marks.filter(function (m) { return m === "hit"; }).length, some = marks.filter(function (m) { return m === "some"; }).length;
    const yonda = D.types[top()] ? D.types[top()].term : "";
    const oshieta = D.types[S.oshieta] ? D.types[S.oshieta].term : S.oshieta === "heiwa" ? "こまっていない" : "この中にない";
    const v = {
      tekichu: String(marks.length ? Math.round((hit + 0.5 * some) / marks.length * 100) : 0),
      yonda: yonda,
      oshieta: oshieta,
      kotoba: kotobaMo ? S.kotoba : "",
      kiroku: JSON.stringify({ han: D.han, osu: LOG.filter(function (e) { return e.k !== "p" && !e.x; }), ate: S.bodyMarks, yomu: YOMERU, tag: S.tag || {} })
    };
    S.okutta = true; // 終わりの画面で、もう1行送らないように
    formOkuru(v);
  }

  async function questions(st, pick) {
    if (st.mae) { fx(null); await sayShort(st.mae, "soft", 500); }
    for (let i = 0; i < (st.n || 1); i++) {
      const sc = pick();
      if (!sc) break;
      await askScene(sc);
    }
    setChip("");
    scene.classList.remove("vision");
    if (st.ato) { await speak(st.ato, "soft"); await pause(); }
  }

  async function run(skipIntro) {
    reset();
    const hello = skipIntro ? D.introAgain : D.intro;
    await say(hello.slice(0, -1), "soft");
    await speak(hello[hello.length - 1], "soft");
    await beat(700);
    await askProfile();
    for (const st of D.flow) {
      const r = await STEP[st.do](st);
      if (r === "lose") return finish(true);
    }
    finish(false);
  }

  function finish(lost) {
    // 的中の割合: 体の当ても、悩みの当ても、外れをふくめて全部数える
    const hit = S.marks.filter(function (m) { return m === "hit"; }).length;
    const some = S.marks.filter(function (m) { return m === "some"; }).length;
    S.rate = S.marks.length ? Math.round((hit + 0.5 * some) / S.marks.length * 100) : 0;
    S.lost = lost;
    shirushiOkuru(lost);
    S.done = true;
    replayOwari();
    S.phase = "kekka";
    S.times.end = performance.now();
    renderDots($("resDots"), S.marks, S.marks.length);
    const O = D.oshieru, osTY = lost ? D.types[S.oshieta] : null;
    const oshieta = lost && !!S.oshieta && S.oshieta !== "iwanai"; // 外したけれど、教えてもらった
    $("resKicker").textContent = S.heiwa ? O.heiwaKicker : lost ? (oshieta ? O.kicker : O.kickerNashi) : "今夜の見立て";
    document.querySelector("#result .rate").hidden = !!S.heiwa; // 水晶がくもらなかった人には、的中の数字を出さない（当てにいっていないので）
    $("resDots").hidden = !!S.heiwa;
    $("potCard").hidden = lost && !oshieta;
    $("actCard").hidden = lost && !(osTY || S.oshieta === "heiwa");
    $("potCard").querySelector(".label").textContent = S.heiwa ? O.heiwaLabel : oshieta ? O.label : "あなたの体は";
    if (oshieta) {
      $("potArt").innerHTML = "";
      $("nayamiLine").textContent = "";
      if (osTY) { $("potName").textContent = osTY.na.replace(/｜/g, ""); $("potTerm").textContent = "中医学のことばでは「" + osTY.term + "」"; $("actText").textContent = osTY.fallback; }
      else if (S.oshieta === "heiwa") { $("potName").textContent = O.heiwa.na.replace(/｜/g, ""); $("potTerm").textContent = "今夜は、かたよりが見えませんでした"; $("actText").textContent = O.heiwaAct; }
      else { $("potName").textContent = O.naiNa; $("potTerm").textContent = S.kotoba ? "「" + S.kotoba + "」" : ""; }
    }
    if (!lost) {
      const TY = D.types[S.type];
      // 中医学のことばで明かした体質（shou）は、鍋の絵と名前を出さない
      $("potArt").innerHTML = TY.shou ? "" : potSVG(S.type);
      $("potName").textContent = TY.shou ? TY.term : TY.name;
      $("potTerm").textContent = TY.shou ? TY.shou.hitokoto : "中医学のことばでは「" + TY.term + "」";
      $("nayamiLine").textContent =
        S.nayamiHow === "atari" ? "言い当てられた悩み：" + S.nayami :
        S.nayamiHow === "chikai" ? "近かった悩み：" + S.nayami :
        S.nayamiHow === "kiita" ? "教えてもらった悩み：" + S.toldLabel :
        S.nayamiTries ? "悩みは、言い当てられなかった" : "";
      $("actText").textContent = S.act;
    }
    // 今夜、なつめが言ったこと（外れも、そのまま出す）
    const il = $("ittaList");
    il.innerHTML = "";
    (S.itta || []).forEach(function (x) { const li = document.createElement("li"); li.className = x.ok; li.textContent = x.text; il.append(li); });
    $("ittaLabel").textContent = D.ittaLabel || "";
    $("ittaCard").hidden = lost || !(S.itta || []).length;
    $("revealText").textContent = lost
      ? (S.heiwa ? O.heiwaReveal : oshieta ? O.reveal : O.revealNashi)
      : D.taneClose;
    $("result").hidden = false;
    $("result").scrollTop = 0;
    // 数えあげる
    const el = $("rateNum"), t0 = performance.now(), dur = FAST ? 1 : 900;
    (function up(now) {
      const k = Math.max(0, Math.min(1, (now - t0) / dur)); // 0 より下にしない（はじめの一瞬、マイナスの数が出ることがあった）
      el.textContent = String(Math.round(S.rate * k));
      if (k < 1) requestAnimationFrame(up);
    })(t0);
  }

  // ---------- 操作 ----------
  $("talk").addEventListener("click", tap);
  scene.addEventListener("click", tap);
  document.addEventListener("keydown", function (e) {
    if (e.code === "Space" || e.code === "Enter") {
      if (document.activeElement && /^(BUTTON|TEXTAREA|INPUT)$/.test(document.activeElement.tagName)) return;
      e.preventDefault();
      tap();
    }
  });

  // 送る仕組みが入っているときは、「どこにも送られず」の注意書きを、本当のことに入れかえる（2026-12-11）
  if (TU.okuru && TU.okuriSaki) document.querySelectorAll(".cover-note").forEach(function (p) { p.textContent = p.textContent.replace("答えた内容は、どこにも送られず、保存もされません。", "答えた内容は、聞かれて「いいよ」と答えたときだけ、名前なしで送られます。"); });

  // 画面の動きの記録（Microsoft Clarity。2026-12-17）。番号（tune.clarityId）が入っているときだけ、表紙にことわりを出す。
  // しるしが入っている人だけ、はじめるボタンを押したときに、記録の道具を読みこむ。しるしを外した人は、何も読みこまない
  const kirokuOn = !!TU.clarityId || q.has("kirokutest"); // ?kirokutest は確かめる用。ことわりは出るが、番号が空なら、何も読みこまない
  if (kirokuOn) {
    $("kirokuKiri").hidden = false;
    $("kirokuOk").checked = !!TU.kirokuHajime;
    const kirokuBun = "はじめに記録のしるしを入れた人は、画面の動きと、選んだ答え、占いの結果が、名前なしで記録されます。";
    document.querySelectorAll(".cover-note").forEach(function (p) { p.textContent = p.textContent.replace("名前なしで送られます。", "名前なしで送られます。" + kirokuBun).replace("答えた内容は、どこにも送られず、保存もされません。", kirokuBun); });
  }
  function kirokuHajimeru() {
    if (!HONBAN || !TU.clarityId || !$("kirokuOk").checked || window.clarity) return;
    window.clarity = function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    const s = document.createElement("script");
    s.async = true; s.src = "https://www.clarity.ms/tag/" + encodeURIComponent(TU.clarityId);
    document.head.append(s);
  }

  $("startBtn").addEventListener("click", function () {
    kirokuHajimeru();
    SND.init();
    $("cover").hidden = true;
    loadKao();
    run(false);
  });

  // 戻る: さいごにえらんだ1つを外して、開きなおす。そこまでは、早送りでやりなおす
  $("modoru").addEventListener("click", function (e) {
    e.stopPropagation();
    if (!LOG.length) return;
    let n = LOG.length - 1;
    if (LOG[n].k === "i") n--; // 絵の一覧を出している所（丸はまだ決めていない）からは、その前のえらび（カード）までもどる
    const nokosu = LOG.slice(0, n);
    try { sessionStorage.setItem(MODORU_KEY, JSON.stringify({ log: nokosu, oto: SND.on, kiroku: $("kirokuOk").checked, kuji: KUJI })); } catch (err) { return; }
    location.reload();
  });
  (function () {
    let m = null;
    try { m = JSON.parse(sessionStorage.getItem(MODORU_KEY) || "null"); sessionStorage.removeItem(MODORU_KEY); } catch (err) { m = null; }
    if (!m || !Array.isArray(m.log)) return;
    REPLAY = m.log;
    KUJI_MODORU = m.kuji || null; // 同じ点のときの順（くじ）も、前のまま
    $("kirokuOk").checked = m.kiroku === true; // 表紙で外した記録のしるしを、外したままにする（開きなおすと、入った形にもどって、答えが送られていた。2026-12-23）
    REPLAYING = true;
    MODOTTA = true;
    if (REPLAY.length) FAST = true;
    $("cover").hidden = true;
    loadKao();
    document.addEventListener("pointerdown", function () { SND.init(); }, { once: true }); // 音は、次にさわったときから
    setTimeout(function () { run(false); }, 0); // ページの用意（下の S.done = true まで）が終わってから、はじめる
  })();

  $("againBtn").addEventListener("click", function () {
    $("result").hidden = true;
    run(true); // 2回めからは、あいさつを飛ばす
  });

  $("mute").addEventListener("click", function (e) {
    e.stopPropagation();
    SND.on = !SND.on;
    if (SND.on) SND.init();
    SND.mushiAwase();
    this.textContent = SND.on ? "音 あり" : "音 なし";
  });

  // ---------- だれかに送る（2026-12-01。docs/28） ----------
  // 送るのは、遊んだ人が自分で押したときだけ。札の絵は、この端末の中で作る。こちらには、何も来ない。
  // 送り先: X・LINE・Facebook・Threads は、それぞれの公式の「共有のリンク」を開く（文とリンクだけ。絵はつけられない。Facebook はリンクだけ）。
  //         並べ方としくみは、note の共有メニューにならった（2026-12-01 に Chrome で見た）。
  //         Instagram は、外から投稿の画面を開くリンクがないので、絵をスマホの共有画面にわたすか、保存してもらう。
  const OK = { blob: null, url: "", ban: 0, machi: null };
  function okNamaeOn() { return !S.lost && $("okNamae").checked; }
  function okMoto() { return /^https?:/.test(location.protocol) ? location.origin + location.pathname.replace(/index[.]html$/, "") : ""; }
  // 送るリンクは、結果ごとの「送る用のページ」（s/かぎ.html）。リンクを貼ったときのカードに、その結果の絵が出る。
  // ページと絵は、前もって作ってある（avatar_work/make_okuru_s.mjs。かぎの決め方は、あちらと同じにする）。
  // リンクに入るのは、送る人が見せると決めたものだけ（名前をのせないときは naisho）。人が開くと、すぐゲームへ移る
  function okKagi() {
    const N = D.flow.reduce(function (n, st) { return n + (st.do === "ate" ? (st.n || 1) : 0); }, 0);
    let ari = false;
    for (let k = 0; k <= 2 * N; k++) if (Math.round(k / (2 * N) * 100) === S.rate) ari = true;
    if (!ari) return "";
    if (S.heiwa) return ""; // 送る用の絵は、まだない。ゲームの入り口のリンクにする
    if (S.lost) return S.rate < 50 ? "make-" + S.rate : "";
    if (!okNamaeOn()) return "naisho-" + S.rate;
    return D.types[S.type] ? S.type + "-" + S.rate : "";
  }
  function okUrl() { const m = okMoto(); if (!m) return ""; const k = okKagi(); return k ? m + "s/" + k + ".html" : m; }
  function okNa() { const TY = D.types[S.type]; return String(TY.na || (TY.shou ? TY.term : TY.name)).replace(/｜/g, ""); }
  function okTerm() { const TY = D.types[S.type]; return TY.na ? "中医学のことばでは「" + TY.term + "」" : ""; }
  // 送る文（リンクは入れない。体のしるしや悩みは、入れない）
  function okBun() {
    if (S.heiwa) return D.oshieru.heiwaBun;
    if (S.lost) return ["「なつめ君の漢方占い」で、なつめ君に、ひとつ教えた。", "的中 " + S.rate + "%。なつめ君は、今夜、読みきれなかった。", "あなたの体は、当てられるかな。"];
    return ["「なつめ君の漢方占い」で、書いていない体のことを言い当てられた。",
      "的中 " + S.rate + "%。" + (okNamaeOn() ? "私は「" + okNa() + "」らしい。" : "体のことは、ないしょ。"),
      "あなたも、占ってもらって。"];
  }
  function okZenbun() { const u = okUrl(); return okBun().join("\n") + (u ? "\n" + u : ""); }
  function okLoad(src) { return new Promise(function (ok, ng) { const im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { ng(new Error(src)); }; im.src = src; }); }
  // 札の絵（たて長 1080×1350）。当たり: 笑顔 / 名前をのせない: ないしょ / 占い師の負け: 照れる
  function okE() {
    const W = 1080, H = 1350;
    const kao = S.heiwa ? "atari" : S.lost ? "hazure" : okNamaeOn() ? "atari" : "naisho";
    const MIN = '"Shippori Mincho", "Yu Mincho", "Hiragino Mincho ProN", serif';
    const GO = '"Zen Kaku Gothic New", "Hiragino Sans", "Meiryo", sans-serif';
    const moji = "なつめ君の漢方占い今夜見立て的中0123456789%水晶がくもりませんでしたのないとにこっかよえ";
    const font = document.fonts && document.fonts.load
      ? Promise.all([document.fonts.load('800 100px "Shippori Mincho"', moji), document.fonts.load('700 100px "Shippori Mincho"', moji)]).catch(function () { return null; })
      : Promise.resolve(null);
    return Promise.all([okLoad("img/heya.jpg"), okLoad("img/" + kao + ".png"), font]).then(function (r) {
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const x = c.getContext("2d");
      // 部屋
      const bg = r[0], k = Math.max(W / bg.width, H / bg.height), bw = bg.width * k, bh = bg.height * k;
      x.drawImage(bg, (W - bw) / 2, (H - bh) * 0.2, bw, bh);
      x.fillStyle = "rgba(13,9,6,0.22)"; x.fillRect(0, 0, W, H);
      // なつめ君
      const nt = r[1], nh = 950, nw = nh * nt.width / nt.height;
      x.drawImage(nt, (W - nw) / 2, 108, nw, nh);
      // 上と下を暗くして、字を読みやすくする
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(13,9,6,0.62)"); g.addColorStop(0.18, "rgba(13,9,6,0)"); g.addColorStop(0.5, "rgba(13,9,6,0.12)");
      g.addColorStop(0.68, "rgba(13,9,6,0.93)"); g.addColorStop(1, "rgba(13,9,6,0.98)");
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.strokeStyle = "#c9a257"; x.lineWidth = 3; x.strokeRect(30, 30, W - 60, H - 60);
      // 字
      const sp = function (px) { if ("letterSpacing" in x) x.letterSpacing = px + "px"; };
      const ji = function (t, y, px, w, col, fam, aki, haba) {
        let p = px;
        x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = col; sp(aki || 0);
        x.font = w + " " + p + "px " + fam;
        while (p > 20 && x.measureText(t).width > (haba || W - 150)) { p -= 2; x.font = w + " " + p + "px " + fam; }
        x.fillText(t, W / 2 + (aki || 0) / 2, y);
      };
      x.shadowColor = "rgba(0,0,0,0.85)"; x.shadowBlur = 14;
      ji("なつめ君の漢方占い", 108, 46, 700, "#e6cf9a", MIN, 10);
      ji(S.heiwa ? D.oshieru.heiwaKicker : S.lost ? D.oshieru.kicker : "今夜の見立て", 968, 38, 700, "#e6cf9a", MIN, 10);
      if (S.heiwa) { // 水晶がくもらなかった人: 的中の数字は出さない
        x.shadowColor = "rgba(255,170,70,0.55)"; x.shadowBlur = 30;
        ji(D.oshieru.heiwaE, 1112, 104, 800, "#ffe2a6", MIN, 8);
        x.shadowColor = "rgba(0,0,0,0.85)"; x.shadowBlur = 12;
        ji(D.oshieru.heiwa.na.replace(/｜/g, ""), 1204, 62, 800, "#fff3d8", MIN, 2);
        ji("今夜は、かたよりが見えませんでした", 1256, 34, 500, "#d9cdb6", MIN, 1);
        x.shadowBlur = 0;
        ji("体質を楽しく知るための占いです。診断ではありません。", 1300, 25, 400, "#a8997f", GO, 0);
        return new Promise(function (ok, ng) { c.toBlob(function (b) { b ? ok(b) : ng(new Error("toBlob")); }, "image/jpeg", 0.9); });
      }
      // 的中の数（数字・%・「的中」を、ひとまとまりで、まん中に）
      const parts = [[String(S.rate), 800, 168, 0], ["%", 800, 66, 6], ["的中", 700, 50, 26]];
      sp(0); x.textAlign = "left";
      let tw = 0;
      parts.forEach(function (q) { x.font = q[1] + " " + q[2] + "px " + MIN; q[4] = x.measureText(q[0]).width; tw += q[4] + q[3]; });
      let px0 = (W - tw) / 2;
      x.shadowColor = "rgba(255,170,70,0.55)"; x.shadowBlur = 30; x.fillStyle = "#ffe2a6";
      parts.forEach(function (q) { x.font = q[1] + " " + q[2] + "px " + MIN; px0 += q[3]; x.fillText(q[0], px0, 1122); px0 += q[4]; });
      x.shadowColor = "rgba(0,0,0,0.85)"; x.shadowBlur = 12;
      ji(S.lost ? "なつめ君に、ひとつ教えました" : okNamaeOn() ? okNa() : "体のことは、ないしょ", 1204, 62, 800, "#fff3d8", MIN, 2);
      ji(S.lost ? "今夜、なつめ君は、読みきれなかった" : okNamaeOn() ? okTerm() : "書いていないことを、言い当てられました", 1256, 34, 500, "#d9cdb6", MIN, 1);
      x.shadowBlur = 0;
      ji("体質を楽しく知るための占いです。診断ではありません。", 1300, 25, 400, "#a8997f", GO, 0);
      return new Promise(function (ok, ng) { c.toBlob(function (b) { b ? ok(b) : ng(new Error("toBlob")); }, "image/jpeg", 0.9); });
    });
  }
  // 見本を作りなおす（名前をのせる・のせないを切りかえたときも）
  function okKoushin() {
    const ban = ++OK.ban;
    $("okText").textContent = okZenbun();
    $("okNote").textContent = "";
    OK.blob = null;
    OK.machi = okE().then(function (b) {
      if (ban !== OK.ban) return OK.blob;
      OK.blob = b;
      if (OK.url) URL.revokeObjectURL(OK.url);
      OK.url = URL.createObjectURL(b);
      $("okImg").src = OK.url;
      return b;
    }).catch(function () { if (ban === OK.ban) $("okNote").textContent = "絵を作れませんでした。文は、送れます。"; return null; });
  }
  function okFile() { return OK.blob ? new File([OK.blob], "natsume-uranai.jpg", { type: "image/jpeg" }) : null; }
  function okFileOkureru(f) { try { return !!(f && navigator.canShare && navigator.share && navigator.canShare({ files: [f] })); } catch (e) { return false; } }
  function okCopy() {
    const t = okZenbun();
    // 新しいやり方が使えないとき（アプリの中のブラウザなど）の、予備
    const yobi = function () {
      try {
        const ta = document.createElement("textarea");
        ta.value = t; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
        document.body.append(ta); ta.select(); ta.setSelectionRange(0, t.length);
        const ok = document.execCommand("copy"); ta.remove();
        return ok;
      } catch (e) { return false; }
    };
    return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).then(function () { return true; }, yobi) : Promise.resolve(yobi());
  }
  // 漢方薬の名前の札（自分用。2026-12-21、FB #11）。漢方の名前を「知りたい」と答えた人にだけ作る。
  // 送る札（SNS 用）には、薬の名前を入れない（人に見せる絵で、薬をすすめる広告のように見えないように）。この札は、この端末に保存するだけ
  const KP = { blob: null, url: "", ban: 0, machi: null };
  function kpAri() { const TY = D.types[S.type]; return !!(S.kanpouMita && !S.lost && D.kanpou && TY && TY.kanpou && TY.kanpou.length); }
  function kpE() {
    const W = 1080, H = 1350, K = D.kanpou, TY = D.types[S.type], list = TY.kanpou;
    const shou = (TY.shou && TY.shou.ji) || TY.term;
    const ire = function (t) { return t.replace(/〈SHOU〉/g, shou); };
    const MIN = '"Shippori Mincho", "Yu Mincho", "Hiragino Mincho ProN", serif';
    const GO = '"Zen Kaku Gothic New", "Hiragino Sans", "Meiryo", sans-serif';
    const notes = (K.hozonNote || [K.note]).map(ire);
    const moji = "なつめ君の漢方占い" + ire(K.title) + notes.join("") + list.map(function (k) { return k.na + k.yomi + k.hito; }).join("") + "（）";
    const font = document.fonts && document.fonts.load
      ? Promise.all([document.fonts.load('800 100px "Shippori Mincho"', moji), document.fonts.load('700 100px "Shippori Mincho"', moji),
        document.fonts.load('400 30px "Zen Kaku Gothic New"', "体質を楽しく知るための占いです。診断ではありません。")]).catch(function () { return null; })
      : Promise.resolve(null);
    return Promise.all([okLoad("img/fuda/kami.jpg").catch(function () { return null; }), font]).then(function (r) {
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const x = c.getContext("2d");
      // 紙（ゲームの札と同じ紙）
      x.fillStyle = "#f3e9d4"; x.fillRect(0, 0, W, H);
      const bg = r[0];
      if (bg) { const k = Math.max(W / bg.width, H / bg.height), bw = bg.width * k, bh = bg.height * k; x.drawImage(bg, (W - bw) / 2, (H - bh) / 2, bw, bh); }
      x.strokeStyle = "#b8402a"; x.lineWidth = 6; x.strokeRect(36, 36, W - 72, H - 72);
      x.lineWidth = 2; x.strokeRect(52, 52, W - 104, H - 104);
      const sp = function (px) { if ("letterSpacing" in x) x.letterSpacing = px + "px"; };
      const ji = function (t, y, px, w, col, fam, aki, haba) {
        let p = px;
        x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = col; sp(aki || 0);
        x.font = w + " " + p + "px " + fam;
        while (p > 20 && x.measureText(t).width > (haba || W - 200)) { p -= 2; x.font = w + " " + p + "px " + fam; }
        x.fillText(t, W / 2 + (aki || 0) / 2, y);
      };
      const sen = function (y, ten) {
        x.save(); x.strokeStyle = "rgba(74,42,24,0.35)"; x.lineWidth = 2; if (ten) x.setLineDash([4, 8]);
        x.beginPath(); x.moveTo(130, y); x.lineTo(W - 130, y); x.stroke(); x.restore();
      };
      ji("なつめ君の漢方占い", 140, 38, 700, "#7e2a1b", MIN, 10);
      ji(ire(K.title), 236, 58, 800, "#1a120c", MIN, 3);
      sen(290);
      // 薬の名前（3つまで。4つ以上書いたときも、札に入る大きさにする）
      const n = Math.min(list.length, 4), top = 330, bottom = 1060, h = (bottom - top) / n;
      list.slice(0, n).forEach(function (k, i) {
        const y = top + h * i, s = Math.min(1, h / 240);
        ji(k.na, y + 105 * s, 84 * s, 800, "#7e2a1b", MIN, 10 * s);
        ji("（" + k.yomi + "）", y + 155 * s, 32 * s, 700, "#5d4a35", MIN, 2);
        ji(k.hito, y + 210 * s, 40 * s, 700, "#1a120c", MIN, 1);
        if (i < n - 1) sen(y + h, true);
      });
      sen(bottom);
      notes.forEach(function (t, i) { ji(t, 1125 + i * 54, 33, 700, "#5d4a35", MIN, 1); });
      ji("体質を楽しく知るための占いです。診断ではありません。", 1262, 26, 400, "#7a6a55", GO, 0);
      return new Promise(function (ok, ng) { c.toBlob(function (b) { b ? ok(b) : ng(new Error("toBlob")); }, "image/jpeg", 0.9); });
    });
  }
  // 送る画面を開いたときに、前もって作っておく（押したその場で保存できるように）
  function kpKoushin() {
    const ban = ++KP.ban;
    KP.blob = null;
    KP.machi = kpE().then(function (b) {
      if (ban !== KP.ban) return;
      KP.blob = b;
      if (KP.url) URL.revokeObjectURL(KP.url);
      KP.url = URL.createObjectURL(b);
    }).catch(function () { if (ban === KP.ban) $("okNote").textContent = "漢方の名前の札を、作れませんでした。"; });
  }
  // 絵を保存する（2026-12-22）。スマホでは、ダウンロードのしかたが、ブラウザによって効かない（ユーザーが iPhone で試して、保存できなかった）。
  // そこで、スマホでは、共有の画面（「画像を保存」がある）を開く。共有の画面が使えないとき（https でないページ、アプリの中のブラウザなど）は、
  // 絵を大きく出して、長押しで保存してもらう。パソコンは、ダウンロード。返すもの: { dl } / { machi: とじるまで待つ約束 } / { mada: 絵がまだ }
  function eHozon(blob, url, na) {
    if (!blob) return { mada: true };
    if (okSumaho()) {
      const f = new File([blob], na, { type: "image/jpeg" });
      if (okFileOkureru(f)) return { machi: navigator.share({ files: [f] }).catch(function () { /* やめたときは何もしない */ }) };
      return { machi: eMiseru(blob) };
    }
    const a = document.createElement("a");
    a.href = url; a.download = na;
    document.body.append(a); a.click(); a.remove();
    return { dl: true };
  }
  // 絵を大きく出す（長押しで保存してもらう）。とじると、約束がかなう
  function eMiseru(blob) {
    return new Promise(function (ok) {
      const el = $("eMiseru"), im = $("eMiseruImg");
      const fr = new FileReader(); // 長押しの保存が、どのブラウザでも効くように、blob ではなく data の形で出す
      fr.onload = function () { im.src = fr.result; el.hidden = false; };
      fr.readAsDataURL(blob);
      const tojiru = function (e) { if (e.target !== el && !e.target.closest("#eMiseruTojiru")) return; el.hidden = true; im.removeAttribute("src"); el.removeEventListener("click", tojiru); ok(); };
      el.addEventListener("click", tojiru);
    });
  }
  function okHozon(url, na) {
    if (!(url ? KP.blob : OK.blob)) return false;
    const a = document.createElement("a");
    a.href = url || OK.url; a.download = na || "natsume-uranai.jpg";
    document.body.append(a); a.click(); a.remove();
    return true;
  }
  // 送り先の、投稿や共有の画面を開く（パソコンでは小さな窓、スマホでは新しいタブかアプリ）
  function okHiraku(u, na) { window.open(u, "okuru_" + na, "noopener,width=620,height=640"); }
  const okSumaho = function () { return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (window.matchMedia && window.matchMedia("(pointer: coarse)").matches); };
  const OKURU = {
    // LINE: 公式の共有ボタンのしくみ（note と同じ）。リンクがないとき（手もとのファイルを開いたとき）は、文だけを送る
    line: function () {
      const u = okUrl();
      if (u) okHiraku("https://social-plugins.line.me/lineit/share?url=" + encodeURIComponent(u) + "&text=" + encodeURIComponent(okBun().join("\n")), "line");
      else okHiraku("https://line.me/R/share?text=" + encodeURIComponent(okZenbun()), "line");
    },
    x: function () { const u = okUrl(); okHiraku("https://x.com/intent/post?text=" + encodeURIComponent(okBun().join("\n")) + (u ? "&url=" + encodeURIComponent(u) : ""), "x"); },
    // Facebook: リンクしか送れない（文は入れられない）。絵と題名は、リンクのカードが出す
    facebook: function () {
      const u = okUrl();
      if (!u) { $("okNote").textContent = "公開のページでだけ、送れます。"; return; }
      okHiraku("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(u), "facebook");
    },
    threads: function () { const u = okUrl(); okHiraku("https://www.threads.com/intent/post?text=" + encodeURIComponent(okBun().join("\n")) + (u ? "&url=" + encodeURIComponent(u) : ""), "threads"); },
    // Instagram: 絵だけをわたす（文は、貼れるようにコピーしておく）
    insta: function () {
      const f = okFile();
      if (!f) { $("okNote").textContent = "絵を作っています。少し待って、もう一度押してください。"; return; }
      okCopy();
      if (okFileOkureru(f)) {
        $("okNote").textContent = "共有の画面で、Instagram をえらんでください。文は、コピーしてあります。";
        navigator.share({ files: [f] }).catch(function () { /* やめたときは何もしない */ });
      } else {
        okHozon();
        $("okNote").textContent = "絵を保存しました。Instagram を開いて、この絵をえらんで投稿してください。文は、コピーしてあります。";
      }
    },
    hozon: function () { const k = eHozon(OK.blob, OK.url, "natsume-uranai.jpg"); $("okNote").textContent = k.mada ? "絵を作っています。少し待って、もう一度押してください。" : k.dl ? "絵を保存しました。" : ""; },
    kanpou: function () { const k = eHozon(KP.blob, KP.url, "natsume-kanpou.jpg"); $("okNote").textContent = k.mada ? "札を作っています。少し待って、もう一度押してください。" : k.dl ? "漢方の名前の札を保存しました。" : ""; },
    copy: function () { okCopy().then(function (ok) { $("okNote").textContent = ok ? "文とリンクをコピーしました。" : "コピーできませんでした。"; }); }
  };
  $("shareBtn").addEventListener("click", function () {
    $("okKiri").hidden = S.lost; // 占い師が負けたときは、体質の名前が出ていない
    okKoushin();
    $("okKanpou").hidden = !kpAri(); // 漢方の名前を「知りたい」と答えた人にだけ
    if (kpAri()) kpKoushin();
    $("okuru").hidden = false;
  });
  $("okNamae").addEventListener("change", okKoushin);
  $("okBtns").addEventListener("click", function (e) {
    const b = e.target.closest("button[data-ok]");
    if (b && OKURU[b.dataset.ok]) OKURU[b.dataset.ok]();
  });
  $("okTojiru").addEventListener("click", function () { $("okuru").hidden = true; });
  $("okuru").addEventListener("click", function (e) { if (e.target === this) this.hidden = true; });

  reset();
  S.done = true; // はじまりの画面では、まだ何も進めていない
  // 確かめる用（答えは、この画面の中だけにある。保存しない、どこにも送らない）
  window.URANAI_STATE = function () { return S; };
  window.URANAI_MODORU = function () { return { log: LOG, replay: REPLAY.length, fast: FAST }; }; // 確かめる用（戻るボタン）
  window.URANAI_UI = function () { return { typing: T.typing, waiting: !!T.waitTap, fast: FAST, calm: CALM }; };
})();
