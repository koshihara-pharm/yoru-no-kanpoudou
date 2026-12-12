// 学ぶ場面の絵（夜ふけに本を読むなつめ君）を「生きた絵」にする。
// 絵はそのまま使い、足すのは動きだけ: ろうそくの火がゆれる / 火のまわりの明るさがゆれる / つるした草が、風でゆれる
// 絵が出ている間（#scene に manabu-on がついている間）だけ動く。
// 動かせない端末、「動きを減らす」設定の端末では、何もしない（止まった絵のまま）。
// URL に ?noikita をつけると、動かさない。?manabu=miru をつけると、動かす場所に色がつく（場所合わせ用）。
// 外には、何も送らない。
(function () {
  "use strict";
  const Q = new URLSearchParams(location.search);
  if (Q.has("noikita")) return;
  const scene = document.getElementById("scene"), box = document.getElementById("manabu");
  if (!scene || !box) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!(window.CSS && CSS.supports && CSS.supports("width", "1cqw"))) return; // 絵と同じ形の箱を作れない端末では、止まった絵のまま
  const MIRU = Q.get("manabu") === "miru" ? 1 : 0;

  // ---------- 調整するところ（場所は、絵のピクセル。絵は 1024×1536） ----------
  const W = 1024, H = 1536;
  const TUNE = {
    kusaYure: 0.016,   // 草のゆれる大きさ（角度。ラジアン）
    hiYure: 5.0,       // 火の先が、横にゆれる大きさ（ピクセル）
    hiNobi: 0.05,      // 火の高さが、のびちぢみする割合
    akari: 0.07        // 火のまわりの明るさが、上下する割合
  };
  // 火: 根もと x, y / 高さ / はば
  const HI = [128, 740, 92, 30];
  // つるした草の束: つけ根 x, y / 束を包むだ円のまんなか x, y / だ円の半径 x, y / ゆれの大きさ（1 がふつう） / 時のずれ
  const KUSA = [
    [42, 0,    45, 95,   58, 110, 1.0, 0.0],
    [140, 30,  140, 150, 62, 125, 0.8, 1.7],
    [232, 70,  234, 160, 44, 100, 1.1, 3.1],
    [345, 0,   345, 80,  62, 95,  0.9, 4.4],
    [432, 0,   432, 38,  40, 46,  1.0, 0.9],
    [630, 0,   630, 38,  40, 46,  1.0, 2.6],
    [792, 0,   792, 95,  46, 105, 0.9, 5.2],
    [868, 0,   868, 95,  40, 105, 1.0, 3.8],
    [935, 0,   935, 45,  34, 55,  1.1, 1.2]
  ];

  const VS = "attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }";
  const N = KUSA.length;
  const FS = [
    "precision mediump float;",
    "varying vec2 v; uniform sampler2D e; uniform float t; uniform float miru;",
    "uniform vec4 ka[" + N + "]; uniform vec4 kb[" + N + "]; uniform vec4 hi; uniform vec4 tune;",
    "const vec2 S = vec2(" + W + ".0, " + H + ".0);",
    "void main(){",
    "  vec2 px = v * S;", // 絵のピクセル
    "  vec2 src = px; vec3 iro = vec3(0.0);",
    // つるした草: つけ根を軸に、少しだけ回す。だ円のふちに向かって、動きを 0 にする
    "  for (int i = 0; i < " + N + "; i++) {",
    "    vec2 d = (px - ka[i].zw) / kb[i].xy; float r = dot(d, d);",
    "    float w = 1.0 - smoothstep(0.45, 1.0, r);",
    "    if (w > 0.0) {",
    "      float f = kb[i].w;",
    "      float a = tune.x * kb[i].z * (sin(t * 0.9 + f) + 0.35 * sin(t * 2.3 + f * 1.7)) * w;",
    "      vec2 q = px - ka[i].xy; float c = cos(a), s = sin(a);",
    "      src = ka[i].xy + vec2(c * q.x - s * q.y, s * q.x + c * q.y);",
    "      iro = vec3(0.0, 0.5 * w, 0.0);",
    "    }",
    "  }",
    // 火: 根もとは動かさず、先ほど大きく、横にゆれる。高さも、少しのびちぢみする
    "  vec2 h = vec2(px.x - hi.x, hi.y - px.y);", // 根もとから、右と上
    "  float hy = h.y / hi.z;",
    "  float hw = (1.0 - smoothstep(0.6, 1.3, abs(h.x) / hi.w)) * smoothstep(-0.05, 0.1, hy) * (1.0 - smoothstep(1.0, 1.35, hy));",
    "  float chira = sin(t * 7.3) * 0.5 + sin(t * 11.9 + 1.3) * 0.3 + sin(t * 3.1 + 0.4) * 0.6;",
    "  if (hw > 0.0) {",
    "    float k = clamp(hy, 0.0, 1.3);",
    "    src.x -= tune.y * chira * k * k * hw;",
    "    src.y = hi.y - h.y / (1.0 + tune.z * (sin(t * 5.1) * 0.6 + sin(t * 8.7 + 2.0) * 0.4) * hw);",
    "    iro = vec3(0.6 * hw, 0.0, 0.0);",
    "  }",
    "  vec3 c3 = texture2D(e, src / S).rgb;",
    // 明かりのゆれ: 火のまわりだけ、絵の明るさを、かけ算で上下させる
    "  vec2 g = (px - vec2(hi.x, hi.y - hi.z * 0.5)) / S.x;",
    "  float chikasa = 1.0 / (1.0 + dot(g, g) * 9.0);",
    "  c3 *= 1.0 + tune.w * (chira * 0.55 + sin(t * 1.3) * 0.45) * chikasa;",
    "  gl_FragColor = vec4(c3 + iro * miru, 1.0);",
    "}"
  ].join("\n");

  let cv = null, gl = null, uT = null, raf = 0, t0 = 0, ng = false;

  function youi(src) {
    const im = new Image();
    im.onload = function () {
      try {
        cv = document.createElement("canvas");
        cv.className = "manabu-e";
        cv.setAttribute("aria-hidden", "true");
        gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
        if (!gl) { ng = true; return; }
        const sh = function (type, s) { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
        const p = gl.createProgram();
        gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        gl.useProgram(p);
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(p, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        const U = function (n) { return gl.getUniformLocation(p, n); };
        gl.uniform1i(U("e"), 0); gl.uniform1f(U("miru"), MIRU);
        const ka = [], kb = [];
        KUSA.forEach(function (k) { ka.push(k[0], k[1], k[2], k[3]); kb.push(k[4], k[5], k[6], k[7]); });
        gl.uniform4fv(U("ka"), new Float32Array(ka)); gl.uniform4fv(U("kb"), new Float32Array(kb));
        gl.uniform4f(U("hi"), HI[0], HI[1], HI[2], HI[3]);
        gl.uniform4f(U("tune"), TUNE.kusaYure, TUNE.hiYure, TUNE.hiNobi, TUNE.akari);
        uT = U("t");
        cv.addEventListener("webglcontextlost", yameru);
        box.appendChild(cv);
        hajimeru();
      } catch (err) { yameru(); }
    };
    im.src = src;
  }
  function yameru() { // うまく動かないときは、外して、止まった絵にもどす
    ng = true; cancelAnimationFrame(raf); raf = 0;
    if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
  }
  function fit() {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.min(900, Math.round(r.width * dpr))), h = Math.round(w * H / W);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
  }
  function tick(now) {
    raf = 0;
    if (ng || !scene.classList.contains("manabu-on")) return;
    if (!t0) t0 = now;
    fit();
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    raf = requestAnimationFrame(tick);
  }
  // 確かめる用: 時（秒）を決めて、1こまだけ描く
  window.MANABU = { draw: function (sec) { if (!cv || ng) return false; fit(); gl.uniform1f(uT, sec); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return [cv.width, cv.height]; } };
  function hajimeru() { if (!raf && cv && !ng && scene.classList.contains("manabu-on")) raf = requestAnimationFrame(tick); }

  // 絵が出たら、動かしはじめる
  new MutationObserver(function () {
    if (!scene.classList.contains("manabu-on") || ng) return;
    if (cv) { hajimeru(); return; }
    const m = /url\(["']?([^"')]+)["']?\)/.exec(box.style.backgroundImage || "");
    if (m && !youi.done) { youi.done = true; youi(m[1]); }
  }).observe(scene, { attributes: true, attributeFilter: ["class"] });
})();
