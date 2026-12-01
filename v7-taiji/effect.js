/* ==========================================================================
   太极 · 特效
   WebGL2 流体阴阳（墨被鼠标搅动、再回归平衡）+ 先天八卦盘 + 六十四卦二进制索引
   + 水墨封面 + fxkit 扩展（古琴拨弦、墨滴、阴阳逆转）
   ========================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  const SITE = window.SITE || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ==========================================================================
     八卦与六十四卦
     ========================================================================== */
  // 三爻从下到上；1 为阳
  const TRI = {
    "111": { n: "乾", nat: "天" }, "110": { n: "兑", nat: "泽" }, "101": { n: "离", nat: "火" }, "100": { n: "震", nat: "雷" },
    "011": { n: "巽", nat: "风" }, "010": { n: "坎", nat: "水" }, "001": { n: "艮", nat: "山" }, "000": { n: "坤", nat: "地" },
  };
  const ORDER = ["111", "110", "101", "100", "011", "010", "001", "000"]; // 先天序：乾兑离震巽坎艮坤
  const KW_ORDER = ["111", "100", "010", "001", "000", "011", "101", "110"]; // 乾震坎艮坤巽离兑
  const KW = [
    [1, 25, 6, 33, 12, 44, 13, 10], [34, 51, 40, 62, 16, 32, 55, 54], [5, 3, 29, 39, 8, 48, 63, 60], [26, 27, 4, 52, 23, 18, 22, 41],
    [11, 24, 7, 15, 2, 46, 36, 19], [9, 42, 59, 53, 20, 57, 37, 61], [14, 21, 64, 56, 35, 50, 30, 38], [43, 17, 47, 31, 45, 28, 49, 58],
  ];
  const NAMES = "乾 坤 屯 蒙 需 讼 师 比 小畜 履 泰 否 同人 大有 谦 豫 随 蛊 临 观 噬嗑 贲 剥 复 无妄 大畜 颐 大过 坎 离 咸 恒 遯 大壮 晋 明夷 家人 睽 蹇 解 损 益 夬 姤 萃 升 困 井 革 鼎 震 艮 渐 归妹 丰 旅 巽 兑 涣 节 中孚 小过 既济 未济".split(" ");
  const hexInfo = (bits) => { // bits: 6 位，从下到上
    const lo = bits.slice(0, 3), up = bits.slice(3);
    const num = KW[KW_ORDER.indexOf(up)][KW_ORDER.indexOf(lo)];
    return { bits, num, name: NAMES[num - 1], lo: TRI[lo], up: TRI[up], dec: parseInt(bits.split("").reverse().join(""), 2) };
  };
  const cjk = (s) => (String(s).match(/[一-鿿]/g) || []).length;
  function hexOf(x) {
    const t = { project: "11", article: "10", video: "01", blog: "00" }[x.type] || "00";
    const b3 = String(x.date).slice(0, 4) >= "2026" ? "1" : "0";
    const b4 = (x.tags || []).includes("AI") ? "1" : "0";
    const b5 = x.type === "project" || cjk(x.body) > 400 ? "1" : "0";
    const b6 = x.featured || x.video ? "1" : "0";
    return hexInfo(t + b3 + b4 + b5 + b6);
  }
  const BIT_DESC = ["初爻：项目或文章为阳", "二爻：项目或视频为阳", "三爻：2026 年的为阳", "四爻：带 AI 标签为阳", "五爻：篇幅长为阳", "上爻：精选或有视频为阳"];
  function hexSVG(bits, w = 40, color = "currentColor", gap = 0.28) {
    const h = w * 0.9, lh = h / 11;
    let s = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">`;
    for (let i = 0; i < 6; i++) {
      const y = h - (i * 2 + 1) * lh - lh; // 从下往上
      if (bits[i] === "1") s += `<rect x="0" y="${y.toFixed(1)}" width="${w}" height="${lh.toFixed(1)}" rx="${(lh / 3).toFixed(1)}" fill="${color}"/>`;
      else { const seg = (w * (1 - gap)) / 2; s += `<rect x="0" y="${y.toFixed(1)}" width="${seg.toFixed(1)}" height="${lh.toFixed(1)}" rx="${(lh / 3).toFixed(1)}" fill="${color}"/><rect x="${(w - seg).toFixed(1)}" y="${y.toFixed(1)}" width="${seg.toFixed(1)}" height="${lh.toFixed(1)}" rx="${(lh / 3).toFixed(1)}" fill="${color}"/>`; }
    }
    return s + "</svg>";
  }

  /* ==========================================================================
     WebGL2 流体
     ========================================================================== */
  const VSQ = `#version 300 es
  in vec2 aP; out vec2 vUv;
  void main(){ vUv = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;
  const HEAD = `#version 300 es
  precision highp float; in vec2 vUv; out vec4 o;`;
  const TAIJI = `
  float taiji(vec2 p){
    float e = 0.012;
    float r = length(p);
    float d = smoothstep(e, -e, p.x);
    float a = smoothstep(0.5 + e, 0.5 - e, length(p - vec2(0.0, 0.5)));
    float b = smoothstep(0.5 + e, 0.5 - e, length(p + vec2(0.0, 0.5)));
    d = mix(d, 1.0, a); d = mix(d, 0.0, b);
    d = mix(d, 0.0, smoothstep(0.13 + e, 0.13 - e, length(p - vec2(0.0, 0.5))));
    d = mix(d, 1.0, smoothstep(0.13 + e, 0.13 - e, length(p + vec2(0.0, 0.5))));
    return d * step(r, 1.02);
  }
  vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }`;
  const FS = {
    advect: HEAD + `uniform sampler2D uV, uS; uniform float uDt, uDiss; uniform vec2 uTx;
      void main(){ vec2 c = vUv - uDt * texture(uV, vUv).xy; o = uDiss * texture(uS, c); }`,
    force: HEAD + `uniform sampler2D uV; uniform float uW, uK; uniform vec2 uM, uMV; uniform float uMR;
      void main(){
        vec2 p = (vUv - 0.5) * 2.0; vec2 v = texture(uV, vUv).xy;
        vec2 sw = uW * vec2(-p.y, p.x) * 0.5;
        v += (sw - v) * uK;
        vec2 d = vUv - uM; v += uMV * exp(-dot(d, d) / uMR);
        v *= smoothstep(1.02, 0.96, length(p));
        o = vec4(v, 0.0, 1.0); }`,
    div: HEAD + `uniform sampler2D uV; uniform vec2 uTx;
      void main(){ float l = texture(uV, vUv - vec2(uTx.x, 0)).x, r = texture(uV, vUv + vec2(uTx.x, 0)).x, b = texture(uV, vUv - vec2(0, uTx.y)).y, t = texture(uV, vUv + vec2(0, uTx.y)).y;
        o = vec4(0.5 * (r - l + t - b), 0, 0, 1); }`,
    jac: HEAD + `uniform sampler2D uP, uD; uniform vec2 uTx;
      void main(){ float l = texture(uP, vUv - vec2(uTx.x, 0)).x, r = texture(uP, vUv + vec2(uTx.x, 0)).x, b = texture(uP, vUv - vec2(0, uTx.y)).x, t = texture(uP, vUv + vec2(0, uTx.y)).x;
        o = vec4((l + r + b + t - texture(uD, vUv).x) * 0.25, 0, 0, 1); }`,
    grad: HEAD + `uniform sampler2D uP, uV; uniform vec2 uTx;
      void main(){ float l = texture(uP, vUv - vec2(uTx.x, 0)).x, r = texture(uP, vUv + vec2(uTx.x, 0)).x, b = texture(uP, vUv - vec2(0, uTx.y)).x, t = texture(uP, vUv + vec2(0, uTx.y)).x;
        o = vec4(texture(uV, vUv).xy - 0.5 * vec2(r - l, t - b), 0, 1); }`,
    relax: HEAD + TAIJI + `uniform sampler2D uS; uniform float uA, uK;
      void main(){ vec2 p = (vUv - 0.5) * 2.0; float t = taiji(rot(p, -uA)); float d = texture(uS, vUv).x; o = vec4(mix(d, t, uK), 0, 0, 1); }`,
    init: HEAD + TAIJI + `uniform float uA; void main(){ o = vec4(taiji(rot((vUv - 0.5) * 2.0, -uA)), 0, 0, 1); }`,
    show: HEAD + `uniform sampler2D uS; uniform vec2 uC, uRes; uniform float uR, uT, uInv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 px = vUv * uRes; vec2 p = (px - uC) / uR; float r = length(p);
        float edge = smoothstep(1.0 + 0.012 * n(p * 40.0), 0.985, r);
        if (edge <= 0.0) { o = vec4(0.0); return; }
        float d = texture(uS, p * 0.5 + 0.5).x;
        if (uInv > 0.5) d = 1.0 - d;
        float grain = 0.92 + 0.08 * n(p * 5.0 + uT * 0.03) + 0.04 * n(px * 0.45);
        float wet = smoothstep(0.15, 0.5, d) * smoothstep(0.85, 0.5, d);
        float ink = clamp(d * grain + wet * 0.25, 0.0, 1.0);
        vec3 col = mix(vec3(0.95, 0.94, 0.91), vec3(0.06, 0.06, 0.07), ink);
        float a = edge * (0.12 + 0.88 * ink);
        o = vec4(col * a, a);
      }`,
  };
  function makeFluid(canvas) {
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(x)); return null; } return x; };
    const vs = sh(gl.VERTEX_SHADER, VSQ);
    const P = {};
    for (const k in FS) {
      const f = sh(gl.FRAGMENT_SHADER, FS[k]); if (!f) return null;
      const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, "aP"); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      const U = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); U[info.name] = gl.getUniformLocation(p, info.name); }
      P[k] = { p, U };
    }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const N = 192;
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, N, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; };
    const dbl = () => { let a = tex(), b = tex(); return { get r() { return a; }, get w() { return b; }, swap() { const c = a; a = b; b = c; } }; };
    const F = { gl, P, N, vel: dbl(), dye: dbl(), prs: dbl(), dv: tex() };
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
    return F;
  }
  function run(F, name, target, set) {
    const { gl, P } = F, pr = P[name];
    gl.useProgram(pr.p);
    let unit = 0;
    for (const k in set) {
      const v = set[k], L = pr.U[k]; if (!L) continue;
      if (v && v.t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.t); gl.uniform1i(L, unit++); }
      else if (Array.isArray(v)) gl.uniform2f(L, v[0], v[1]);
      else gl.uniform1f(L, v);
    }
    if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, F.N, F.N); gl.disable(gl.BLEND); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ==========================================================================
     首屏：流体阴阳 + 八卦盘
     ========================================================================== */
  let hero = null;
  const TJ = { god: false };
  window.TAIJI = TJ;
  const TYPE_TRI = { "111": "projects", "000": "articles", "101": "videos", "010": "blog" };
  const TYPE_NAME = { projects: "项目", articles: "文章", videos: "视频", blog: "博客" };
  function baguaSVG() {
    // 先天八卦：乾上 坤下 离左 坎右 兑左上 震左下 巽右上 艮右下（角度：0 为上，顺时针）
    const pos = { "111": 0, "011": 45, "010": 90, "001": 135, "000": 180, "100": 225, "101": 270, "110": 315 };
    let s = `<svg class="tj-bagua" viewBox="-130 -130 260 260" aria-label="先天八卦">
      <circle r="101" fill="none" stroke="currentColor" stroke-width="1.6" class="tj-brush"/>
      <circle r="126" fill="none" stroke="currentColor" stroke-width=".5" stroke-dasharray="1 4" opacity=".5"/>`;
    for (const bits of ORDER) {
      const a = pos[bits], T = TRI[bits], link = TYPE_TRI[bits];
      const lines = [0, 1, 2].map((i) => { const y = -(108 + i * 5.2); return bits[i] === "1" ? `<rect x="-11" y="${y}" width="22" height="3.2" rx="1"/>` : `<rect x="-11" y="${y}" width="9" height="3.2" rx="1"/><rect x="2" y="${y}" width="9" height="3.2" rx="1"/>`; }).join("");
      const val = parseInt(bits.split("").reverse().join(""), 2);
      const label = `<text y="-128" text-anchor="middle" class="tj-name">${T.n}</text><text y="-137.5" text-anchor="middle" class="tj-bin">${bits.split("").reverse().join("")}·${val}</text>`;
      const inner = `<g transform="rotate(${a})" fill="currentColor">${lines}${label}</g>`;
      s += link ? `<a href="#/${link}" class="tj-tri" data-bits="${bits}" aria-label="${T.n}：${TYPE_NAME[link]}"><title>${T.n}（${T.nat}）· ${TYPE_NAME[link]}</title>${inner}</a>` : `<g class="tj-tri muted" data-bits="${bits}"><title>${T.n}（${T.nat}）</title>${inner}</g>`;
    }
    return s + "</svg>";
  }
  function mountHero(el, ctx) {
    const box = el.querySelector(".hero-fx");
    const c = document.createElement("canvas"); box.appendChild(c);
    const ring = document.createElement("div"); ring.className = "tj-ring"; ring.innerHTML = baguaSVG(); el.appendChild(ring);
    const F = makeFluid(c);
    const g2 = F ? null : c.getContext("2d");
    const st = { el, c, F, g2, t0: performance.now(), last: performance.now(), mouse: null, mv: [0, 0], running: false, visible: true, raf: 0, angle: 0 };
    hero = st;
    const title = el.querySelector(".hero-title"); if (title) title.classList.add("tj-vertical");
    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2), r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.narrow = st.w < 760;
      c.width = st.w * dpr; c.height = st.h * dpr; st.dpr = dpr;
      if (g2) g2.setTransform(dpr, 0, 0, dpr, 0, 0);
      st.R = st.narrow ? Math.min(st.w * 0.3, 120) : Math.min(st.w * 0.15, st.h * 0.25);
      st.cx = st.narrow ? st.w * 0.5 : st.w * 0.545; st.cy = st.narrow ? st.R * 1.35 + 30 : st.h * 0.47;
      const k = (st.R * 260) / 101;
      Object.assign(ring.style, { width: k + "px", height: k + "px", left: st.cx - k / 2 + "px", top: st.cy - k / 2 + "px" });
      if (F && !st.inited) { run(F, "init", F.dye.r, { uA: 0 }); run(F, "init", F.dye.w, { uA: 0 }); st.inited = true; }
      if (!st.running) draw(performance.now());
    }
    function step(dt, t) {
      const W = TJ.god ? 1.6 : 0.28;
      st.angle += W * dt;
      let M = [-1, -1], MV = [0, 0];
      if (st.mouse) { M = st.mouse; MV = [st.mv[0] * 0.9, st.mv[1] * 0.9]; st.mv = [0, 0]; }
      run(F, "force", F.vel.w, { uV: F.vel.r, uW: W, uK: 0.03, uM: M, uMV: MV, uMR: 0.0025 }); F.vel.swap();
      run(F, "advect", F.vel.w, { uV: F.vel.r, uS: F.vel.r, uDt: dt, uDiss: 0.995 }); F.vel.swap();
      run(F, "div", F.dv, { uV: F.vel.r, uTx: [1 / F.N, 1 / F.N] });
      for (let i = 0; i < 18; i++) { run(F, "jac", F.prs.w, { uP: F.prs.r, uD: F.dv, uTx: [1 / F.N, 1 / F.N] }); F.prs.swap(); }
      run(F, "grad", F.vel.w, { uP: F.prs.r, uV: F.vel.r, uTx: [1 / F.N, 1 / F.N] }); F.vel.swap();
      run(F, "advect", F.dye.w, { uV: F.vel.r, uS: F.dye.r, uDt: dt, uDiss: 1 }); F.dye.swap();
      run(F, "relax", F.dye.w, { uS: F.dye.r, uA: st.angle, uK: 0.012 }); F.dye.swap();
    }
    function draw(now) {
      const t = (now - st.t0) / 1000, dt = Math.min(0.033, (now - st.last) / 1000 || 0.016); st.last = now;
      if (F) {
        if (st.running) step(dt, t);
        const { gl } = F;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, c.width, c.height);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        run(F, "show", null, { uS: F.dye.r, uC: [st.cx * st.dpr, (st.h - st.cy) * st.dpr], uRes: [c.width, c.height], uR: st.R * st.dpr, uT: t, uInv: TJ.god ? 1 : 0 });
      } else drawFallback(t);
    }
    function drawFallback(t) {
      const g = g2; g.clearRect(0, 0, st.w, st.h);
      st.angle = t * 0.28;
      g.save(); g.translate(st.cx, st.cy); g.rotate(st.angle); const R = st.R;
      g.fillStyle = "#F2F0EA"; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
      g.fillStyle = "#121212"; g.beginPath(); g.arc(0, 0, R, Math.PI / 2, -Math.PI / 2); g.arc(0, -R / 2, R / 2, -Math.PI / 2, Math.PI / 2); g.arc(0, R / 2, R / 2, -Math.PI / 2, Math.PI / 2, true); g.fill();
      g.beginPath(); g.arc(0, -R / 2, R * 0.13, 0, TAU); g.fillStyle = "#F2F0EA"; g.fill();
      g.beginPath(); g.arc(0, R / 2, R * 0.13, 0, TAU); g.fillStyle = "#121212"; g.fill();
      g.restore();
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; st.last = performance.now(); const f = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(f); }; st.raf = requestAnimationFrame(f); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); }
    }
    st.loop = loop;
    let lp = null;
    st.onMove = (e) => {
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const u = ((x - st.cx) / st.R) * 0.5 + 0.5, v = (-(y - st.cy) / st.R) * 0.5 + 0.5;
      if (lp) { st.mv[0] += ((x - lp[0]) / st.R) * 2.2; st.mv[1] += (-(y - lp[1]) / st.R) * 2.2; }
      lp = [x, y]; st.mouse = [u, v];
    };
    st.onLeave = () => { st.mouse = null; lp = null; };
    el.addEventListener("pointermove", st.onMove); el.addEventListener("pointerleave", st.onLeave);
    st.onResize = size; addEventListener("resize", size);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); }); st.io.observe(el);
    size(); loop();
  }
  function unmountHero() { if (!hero) return; hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect(); removeEventListener("resize", hero.onResize); const l = hero.F && hero.F.gl.getExtension("WEBGL_lose_context"); if (l) l.loseContext(); hero = null; }

  /* ==========================================================================
     首页：六十四卦索引
     ========================================================================== */
  let ITEMS = [];
  function enhanceHome(main) {
    const hero = main.querySelector(".hero"); if (!hero || main.querySelector(".gua")) return;
    const all = ITEMS.map((x) => ({ x, h: hexOf(x) }));
    const byBits = {}; all.forEach((o) => (byBits[o.h.bits] = byBits[o.h.bits] || []).push(o));
    const sec = document.createElement("section");
    sec.className = "section wrap gua"; sec.setAttribute("aria-labelledby", "h-gua");
    let grid = "";
    for (const up of ORDER) for (const lo of ORDER) {
      const bits = lo + up, info = hexInfo(bits), n = (byBits[bits] || []).length;
      grid += `<button type="button" class="gua-cell ${n ? "has" : ""}" data-bits="${bits}" aria-label="${info.name}，${n} 篇">${hexSVG(bits, 22)}<span class="gn">${info.name}</span>${n ? `<span class="gc">${n}</span>` : ""}</button>`;
    }
    sec.innerHTML = `
      <div class="section-head"><h2 class="section-title" id="h-gua">六十四卦</h2><p class="section-note">每篇内容按自己的属性，算出属于它的一卦</p></div>
      <div class="gua-wrap">
        <div>
          <div class="gua-grid" role="group" aria-label="六十四卦">${grid}</div>
          <p class="gua-axis">横看下卦，竖看上卦。阴爻是 0，阳爻是 1。莱布尼茨发明二进制时，惊讶地发现这张方阵就是 0 到 63。</p>
        </div>
        <div class="gua-side">
          <p class="gua-label">翻转一爻，就是翻转一个比特</p>
          <div class="gua-yao">${[5, 4, 3, 2, 1, 0].map((i) => `<button type="button" class="yao" data-i="${i}" data-s="any" title="${BIT_DESC[i]}"><span class="yl"></span><small>${["初", "二", "三", "四", "五", "上"][i]}爻</small><em>任意</em></button>`).join("")}</div>
          <p class="gua-readout"><b class="gr-name">任取一卦</b><span class="gr-bits">? ? ? ? ? ?</span></p>
          <ul class="gua-list"></ul>
          <button type="button" class="gua-reset">全部清空</button>
        </div>
      </div>`;
    hero.after(sec);
    const state = ["any", "any", "any", "any", "any", "any"];
    const yaos = Array.from(sec.querySelectorAll(".yao"));
    const render = () => {
      yaos.forEach((b) => { const i = +b.dataset.i; b.dataset.s = state[i]; b.querySelector("em").textContent = { any: "任意", "1": "阳 1", "0": "阴 0" }[state[i]]; });
      const match = (bits) => state.every((s, i) => s === "any" || bits[i] === s);
      sec.querySelectorAll(".gua-cell").forEach((cl) => cl.classList.toggle("off", !match(cl.dataset.bits)));
      const fixed = state.every((s) => s !== "any");
      sec.querySelector(".gr-name").textContent = fixed ? `第 ${hexInfo(state.join("")).num} 卦　${hexInfo(state.join("")).name}` : "任取一卦";
      sec.querySelector(".gr-bits").textContent = state.slice().reverse().map((s) => (s === "any" ? "?" : s)).join(" ") + (fixed ? `　＝ ${hexInfo(state.join("")).dec}` : "");
      const list = all.filter((o) => match(o.h.bits));
      sec.querySelector(".gua-list").innerHTML = list.length ? list.slice(0, 8).map((o) => `<li><a href="#/p/${o.x.slug}" data-type="${o.x.type}">${hexSVG(o.h.bits, 18)}<span><b>${esc(o.x.title)}</b><small>第 ${o.h.num} 卦　${o.h.name}</small></span></a></li>`).join("") + (list.length > 8 ? `<li class="more">还有 ${list.length - 8} 篇</li>` : "") : `<li class="none">此卦尚无内容。空着，也是一种卦象。</li>`;
    };
    yaos.forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.i; state[i] = { any: "1", "1": "0", "0": "any" }[state[i]]; window.FXKIT?.audio?.play("click", (i + 1) / 7); render(); }));
    sec.querySelectorAll(".gua-cell").forEach((cl) => cl.addEventListener("click", () => { cl.dataset.bits.split("").forEach((b, i) => (state[i] = b)); render(); }));
    sec.querySelector(".gua-reset").addEventListener("click", () => { state.fill("any"); render(); });
    render();
  }
  function enhanceDetail(main) {
    const head = main.querySelector(".d-head"); if (!head || head.querySelector(".gua-badge")) return;
    const m = location.hash.match(/^#\/p\/(.+)$/); const x = m && ITEMS.find((i) => i.slug === decodeURIComponent(m[1])); if (!x) return;
    const h = hexOf(x);
    const b = document.createElement("div"); b.className = "gua-badge";
    b.innerHTML = `${hexSVG(h.bits, 34)}<div><b>第 ${h.num} 卦　${h.name}</b><small>上${h.up.n}下${h.lo.n}　二进制 ${h.bits.split("").reverse().join("")}　＝ ${h.dec}</small></div>`;
    head.prepend(b);
  }

  /* ==========================================================================
     水墨封面
     ========================================================================== */
  let seq = 0;
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "ink")), id = "tj" + (seq++).toString(36), h = hexOf(x);
    const W = 400, H = Math.round(400 * ratio);
    // 远山
    let hills = "";
    for (let k = 0; k < 3; k++) {
      const base = H * (0.55 + k * 0.14), amp = H * (0.18 - k * 0.04);
      let d = `M0 ${H}L0 ${base.toFixed(0)}`;
      for (let xx = 0; xx <= W; xx += 20) d += ` L${xx} ${(base - Math.abs(Math.sin(xx * 0.012 + r() * 6 + k)) * amp - r() * 8).toFixed(1)}`;
      hills += `<path d="${d} L${W} ${H}Z" fill="#141414" fill-opacity="${(0.12 + k * 0.14).toFixed(2)}" filter="url(#${id}b)"/>`;
    }
    const seal = String(x.title).replace(/[^一-鿿]/g, "").slice(0, 1) || "田";
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <filter id="${id}b" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="3" seed="${Math.floor(r() * 99)}"/><feDisplacementMap in="SourceGraphic" scale="14"/><feGaussianBlur stdDeviation="1.2"/></filter>
        <filter id="${id}p"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .93  0 0 0 0 .92  0 0 0 0 .88  0 0 0 -.9 1"/></filter>
      </defs>
      <rect width="${W}" height="${H}" fill="#EFEDE6"/>
      <rect width="${W}" height="${H}" filter="url(#${id}p)" opacity=".5"/>
      <circle cx="${(W * (0.2 + r() * 0.25)).toFixed(0)}" cy="${(H * 0.28).toFixed(0)}" r="${(H * 0.1).toFixed(0)}" fill="#B23A2B" fill-opacity=".75" filter="url(#${id}b)"/>
      ${hills}
      <g transform="translate(${W - 74} ${H * 0.18})" opacity=".9">${hexSVG(h.bits, 46, "#141414").replace("<svg", "<svg x='0' y='0'")}</g>
      <g transform="translate(${W - 66} ${H - 58})"><rect width="34" height="34" rx="3" fill="#B23A2B"/><text x="17" y="25" text-anchor="middle" font-family="Ma Shan Zheng, Noto Serif SC, serif" font-size="22" fill="#EFEDE6">${esc(seal)}</text></g>
    </svg>`;
  }

  /* ==========================================================================
     fxkit 扩展：古琴（Karplus-Strong 拨弦合成）、墨滴、阴阳逆转
     ========================================================================== */
  const ksCache = new Map();
  function pluck(a, f, v = 0.06, bright = 0.5) {
    if (!a.on || !a.ensure()) return;
    const ctx = a.ctx, key = Math.round(f) + ":" + bright;
    let buf = ksCache.get(key);
    if (!buf) {
      const sr = ctx.sampleRate, len = Math.floor(sr * 2.2), N = Math.max(2, Math.round(sr / f));
      buf = ctx.createBuffer(1, len, sr); const d = buf.getChannelData(0);
      for (let i = 0; i < N; i++) d[i] = (Math.random() * 2 - 1) * (i / N < bright ? 1 : 0.4);
      for (let i = N; i < len; i++) d[i] = 0.996 * 0.5 * (d[i - N] + d[i - N - 1 < 0 ? 0 : i - N - 1]);
      ksCache.set(key, buf);
    }
    const s = ctx.createBufferSource(); s.buffer = buf;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400;
    const g = ctx.createGain(); g.gain.value = v;
    s.connect(lp).connect(g).connect(a.out); s.start();
  }
  const PENTA = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26, 739.99, 880];
  const qing = (a, f = 520, v = 0.03) => [[1, 1], [2.32, 0.6], [4.25, 0.35], [6.3, 0.2]].forEach(([m, k]) => a.tone(f * m, 2.6 * (1 - m * 0.06), "sine", v * k, 0, 0, 0.002));
  window.FXKIT_EXT = window.FXKIT_EXT || {};
  window.FXKIT_EXT.taiji = {
    label: "太极",
    ui: { bg: "rgba(239,237,230,.97)", fg: "#141414", accent: "#B23A2B", line: "rgba(20,20,20,.16)", radius: "2px" },
    tilt: ".feature, .card a",
    magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .ht, .view-toggle button, .yao",
    reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head, .gua-wrap",
    hoverSel: "a, button",
    colors: () => ["#141414", "#3A3A3A", "#B23A2B"],
    css: `
      html[data-kit=taiji] .kit-cursor .a{width:16px;height:16px;margin:-8px;border-radius:50%;background:radial-gradient(circle,#141414 45%,rgba(20,20,20,.35) 70%,transparent 72%)}
      html[data-kit=taiji] .kit-cursor .b{display:none}
      html[data-kit=taiji] .kit-cursor.lock .a{width:40px;height:40px;margin:-20px;background:none;border:2px solid #B23A2B;border-radius:4px;transform:rotate(8deg)}
      html[data-kit=taiji] .kit-in{animation:kin-taiji 1.2s cubic-bezier(.2,.7,.2,1) both}
      @keyframes kin-taiji{from{opacity:0;filter:blur(10px) contrast(2.2);transform:scale(1.015)}}
      html.kit-god[data-kit=taiji] main{filter:invert(1);transition:filter 1.2s}`,
    sound: {
      // 古琴：D 宫调五声，拨弦长余音；磬声点缀
      hover: (a) => a.note(a.hz(293.7, a.MODES.penta, 7 + Math.floor(Math.random() * 5)), { type: "sine", dur: 0.02, attack: 0.002, release: 0.9, vol: 0.014, rev: 0.5 }),
      click: (a, x = 0.5) => a.pluck(a.hz(146.8, a.MODES.penta, 3 + Math.floor(x * 7)), { vol: 0.16, dur: 3.2, damp: 0.998, bright: 0.28, cutoff: 2600, rev: 0.45 }),
      route: (a) => [4, 3, 2].forEach((d, i) => a.pluck(a.hz(146.8, a.MODES.penta, d + 3), { vol: 0.1, dur: 2.6, damp: 0.998, bright: 0.28, cutoff: 2400, t: i * 0.16, rev: 0.45 })),
      open: (a) => { a.bell(392, { ratio: 2.4, index: 1.2, dur: 4, vol: 0.03, rev: 0.6 }); a.pluck(146.8, { vol: 0.12, dur: 3.5, damp: 0.998, bright: 0.25, cutoff: 2000, t: 0.3 }); },
    },
    ambient(a) {
      return a.music({
        bpm: 48, root: 146.8, mode: a.MODES.penta, beats: 8,
        prog: [[0, 2, 4], [3, 5, 7], [1, 3, 5], [0, 2, 4]],
        bass: (f) => a.pluck(f, { vol: 0.11, dur: 4, damp: 0.999, bright: 0.2, cutoff: 900, rev: 0.4 }),
        mel: { play: (f) => a.pluck(f, { vol: 0.09, dur: 3, damp: 0.998, bright: 0.3, cutoff: 2600, rev: 0.45, pan: Math.random() * 0.6 - 0.3 }), prob: 0.4, every: 2, lo: 3, hi: 10, oct: 0, start: 5 },
        each: (i) => { if (i.s === 8 && Math.random() < 0.4) a.bell(i.hz(4, 1), { ratio: 2.4, index: 1, dur: 4, vol: 0.016, rev: 0.7 }); if (Math.random() < 0.05) a.note(i.hz(7 + Math.floor(Math.random() * 4), 1), { dur: 0.02, attack: 0.002, release: 1.2, vol: 0.01, rev: 0.6 }); },
      });
    },
    trail(api, x, y) { if (Math.random() < 0.5) api.add({ k: "tjdot", x: x + api.rand(-3, 3), y: y + api.rand(-3, 3), r: api.rand(1, 3), life: 1, decay: 0.02 }); },
    burst(api, x, y) {
      const pts = Array.from({ length: 22 }, (_, i) => 0.75 + Math.random() * 0.5);
      api.add({ k: "blot", x, y, R: api.rand(18, 30), pts, life: 1, decay: 0.008, t: 0 });
      for (let i = 0; i < 14; i++) { const a = api.rand(0, TAU), d = api.rand(20, 70); api.add({ k: "tjdot", x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: api.rand(1, 4), life: 1, decay: 0.01 }); }
    },
    draw(api, p, a) {
      const g = api.g;
      if (p.k === "tjdot") { g.globalAlpha = a * 0.6; g.fillStyle = "#141414"; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); }
      if (p.k === "blot") {
        p.t++; const k = Math.min(1, p.t / 18), R = p.R * (0.3 + 0.7 * k);
        g.globalAlpha = a * 0.75; g.fillStyle = "#141414"; g.beginPath();
        p.pts.forEach((m, i) => { const ang = (i / p.pts.length) * TAU, rr = R * m; i ? g.lineTo(p.x + Math.cos(ang) * rr, p.y + Math.sin(ang) * rr) : g.moveTo(p.x + Math.cos(ang) * rr, p.y + Math.sin(ang) * rr); });
        g.closePath(); g.fill();
        g.globalAlpha = a * 0.25; g.beginPath(); g.arc(p.x, p.y, R * 1.5, 0, TAU); g.fill();
      }
    },
    async intro(api, { wait, label }) {
      const S = api.stage("#ECEAE3"); S.el.insertAdjacentHTML("beforeend", label);
      const { x, w, h } = S, t0 = performance.now(), R = Math.min(w, h) * 0.22;
      api.A.play("open");
      const frame = () => {
        const t = (performance.now() - t0) / 1000;
        x.fillStyle = "#ECEAE3"; x.fillRect(0, 0, w, h);
        const cx = w / 2, cy = h / 2;
        if (t < 0.7) { const y = -40 + (cy + 40) * Math.pow(t / 0.7, 2); x.fillStyle = "#141414"; x.beginPath(); x.ellipse(cx, y, 9, 13, 0, 0, TAU); x.fill(); }
        else {
          const k = Math.min(1, (t - 0.7) / 0.6), r = R * (1 - Math.pow(1 - k, 3));
          x.fillStyle = "#141414"; x.beginPath();
          for (let i = 0; i <= 64; i++) { const a = (i / 64) * TAU, rr = r * (1 + 0.04 * Math.sin(a * 7 + t * 3) * (1 - k)); i ? x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
          x.fill();
          if (t > 1.3) {
            const s = Math.min(1, (t - 1.3) / 0.7), rot = (t - 1.3) * 0.6;
            x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = "#ECEAE3"; x.globalAlpha = s;
            x.beginPath(); x.arc(0, 0, R * 0.995, -Math.PI / 2, Math.PI / 2); x.arc(0, R / 2, R / 2, Math.PI / 2, -Math.PI / 2, true); x.arc(0, -R / 2, R / 2, Math.PI / 2, -Math.PI / 2); x.fill();
            x.beginPath(); x.arc(0, -R / 2, R * 0.13, 0, TAU); x.fill();
            x.fillStyle = "#141414"; x.beginPath(); x.arc(0, R / 2, R * 0.13, 0, TAU); x.fill();
            x.restore();
          }
        }
        if (t < 2.4) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(2300);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    },
    saverBg: "#ECEAE3",
    clockStyle: `font:400 clamp(60px,11vw,140px) "Ma Shan Zheng","Noto Serif SC",serif;color:#141414`,
    clockBottom: true,
    saverInit(api, data, w, h) { data.dots = Array.from({ length: 90 }, () => ({ a: Math.random() * TAU, r: 0.5 + Math.random() * 0.9, s: 0.0015 + Math.random() * 0.003 })); },
    saverFrame(api, x, w, h, t, data) {
      x.fillStyle = "rgba(236,234,227,.4)"; x.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.38, R = Math.min(w, h) * 0.2, rot = t * 0.25;
      x.save(); x.translate(cx, cy); x.rotate(rot);
      x.fillStyle = "#141414"; x.beginPath(); x.arc(0, 0, R, Math.PI / 2, -Math.PI / 2); x.arc(0, -R / 2, R / 2, -Math.PI / 2, Math.PI / 2); x.arc(0, R / 2, R / 2, -Math.PI / 2, Math.PI / 2, true); x.fill();
      x.strokeStyle = "#141414"; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, R, 0, TAU); x.stroke();
      x.fillStyle = "#ECEAE3"; x.beginPath(); x.arc(0, -R / 2, R * 0.13, 0, TAU); x.fill();
      x.fillStyle = "#141414"; x.beginPath(); x.arc(0, R / 2, R * 0.13, 0, TAU); x.fill();
      x.restore();
      data.dots.forEach((d) => { d.a += d.s; const rr = R * (1.25 + d.r * 0.6), px = cx + Math.cos(d.a) * rr, py = cy + Math.sin(d.a) * rr; x.fillStyle = "rgba(20,20,20,.35)"; x.beginPath(); x.arc(px, py, 1.6, 0, TAU); x.fill(); });
    },
    godName: "阴阳逆转",
    sig(api, SIG) { SIG.god = (on) => { TJ.god = on; }; },
  };

  /* ==========================================================================
     对外接口（core.js）
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "乾　项目", route: "projects", desc: "乾为天，自强不息。做出来的东西。" },
      article: { name: "文章", title: "坤　文章", route: "articles", desc: "坤为地，厚德载物。想清楚之后写下来的长文。" },
      video: { name: "视频", title: "离　视频", route: "videos", desc: "离为火，光明所照。演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "坎　博客", route: "blog", desc: "坎为水，流而不盈。短一点的近况和随手记。" },
    },
    labels: { featured: "当下之卦", all: "全部卦象", related: "同一卦里的", missing: "此处无卦" },
    hint: SITE.question || "",
    footer: "一阴一阳之谓道。",
    init(ctx) { ITEMS = ctx.items; },
    mountHero, unmountHero, cover,
    enhance(root) { const main = document.getElementById("main"); enhanceHome(main); enhanceDetail(main); },
    setEnabled(on) { enabled = on; if (hero) hero.loop(); },
  };
})();
