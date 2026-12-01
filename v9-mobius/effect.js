/* ==========================================================================
   莫比乌斯环 · 特效
   WebGL 纸带：作品标题印在一条只有一面的纸带上，走两圈才回到起点
   一只"蚂蚁"沿中线一直走，永远不会翻过边缘；首页滚到底会翻面回到开头
   ========================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  const SITE = window.SITE || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const TC = { project: "#1F2BD8", article: "#0E1116", video: "#E5322D", blog: "#0A8F6A" };
  let ITEMS = [];
  const MB = { god: false, flow: 0 };
  window.MOBIUS = MB;

  /* ==========================================================================
     纸带贴图：一条长长的纸，正反两面连起来是同一行字
     ========================================================================== */
  function stripTexture() {
    const W = 4096, H = 256, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d");
    g.fillStyle = "#F6F6F2"; g.fillRect(0, 0, W, H);
    // 纸纹
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.035})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 1); }
    // 边线
    g.fillStyle = "#0E1116"; g.fillRect(0, 10, W, 3); g.fillRect(0, H - 13, W, 3);
    // 刻度
    for (let x = 0; x < W; x += 32) { g.fillRect(x, 13, 1.5, x % 256 ? 8 : 18); g.fillRect(x, H - 13 - (x % 256 ? 8 : 18), 1.5, x % 256 ? 8 : 18); }
    // 标题一路写下去
    const list = ITEMS.length ? ITEMS : [{ title: "莫比乌斯环", type: "project" }];
    g.textBaseline = "middle"; g.font = "900 104px 'Noto Sans SC', sans-serif";
    let x = 40, i = 0;
    while (x < W - 40) {
      const it = list[i % list.length]; i++;
      const t = String(it.title).split(/[：:]/)[0];
      g.fillStyle = TC[it.type] || "#0E1116"; g.fillRect(x, H / 2 - 14, 28, 28);
      x += 48;
      g.fillStyle = "#0E1116";
      const w = g.measureText(t).width;
      if (x + w > W - 40) break;
      g.fillText(t, x, H / 2 + 6); x += w + 56;
    }
    return c;
  }

  const VS = `
  attribute vec2 aUV;
  uniform float uW, uAspect, uZoom, uWob, uTime;
  uniform mat3 uRot;
  uniform vec2 uShift;
  varying vec3 vN, vV;
  varying vec2 vUV;
  vec3 mob(float u, float v) {
    float w = uW * (1.0 + uWob * 0.35 * sin(u * 3.0 + uTime * 2.0));
    float r = 1.0 + v * w * cos(u * 0.5);
    return vec3(r * cos(u), v * w * sin(u * 0.5), r * sin(u));
  }
  void main() {
    float u = aUV.x, v = aUV.y, e = 0.003;
    vec3 P = mob(u, v);
    vec3 N = normalize(cross(mob(u + e, v) - mob(u - e, v), mob(u, v + e) - mob(u, v - e)) + 1e-6);
    vec3 p = uRot * P;
    vN = uRot * N;
    vec3 cam = vec3(0.0, 0.0, 4.2 / uZoom);
    vV = normalize(cam - p);
    vUV = aUV;
    float z = cam.z - p.z;
    gl_Position = vec4(p.x / uAspect * 2.2 / z + uShift.x, p.y * 2.2 / z + uShift.y, (z - 1.0) / 10.0, 1.0);
  }`;
  const FS = `
  precision mediump float;
  uniform sampler2D uT;
  uniform float uOff, uInk;
  varying vec3 vN, vV;
  varying vec2 vUV;
  void main() {
    float U = vUV.x, V = vUV.y;
    // 背面就是"再走一圈"的正面：U 加一圈，V 翻过来
    if (!gl_FrontFacing) { U += 6.2831853; V = -V; }
    vec2 tc = vec2(1.0 - fract(U / 12.5663706 + uOff), V * 0.5 + 0.5);
    vec3 paper = texture2D(uT, tc).rgb;
    vec3 N = normalize(vN), Vv = normalize(vV);
    if (dot(N, Vv) < 0.0) N = -N;
    vec3 L = normalize(vec3(0.4, 0.9, 0.6));
    float d = max(dot(N, L), 0.0);
    float rim = pow(1.0 - abs(dot(N, Vv)), 3.0);
    vec3 col = paper * (0.52 + 0.55 * d) + rim * 0.08;
    col = mix(col, vec3(1.0) - col, uInk);
    gl_FragColor = vec4(col, 1.0);
  }`;

  function makeGL(canvas) {
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(x)); return null; } return x; };
    const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS); if (!v || !f) return null;
    const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p);
    const NU = 300, NV = 10, uv = [], idx = [];
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) uv.push((i / NU) * TAU, (j / NV) * 2 - 1);
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, "aUV"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, stripTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const U = {}; ["uW", "uAspect", "uZoom", "uRot", "uShift", "uT", "uOff", "uInk", "uWob", "uTime"].forEach((n) => (U[n] = gl.getUniformLocation(p, n)));
    gl.uniform1i(U.uT, 0);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    return { gl, U, count: idx.length };
  }
  function rotMat(yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy];
  }
  const mob = (u, v, w) => { const r = 1 + v * w * Math.cos(u / 2); return [r * Math.cos(u), v * w * Math.sin(u / 2), r * Math.sin(u)]; };
  function mobN(u, w) {
    const e = 0.002, a = mob(u + e, 0, w), b = mob(u - e, 0, w), c = mob(u, e, w), d = mob(u, -e, w);
    const du = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dv = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    const n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]], l = Math.hypot(...n) || 1;
    return n.map((x) => x / l);
  }
  const mul = (m, p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];

  /* ==========================================================================
     首屏
     ========================================================================== */
  let hero = null;
  function mountHero(el) {
    const box = el.querySelector(".hero-fx");
    const under = document.createElement("canvas"); box.appendChild(under);
    const c = document.createElement("canvas"); c.className = "mb-gl"; box.appendChild(c);
    const over = document.createElement("canvas"); over.className = "mb-over"; box.appendChild(over);
    const gu = under.getContext("2d"), go = over.getContext("2d");
    const R = makeGL(c);
    const ht = el.querySelector(".hero-title"); if (ht && ht.textContent.includes("，")) ht.innerHTML = ht.textContent.split("，").map((x, i, a) => x + (i < a.length - 1 ? "，" : "")).join("<br>");
    const read = document.createElement("div"); read.className = "mb-read";
    read.innerHTML = `<span>小蚂蚁已经走了</span><b>0.00 圈</b><em>一次也没有翻过纸的边</em>`;
    el.appendChild(read);
    const st = { el, c, R, yaw: 0.55, pitch: 0.55, vy: 0.0024, vp: 0, drag: null, t0: performance.now(), running: false, visible: true, raf: 0, ant: 0, trail: [] };
    hero = st;
    function size() {
      const d = Math.min(devicePixelRatio || 1, 2), r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.narrow = st.w < 760; st.d = d;
      [c, under, over].forEach((cv) => { cv.width = st.w * d; cv.height = st.h * d; });
      gu.setTransform(d, 0, 0, d, 0, 0); go.setTransform(d, 0, 0, d, 0, 0);
      if (R) R.gl.viewport(0, 0, c.width, c.height);
      st.cx = st.narrow ? st.w * 0.5 : st.w * 0.67; st.cy = st.narrow ? st.h * 0.27 : st.h * 0.5;
      if (!st.running) draw(performance.now());
    }
    function project(p, rot, zoom) {
      const q = mul(rot, p), z = 4.2 / zoom - q[2];
      const nx = (q[0] / (st.w / st.h)) * 2.2 / z + ((st.cx / st.w) * 2 - 1), ny = q[1] * 2.2 / z + (1 - (st.cy / st.h) * 2);
      return [(nx + 1) / 2 * st.w, (1 - ny) / 2 * st.h, q[2]];
    }
    function draw(now) {
      const t = (now - st.t0) / 1000, live = enabled && !reduce;
      if (!st.drag) { st.yaw += st.vy; st.vy += ((MB.god ? 0.01 : 0.0024) - st.vy) * 0.02; st.pitch += st.vp; st.vp *= 0.92; st.pitch += (0.55 - st.pitch) * 0.01; }
      if (live) { MB.flow += MB.god ? 0.0018 : 0.00035; st.ant += MB.god ? 0.012 : 0.004; }
      const zoom = st.narrow ? 0.76 : 1.04, w = 0.42, rot = rotMat(st.yaw, st.pitch);
      // 地面影子
      gu.clearRect(0, 0, st.w, st.h);
      const sy = st.cy + Math.min(st.w, st.h) * 0.34, rw = Math.min(st.w, st.h) * 0.36;
      const sg = gu.createRadialGradient(st.cx, sy, 0, st.cx, sy, rw); sg.addColorStop(0, "rgba(14,17,22,.2)"); sg.addColorStop(1, "rgba(14,17,22,0)");
      gu.save(); gu.translate(st.cx, sy); gu.scale(1, 0.16); gu.translate(-st.cx, -sy); gu.fillStyle = sg; gu.beginPath(); gu.arc(st.cx, sy, rw, 0, TAU); gu.fill(); gu.restore();
      if (R) {
        const { gl, U } = R;
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform1f(U.uW, w); gl.uniform1f(U.uAspect, st.w / st.h); gl.uniform1f(U.uZoom, zoom);
        gl.uniformMatrix3fv(U.uRot, false, new Float32Array(rot));
        gl.uniform2f(U.uShift, (st.cx / st.w) * 2 - 1, 1 - (st.cy / st.h) * 2);
        gl.uniform1f(U.uOff, MB.flow); gl.uniform1f(U.uInk, MB.god ? 1 : 0);
        gl.uniform1f(U.uWob, MB.god ? 1 : 0); gl.uniform1f(U.uTime, t);
        gl.drawElements(gl.TRIANGLES, R.count, gl.UNSIGNED_SHORT, 0);
      }
      // 小蚂蚁：沿中线走，走一圈之后出现在"背面"，再走一圈回到原处
      go.clearRect(0, 0, st.w, st.h);
      const A = st.ant % (2 * TAU), u = A % TAU, side = A < TAU ? 1 : -1, n = mobN(u, w);
      const p0 = mob(u, 0, w), pos = [p0[0] + n[0] * side * 0.03, p0[1] + n[1] * side * 0.03, p0[2] + n[2] * side * 0.03];
      const s = project(pos, rot, zoom);
      st.trail.push(s); if (st.trail.length > 70) st.trail.shift();
      for (let i = 1; i < st.trail.length; i++) { const a = st.trail[i - 1], b = st.trail[i]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 40) continue; go.strokeStyle = `rgba(229,50,45,${(i / st.trail.length) * 0.6})`; go.lineWidth = 2; go.beginPath(); go.moveTo(a[0], a[1]); go.lineTo(b[0], b[1]); go.stroke(); }
      const front = s[2] > -0.35;
      go.globalAlpha = front ? 1 : 0.35;
      go.fillStyle = "#E5322D"; go.shadowColor = "#E5322D"; go.shadowBlur = 12; go.beginPath(); go.arc(s[0], s[1], 5, 0, TAU); go.fill(); go.shadowBlur = 0;
      go.globalAlpha = 1;
      read.querySelector("b").textContent = `${(st.ant / TAU).toFixed(2)} 圈`;
      read.querySelector("em").textContent = A < TAU ? "现在在“正面”" : "现在在“背面”，但它一次也没翻过纸的边";
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; const f = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(f); }; st.raf = requestAnimationFrame(f); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); }
    }
    st.loop = loop;
    c.addEventListener("pointerdown", (e) => { st.drag = { x: e.clientX, y: e.clientY, yaw: st.yaw, pitch: st.pitch, lx: e.clientX, ly: e.clientY }; c.setPointerCapture?.(e.pointerId); c.classList.add("dragging"); });
    c.addEventListener("pointermove", (e) => {
      if (!st.drag) return;
      st.yaw = st.drag.yaw + (e.clientX - st.drag.x) * 0.008;
      st.pitch = Math.max(-1.3, Math.min(1.3, st.drag.pitch + (e.clientY - st.drag.y) * 0.006));
      st.vy = (e.clientX - st.drag.lx) * 0.0015; st.vp = (e.clientY - st.drag.ly) * 0.001; st.drag.lx = e.clientX; st.drag.ly = e.clientY;
      if (!st.running) draw(performance.now());
    });
    const up = () => { st.drag = null; c.classList.remove("dragging"); };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
    st.onResize = size; addEventListener("resize", size);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); }); st.io.observe(el);
    size(); loop();
  }
  function unmountHero() {
    if (!hero) return; hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect(); removeEventListener("resize", hero.onResize);
    const l = hero.R && hero.R.gl.getExtension("WEBGL_lose_context"); if (l) l.loseContext(); hero = null;
  }

  /* ==========================================================================
     页面：首页底部"接着走"，翻面回到开头
     ========================================================================== */
  function enhance() {
    const main = document.getElementById("main");
    if (document.body.dataset.view === "home" && !main.querySelector(".mb-loop")) {
      const box = document.createElement("section"); box.className = "mb-loop wrap";
      box.innerHTML = `<div class="mb-loop-band" aria-hidden="true"><span>${ITEMS.map((x) => String(x.title).split(/[：:]/)[0]).join("　")}</span></div>
        <h2>到底了吗？</h2><p>在一条莫比乌斯带上没有尽头。接着往下走，你会从背面回到开头。</p>
        <button class="btn btn-solid mb-flip-btn" type="button">接着走，翻到背面</button>`;
      main.appendChild(box);
      box.querySelector("button").addEventListener("click", flip);
    }
    // 卡片翻面
    main.querySelectorAll(".card a").forEach((a) => { if (!a.querySelector(".mb-edge")) { const e = document.createElement("span"); e.className = "mb-edge"; e.setAttribute("aria-hidden", "true"); a.appendChild(e); } });
  }
  function flip() {
    const root = document.documentElement;
    if (reduce || !enabled) { scrollTo(0, 0); return; }
    root.classList.add("mb-flipping");
    window.FXKIT?.audio?.play?.("open");
    setTimeout(() => { scrollTo({ top: 0, behavior: "instant" }); root.classList.add("mb-flipped"); }, 650);
    setTimeout(() => { root.classList.remove("mb-flipping", "mb-flipped"); }, 1400);
  }

  /* ==========================================================================
     封面：一条扭了半圈的纸带
     ========================================================================== */
  let seq = 0;
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "mobius")), id = "mb" + (seq++).toString(36), col = TC[x.type] || "#0E1116";
    const W = 400, H = Math.round(400 * ratio), cx = W / 2, cy = H / 2 - 6, S = Math.min(W * 0.26, H * 0.52);
    const rot = rotMat(r() * TAU, 0.75 + r() * 0.35), N = 96, quads = [];
    const L = [0.4, 0.85, 0.35];
    for (let i = 0; i < N; i++) {
      const u0 = (i / N) * TAU, u1 = ((i + 1) / N) * TAU;
      const P = [mob(u0, -1, 0.42), mob(u1, -1, 0.42), mob(u1, 1, 0.42), mob(u0, 1, 0.42)].map((p) => mul(rot, p));
      const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], e2 = [P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2]];
      let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
      if (n[2] < 0) n = n.map((q) => -q);
      const d = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
      const z = (P[0][2] + P[1][2] + P[2][2] + P[3][2]) / 4;
      const sh = Math.round(130 + d * 118);
      quads.push({ z, pts: P.map((p) => [cx + p[0] * S, cy - p[1] * S]), fill: i % 8 === 0 ? col : `rgb(${sh},${sh},${Math.min(255, sh + 6)})` });
    }
    quads.sort((p, q) => p.z - q.z);
    const face = quads.map((q) => `<path d="M${q.pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L")}Z" fill="${q.fill}" stroke="${q.fill}" stroke-width=".7"/>`).join("");
    const a = S, b = 0;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><radialGradient id="${id}" cx="50%" cy="60%" r="70%"><stop offset="0" stop-color="#EEF0F4"/><stop offset="1" stop-color="#C9CED8"/></radialGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#${id})"/>
      <ellipse cx="${cx}" cy="${cy + S * 0.75}" rx="${S * 0.95}" ry="10" fill="#0E1116" opacity=".1"/>${face}</svg>`;
  }

  /* ==========================================================================
     fxkit 扩展
     ========================================================================== */
  // 回文琶音：正着弹和倒着弹是同一段
  const PAL = [392, 523.3, 659.3, 784, 659.3, 523.3, 392];
  window.FXKIT_EXT = window.FXKIT_EXT || {};
  window.FXKIT_EXT.mobius = {
    label: "莫比乌斯环",
    ui: { bg: "rgba(246,246,242,.97)", fg: "#0E1116", accent: "#1F2BD8", line: "rgba(14,17,22,.14)", radius: "6px" },
    tilt: ".feature, .card a",
    magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .ht, .view-toggle button",
    reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head, .mb-loop",
    hoverSel: "a, button",
    colors: () => ["#1F2BD8", "#E5322D", "#0E1116"],
    css: `
      html[data-kit=mobius] .kit-cursor .a{width:34px;height:14px;margin:-7px -17px;border:1.5px solid #0E1116;border-radius:2px;animation:mb-cur 3s linear infinite}
      @keyframes mb-cur{0%{transform:rotateX(0)}50%{transform:rotateX(180deg)}100%{transform:rotateX(360deg)}}
      html[data-kit=mobius] .kit-cursor .b{width:6px;height:6px;margin:-3px;border-radius:50%;background:#E5322D}
      html[data-kit=mobius] .kit-cursor.lock .a{width:52px;height:20px;margin:-10px -26px;border-color:#1F2BD8;background:rgba(31,43,216,.08)}
      html[data-kit=mobius] .kit-in{animation:kin-mobius 1s cubic-bezier(.2,.7,.2,1) both;transform-origin:50% 50%}
      @keyframes kin-mobius{from{opacity:0;transform:perspective(900px) rotateX(-70deg)}}
      .mb-intro{position:absolute;inset:0;display:grid;place-items:center}
      .mb-intro svg{width:min(70vw,620px);overflow:visible}
      .mb-intro p{position:absolute;left:0;right:0;bottom:24%;margin:0;text-align:center;font:500 16px "Noto Sans SC",sans-serif;letter-spacing:.3em;color:#0E1116}`,
    sound: {
      // 极简主义马林巴：正着弹和倒着弹是同一段（回文）
      hover: (a) => a.marimba(a.hz(523.3, a.MODES.major, Math.floor(Math.random() * 7)), { vol: 0.03, len: 0.3 }),
      click: (a, x = 0.5) => { const d = Math.floor(x * 5); [0, 2, 4, 2, 0].forEach((k, i) => a.marimba(a.hz(523.3, a.MODES.major, d + k), { vol: 0.05, len: 0.4, t: i * 0.07 })); },
      route: (a) => [0, 2, 4, 7, 4, 2, 0].forEach((k, i) => a.marimba(a.hz(261.6, a.MODES.major, k + 7), { vol: 0.045, len: 0.4, t: i * 0.06 })),
      open: (a) => { [0, 2, 4, 6, 7, 6, 4, 2, 0].forEach((k, i) => a.marimba(a.hz(261.6, a.MODES.major, k + 7), { vol: 0.045, len: 0.5, t: i * 0.07, pan: (i - 4) / 6 })); },
    },
    ambient(a) {
      return a.music({
        bpm: 108, root: 261.6, mode: a.MODES.major, beats: 4,
        prog: [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]],
        pad: (fs, i) => a.padChord(fs, { dur: i.chordDur, vol: 0.01, type: "triangle", cutoff: 900 }),
        bass: (f) => a.marimba(f, { vol: 0.06, len: 0.9 }),
        // 回文琶音：0 1 2 3 2 1 0 …
        arp: { play: (f, i) => a.marimba(f, { vol: 0.035, len: 0.45, pan: Math.sin(i.i * 0.5) * 0.4 }), pattern: [0, 1, 2, 3, 2, 1, 0, 1], oct: 1, prob: 1 },
        mel: { play: (f) => a.bell(f, { ratio: 1, index: 1.2, dur: 1.4, vol: 0.016, rev: 0.4 }), prob: 0.15, every: 4, lo: 7, hi: 12, oct: 1 },
      });
    },
    trail(api, x, y) { if (Math.random() < 0.35) api.add({ k: "mstr", x, y, a: api.rand(0, TAU), va: api.rand(-0.08, 0.08), vy: api.rand(0.2, 0.7), life: 1, decay: 0.018 }); },
    burst(api, x, y) { for (let i = 0; i < 28; i++) api.add({ k: "lemn", x, y, t: (i / 28) * TAU, s: 0, life: 1, decay: 0.016, c: i % 7 ? "#0E1116" : "#E5322D" }); },
    draw(api, p, a) {
      const g = api.g;
      if (p.k === "mstr") {
        p.a += p.va; p.y += p.vy;
        const sx = Math.cos(p.a);
        g.globalAlpha = a * 0.7; g.fillStyle = sx > 0 ? "#0E1116" : "#1F2BD8";
        g.save(); g.translate(p.x, p.y); g.scale(sx, 1); g.fillRect(-7, -1.5, 14, 3); g.restore();
      }
      if (p.k === "lemn") {
        p.s += (1 - p.s) * 0.08; const R = 60 * p.s, d = 1 + Math.sin(p.t) ** 2;
        const X = p.x + (R * Math.cos(p.t)) / d, Y = p.y + (R * Math.sin(p.t) * Math.cos(p.t)) / d;
        p.t += 0.03; g.globalAlpha = a; g.fillStyle = p.c; g.fillRect(X - 1.5, Y - 1.5, 3, 3);
      }
    },
    async intro(api, { wait, label }) {
      const S = api.stage("#D9DCE3");
      S.el.insertAdjacentHTML("beforeend", `<div class="mb-intro"><svg viewBox="-320 -140 640 280"><path id="mbi" fill="none" stroke="#0E1116" stroke-width="2"/><path id="mbi2" fill="none" stroke="#1F2BD8" stroke-width="2"/></svg><p>把一张纸条扭半圈，首尾粘起来</p></div>${label}`);
      const p1 = S.el.querySelector("#mbi"), p2 = S.el.querySelector("#mbi2"), t0 = performance.now(), dur = 2400;
      api.A.play("open");
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        // 从一条直的纸条，弯成一个圈，同时扭半圈
        const pts = (side) => { let d = ""; for (let i = 0; i <= 120; i++) { const s = i / 120, ang = (s - 0.5) * TAU * e; const R = 260 / Math.max(0.0001, TAU * e) ; const bx = e < 0.02 ? (s - 0.5) * 520 : Math.sin(ang) * R, by = e < 0.02 ? 0 : R - Math.cos(ang) * R - R; const tw = Math.cos(s * Math.PI * e) * 34 * side; d += (i ? "L" : "M") + (bx).toFixed(1) + " " + (by * 0.45 + tw).toFixed(1); } return d; };
        p1.setAttribute("d", pts(1)); p2.setAttribute("d", pts(-1));
        if (k < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(dur + 400);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    },
    saverBg: "#0E1116",
    clockStyle: `font:900 clamp(56px,10vw,130px) "Noto Sans SC",sans-serif;color:#F6F6F2;letter-spacing:-.02em`,
    clockBottom: true,
    saverInit(api, data) { data.yaw = 0; },
    saverFrame(api, x, w, h, t, data) {
      x.fillStyle = "#0E1116"; x.fillRect(0, 0, w, h);
      data.yaw += 0.004; const rot = rotMat(data.yaw, 0.6), S = Math.min(w, h) * 0.24, cx = w / 2, cy = h * 0.36;
      const P = (u, v) => { const q = mul(rot, mob(u, v, 0.38)), z = 4 - q[2]; return [cx + (q[0] * S * 4) / z, cy - (q[1] * S * 4) / z]; };
      for (let j = -4; j <= 4; j++) { x.strokeStyle = j ? "rgba(246,246,242,.22)" : "rgba(229,50,45,.9)"; x.lineWidth = j ? 1 : 2; x.beginPath(); for (let i = 0; i <= 160; i++) { const p = P((i / 160) * TAU * (j ? 1 : 2), j / 4); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } x.stroke(); }
      const A = (t * 0.5) % (2 * TAU), p = P(A % TAU, 0); x.fillStyle = "#E5322D"; x.beginPath(); x.arc(p[0], p[1], 5, 0, TAU); x.fill();
    },
    godName: "无限翻面",
    sig(api, SIG) { SIG.god = (on) => { MB.god = on; }; },
  };

  /* ==========================================================================
     对外接口
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "项目", route: "projects", desc: "做过的东西。每一件都还在转。" },
      article: { name: "文章", title: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "正在纸带上", all: "整条纸带", related: "同一面上的", missing: "这一段纸带是空白的" },
    hint: SITE.question || "",
    footer: "只有一面，也只有一条边。",
    init(ctx) { ITEMS = ctx.items; },
    mountHero, unmountHero, cover, enhance,
    setEnabled(on) { enabled = on; if (hero) hero.loop(); },
  };
})();
