/* ==========================================================================
   克莱因瓶 · 特效
   WebGL 玻璃克莱因瓶（球体吹制成形 → 第四维旋转，颜色＝第四维坐标）
   + 内外表面 + 玻璃折射封面 + fxkit 扩展（玻璃声、气泡、焦散、四维线框屏保）
   ========================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  const SITE = window.SITE || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ==========================================================================
     WebGL 克莱因瓶
     ========================================================================== */
  const VS = `
  attribute vec2 aUV;
  uniform float uMorph, uTheta, uW;
  uniform mat3 uRot;
  uniform float uAspect, uZoom;
  uniform vec2 uShift;
  varying vec3 vN, vV;
  varying float vW;
  varying vec2 vUV;
  const float PI = 3.14159265;
  vec4 klein(float u, float v) {
    float cu = cos(u), su = sin(u), cv = cos(v), sv = sin(v);
    float c2 = cu*cu, c3 = c2*cu, c4 = c2*c2, c5 = c4*cu, c6 = c4*c2, c7 = c6*cu;
    float x = -2.0/15.0*cu*(3.0*cv - 30.0*su + 90.0*c4*su - 60.0*c6*su + 5.0*cu*cv*su);
    float y = -1.0/15.0*su*(3.0*cv - 3.0*c2*cv - 48.0*c4*cv + 48.0*c6*cv - 60.0*su + 5.0*cu*cv*su - 5.0*c3*cv*su - 80.0*c5*cv*su + 80.0*c7*cv*su);
    float z = 2.0/15.0*(3.0 + 5.0*cu*su)*sv;
    vec3 p = (vec3(x, y, z) - vec3(0.153, 2.103, 0.0)) / 2.1;
    p.y = -p.y;                       // 瓶口朝上
    float w = uW * sin(2.0*u);        // 第四维坐标
    return vec4(p, w);
  }
  vec4 pos4(float u, float v) {
    vec4 k = klein(u, v);
    // 第四维旋转：x-w 平面
    float c = cos(uTheta), s = sin(uTheta);
    vec4 r = vec4(k.x*c - k.w*s, k.y, k.z, k.x*s + k.w*c);
    // 球体（吹制前）
    vec3 sp = vec3(sin(u)*cos(v), cos(u), sin(u)*sin(v)) * 0.62;
    return vec4(mix(sp, r.xyz, uMorph), mix(0.0, r.w, uMorph));
  }
  void main() {
    float u = aUV.x, v = aUV.y, e = 0.004;
    vec4 P = pos4(u, v);
    vec3 du = pos4(u + e, v).xyz - pos4(u - e, v).xyz;
    vec3 dv = pos4(u, v + e).xyz - pos4(u, v - e).xyz;
    vec3 N = normalize(cross(du, dv) + 1e-6);
    vec3 p = uRot * P.xyz;
    vN = uRot * N;
    vec3 cam = vec3(0.0, 0.0, 3.4 / uZoom);
    vV = normalize(cam - p);
    vW = P.w; vUV = aUV;
    float z = cam.z - p.z;
    gl_Position = vec4(p.x / uAspect * 2.0 / z + uShift.x, p.y * 2.0 / z + uShift.y, (z - 1.0) / 8.0, 1.0);
  }`;
  const FS = `
  precision mediump float;
  varying vec3 vN, vV;
  varying float vW;
  varying vec2 vUV;
  uniform float uGlow, uTime;
  void main() {
    vec3 N = normalize(vN), V = normalize(vV);
    if (dot(N, V) < 0.0) N = -N;
    float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.2);
    vec3 irid = 0.5 + 0.5 * cos(6.2831 * (vW * 0.45 + fr * 0.55 + vec3(0.0, 0.33, 0.67)));
    vec3 tint = vec3(0.02, 0.45, 0.52);
    vec3 L1 = normalize(vec3(0.6, 0.8, 0.5)), L2 = normalize(vec3(-0.7, 0.2, 0.6));
    float s1 = pow(max(dot(reflect(-L1, N), V), 0.0), 70.0);
    float s2 = pow(max(dot(reflect(-L2, N), V), 0.0), 24.0) * 0.35;
    // 玻璃器皿上的刻度线
    float mk = smoothstep(0.035, 0.0, abs(fract(vUV.x * 3.8197) - 0.5) - 0.465) * 0.35;
    vec3 col = mix(tint, irid, 0.55 + uGlow * 0.4) * (0.35 + fr) + (s1 + s2) * vec3(1.0);
    float a = clamp(0.06 + fr * 0.78 + s1 * 0.9 + mk * 0.25 + uGlow * 0.15, 0.0, 0.96);
    gl_FragColor = vec4(col * a, a);
  }`;

  function makeGL(canvas) {
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    const U = 110, V = 64, uv = [], idx = [];
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) uv.push((i / U) * Math.PI, (j / V) * TAU);
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.useProgram(prog);
    const loc = gl.getAttribLocation(prog, "aUV"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = {}; ["uMorph", "uTheta", "uW", "uRot", "uAspect", "uZoom", "uShift", "uGlow", "uTime"].forEach((n) => (u[n] = gl.getUniformLocation(prog, n)));
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return { gl, u, count: idx.length };
  }
  function rotMat(yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // R = Rx(pitch) * Ry(yaw)，按列存
    return new Float32Array([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
  }

  /* ==========================================================================
     首屏
     ========================================================================== */
  let hero = null;
  const K = { theta: 0, auto: true, god: false };
  window.KLEIN = K;
  function mountHero(el, ctx) {
    const box = el.querySelector(".hero-fx");
    const under = document.createElement("canvas"); under.className = "k-under"; box.appendChild(under);
    const c = document.createElement("canvas"); c.className = "k-gl"; box.appendChild(c);
    const g2 = under.getContext("2d");
    const R = makeGL(c);
    const st = { el, c, under, g2, R, yaw: 0.5, pitch: -0.18, vy: 0.003, vp: 0, drag: null, t0: performance.now(), morph: reduce ? 1 : 0, running: false, visible: true, raf: 0, lastUser: -1e9 };
    hero = st;
    const ht = el.querySelector(".hero-title"); if (ht && ht.textContent.includes("，")) ht.innerHTML = ht.textContent.split("，").map((x, i, a) => x + (i < a.length - 1 ? "，" : "")).join("<br>");
    // 第四维控制
    const panel = document.createElement("div"); panel.className = "k4d";
    panel.innerHTML = `<label for="k4d-r">第四维旋转</label><input id="k4d-r" type="range" min="-180" max="180" step="1" value="0" /><output>θ = 0°</output><p>拖动瓶子换个角度看。颜色代表第四维坐标：交叉处的两层颜色不同，说明在四维里它们根本没有相遇。</p>`;
    el.appendChild(panel);
    const range = panel.querySelector("input"), out = panel.querySelector("output");
    range.addEventListener("input", () => { K.theta = (range.value * Math.PI) / 180; st.lastUser = performance.now(); out.textContent = `θ = ${range.value}°`; if (!st.running) draw(performance.now()); });

    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2), r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.narrow = st.w < 760;
      [c, under].forEach((cv) => { cv.width = st.w * dpr; cv.height = st.h * dpr; });
      g2.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (R) R.gl.viewport(0, 0, c.width, c.height);
      if (!st.running) draw(performance.now());
    }
    function draw(now) {
      const t = (now - st.t0) / 1000;
      if (!reduce && enabled) st.morph = Math.min(1, t / 2.6);
      const m = st.morph < 1 ? 1 - Math.pow(1 - st.morph, 3) : 1;
      if (!st.drag) { st.yaw += st.vy; st.vy += (0.0028 - st.vy) * 0.02; st.pitch += st.vp; st.vp *= 0.92; st.pitch += (-0.18 - st.pitch) * 0.01; }
      if (K.god) K.theta += 0.05;
      else if (K.auto && now - st.lastUser > 6000 && enabled && !reduce) {
        K.theta = Math.sin(t * 0.35) * 1.1;
        const deg = Math.round((K.theta * 180) / Math.PI); range.value = deg; out.textContent = `θ = ${deg}°`;
      }
      const cx = st.narrow ? st.w * 0.5 : st.w * 0.68, cy = st.narrow ? st.h * 0.3 : st.h * 0.48;
      // 投影与焦散（玻璃下面的光斑）
      g2.clearRect(0, 0, st.w, st.h);
      const fy = cy + Math.min(st.w, st.h) * (st.narrow ? 0.26 : 0.36), rw = Math.min(st.w, st.h) * 0.3;
      const sh = g2.createRadialGradient(cx, fy, 0, cx, fy, rw); sh.addColorStop(0, "rgba(14,26,31,.18)"); sh.addColorStop(1, "rgba(14,26,31,0)");
      g2.save(); g2.translate(cx, fy); g2.scale(1, 0.18); g2.translate(-cx, -fy); g2.fillStyle = sh; g2.beginPath(); g2.arc(cx, fy, rw, 0, TAU); g2.fill(); g2.restore();
      g2.globalCompositeOperation = "multiply";
      for (let i = 0; i < 6; i++) {
        const a = t * 0.4 + i * 1.1, rx = cx + Math.cos(a) * rw * 0.45, ry = fy + Math.sin(a * 1.3) * rw * 0.06;
        const hue = (i * 60 + t * 20 + (K.theta * 57)) % 360;
        const gg = g2.createRadialGradient(rx, ry, 0, rx, ry, rw * 0.35); gg.addColorStop(0, `hsla(${hue},80%,70%,.35)`); gg.addColorStop(1, `hsla(${hue},80%,70%,0)`);
        g2.save(); g2.translate(rx, ry); g2.scale(1, 0.25); g2.translate(-rx, -ry); g2.fillStyle = gg; g2.beginPath(); g2.arc(rx, ry, rw * 0.35, 0, TAU); g2.fill(); g2.restore();
      }
      g2.globalCompositeOperation = "source-over";
      if (!R) return drawFallback(t, cx, cy);
      const { gl, u } = R;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.uMorph, m); gl.uniform1f(u.uTheta, K.theta); gl.uniform1f(u.uW, 0.9);
      gl.uniformMatrix3fv(u.uRot, false, rotMat(st.yaw, st.pitch));
      gl.uniform1f(u.uAspect, st.w / st.h); gl.uniform1f(u.uZoom, st.narrow ? 0.62 : 1);
      gl.uniform2f(u.uShift, (cx / st.w) * 2 - 1, 1 - (cy / st.h) * 2);
      gl.uniform1f(u.uGlow, K.god ? 1 : 0); gl.uniform1f(u.uTime, t);
      gl.drawElements(gl.TRIANGLES, R.count, gl.UNSIGNED_SHORT, 0);
    }
    function drawFallback(t, cx, cy) {
      // 没有 WebGL 时：画一个线框
      const s = Math.min(st.w, st.h) * 0.32;
      g2.strokeStyle = "rgba(7,150,166,.5)"; g2.lineWidth = 1;
      for (let j = 0; j < 16; j++) { g2.beginPath(); for (let i = 0; i <= 60; i++) { const p = kleinCPU((i / 60) * Math.PI, (j / 16) * TAU, K.theta); const q = proj(p, st.yaw, st.pitch); i ? g2.lineTo(cx + q[0] * s, cy - q[1] * s) : g2.moveTo(cx + q[0] * s, cy - q[1] * s); } g2.stroke(); }
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; const step = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(step); }; st.raf = requestAnimationFrame(step); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); }
    }
    st.loop = loop;
    // 拖动旋转
    c.addEventListener("pointerdown", (e) => { st.drag = { x: e.clientX, y: e.clientY, yaw: st.yaw, pitch: st.pitch, lx: e.clientX, ly: e.clientY }; c.setPointerCapture?.(e.pointerId); c.classList.add("dragging"); });
    c.addEventListener("pointermove", (e) => {
      if (!st.drag) return;
      st.yaw = st.drag.yaw + (e.clientX - st.drag.x) * 0.008;
      st.pitch = Math.max(-1.2, Math.min(1.2, st.drag.pitch + (e.clientY - st.drag.y) * 0.006));
      st.vy = (e.clientX - st.drag.lx) * 0.0015; st.vp = (e.clientY - st.drag.ly) * 0.001; st.drag.lx = e.clientX; st.drag.ly = e.clientY;
      if (!st.running) draw(performance.now());
    });
    const up = () => { st.drag = null; c.classList.remove("dragging"); };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
    st.onResize = size; addEventListener("resize", size);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); }); st.io.observe(el);
    size(); loop();
  }
  function unmountHero() { if (!hero) return; hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect(); removeEventListener("resize", hero.onResize); const lose = hero.R && hero.R.gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext(); hero = null; }

  // CPU 版本（线框屏保和无 WebGL 时使用）
  function kleinCPU(u, v, theta) {
    const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v);
    const c2 = cu * cu, c3 = c2 * cu, c4 = c2 * c2, c5 = c4 * cu, c6 = c4 * c2, c7 = c6 * cu;
    let x = (-2 / 15) * cu * (3 * cv - 30 * su + 90 * c4 * su - 60 * c6 * su + 5 * cu * cv * su);
    let y = (-1 / 15) * su * (3 * cv - 3 * c2 * cv - 48 * c4 * cv + 48 * c6 * cv - 60 * su + 5 * cu * cv * su - 5 * c3 * cv * su - 80 * c5 * cv * su + 80 * c7 * cv * su);
    let z = (2 / 15) * (3 + 5 * cu * su) * sv;
    x = (x - 0.153) / 2.1; y = -(y - 2.103) / 2.1; z /= 2.1;
    const w = 0.9 * Math.sin(2 * u), c = Math.cos(theta), s = Math.sin(theta);
    return [x * c - w * s, y, z, x * s + w * c];
  }
  function proj(p, yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = p[0] * cy + p[2] * sy, z1 = -p[0] * sy + p[2] * cy;
    const y2 = p[1] * cp - z1 * sp, z2 = p[1] * sp + z1 * cp;
    const k = 3.4 / (3.4 - z2);
    return [x1 * k, y2 * k, z2];
  }

  /* ==========================================================================
     关于页：内表面与外表面
     ========================================================================== */
  function enhanceAbout(main) {
    const about = main.querySelector(".about");
    if (!about || about.dataset.kDone) return;
    about.dataset.kDone = 1;
    const outer = SITE.outer || SITE.intro || "";
    const inner = SITE.inner || "我还在找答案。";
    const box = document.createElement("section");
    box.className = "k-io";
    box.innerHTML = `
      <div class="k-io-fig">
        <svg viewBox="0 0 220 300" aria-hidden="true">
          <path class="k-shape" d="M110 284c-52 0-78-34-78-82 0-44 22-70 46-92 14-13 18-26 18-44 0-24 18-46 44-46s44 20 44 46c0 34-28 46-28 80v40c0 14 8 20 18 26 24 14 36 36 36 60 0 6-1 12-2 12"/>
          <path class="k-shape" d="M150 140c0 30-6 52-18 70-10 16-22 30-22 74"/>
          <path class="k-route" d="M110 284c-52 0-78-34-78-82 0-44 22-70 46-92 14-13 18-26 18-44 0-24 18-46 44-46s44 20 44 46c0 34-28 46-28 80 0 30-6 52-18 70-10 16-22 30-22 74"/>
          <circle class="k-dot" r="6"/>
        </svg>
        <p class="k-io-label">外表面</p>
      </div>
      <div class="k-io-text">
        <div class="k-face k-out"><small>外表面：别人看到的我</small><p></p></div>
        <div class="k-face k-in"><small>内表面：我自己知道的我</small><p></p></div>
        <p class="k-io-note">往下滚，跟着光点走一圈。你会发现，这两段话写在同一个面上。</p>
      </div>`;
    box.querySelector(".k-out p").textContent = outer;
    box.querySelector(".k-in p").textContent = inner;
    about.after(box);
    const route = box.querySelector(".k-route"), dot = box.querySelector(".k-dot"), label = box.querySelector(".k-io-label");
    const L = route.getTotalLength();
    const upd = () => {
      if (!box.isConnected) { removeEventListener("scroll", upd); return; }
      const r = box.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.75 - r.top) / (r.height + innerHeight * 0.3)));
      const pt = route.getPointAtLength(p * L);
      dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y);
      const inside = p > 0.62;
      box.classList.toggle("inside", inside);
      label.textContent = p < 0.5 ? "外表面" : p < 0.62 ? "穿过瓶颈" : "内表面";
    };
    addEventListener("scroll", upd, { passive: true }); upd();
  }

  /* ==========================================================================
     玻璃折射封面
     ========================================================================== */
  const TC = { project: "#0796A6", article: "#6C5CE7", video: "#E8743B", blog: "#3A8D5C" };
  let seq = 0;
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "glass")), id = "kg" + (seq++).toString(36);
    const W = 400, H = Math.round(400 * ratio), col = TC[x.type] || "#0796A6";
    let grid = "";
    for (let gx = 0; gx <= W; gx += 20) grid += `<line x1="${gx}" y1="0" x2="${gx}" y2="${H}"/>`;
    for (let gy = 0; gy <= H; gy += 20) grid += `<line x1="0" y1="${gy}" x2="${W}" y2="${gy}"/>`;
    const cx = W * (0.3 + r() * 0.4), cy = H * (0.35 + r() * 0.3), rr = H * (0.22 + r() * 0.12);
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <filter id="${id}f" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="${(0.006 + r() * 0.008).toFixed(4)}" numOctaves="2" seed="${Math.floor(r() * 999)}"/><feDisplacementMap in="SourceGraphic" scale="${(36 + r() * 30).toFixed(0)}" xChannelSelector="R" yChannelSelector="G"/></filter>
        <radialGradient id="${id}h" cx="30%" cy="25%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></radialGradient>
        <linearGradient id="${id}i" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7FE7F0"/><stop offset=".5" stop-color="${col}"/><stop offset="1" stop-color="#FFB38F"/></linearGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="#F4F7F8"/>
      <g filter="url(#${id}f)">
        <g stroke="#0E1A1F" stroke-opacity=".12" stroke-width="1">${grid}</g>
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rr.toFixed(1)}" fill="url(#${id}i)" opacity=".85"/>
        <text x="${(W * 0.08).toFixed(0)}" y="${(H * 0.88).toFixed(0)}" font-family="JetBrains Mono, monospace" font-size="13" fill="#0E1A1F" fill-opacity=".5">∂(${x.slug.slice(0, 14)}) = ∅</text>
      </g>
      <ellipse cx="${(W * 0.5).toFixed(0)}" cy="${(H * 0.5).toFixed(0)}" rx="${(W * 0.62).toFixed(0)}" ry="${(H * 0.9).toFixed(0)}" fill="url(#${id}h)"/>
    </svg>`;
  }

  /* ==========================================================================
     fxkit 扩展：玻璃声、气泡尾迹、焦散点击、四维线框屏保
     ========================================================================== */
  const glass = (a, f, v = 0.04, d = 1.2) => [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.93, 0.12]].forEach(([m, k], i) => a.tone(f * m, d * (1 - i * 0.18), "sine", v * k));
  window.FXKIT_EXT = window.FXKIT_EXT || {};
  window.FXKIT_EXT.klein = {
    label: "克莱因瓶",
    ui: { bg: "rgba(247,250,251,.96)", fg: "#0E1A1F", accent: "#0796A6", line: "rgba(14,26,31,.14)", radius: "12px" },
    tilt: ".feature, .card a, .k-io",
    magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .ht, .view-toggle button",
    reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head, .k-io",
    hoverSel: "a, button",
    colors: () => ["#0796A6", "#7FE7F0", "#FFB38F", "#6C5CE7"],
    css: `
      html[data-kit=klein] .kit-cursor .a{width:28px;height:28px;margin:-14px;border-radius:50%;border:1.5px solid rgba(7,150,166,.8);box-shadow:inset 0 0 8px rgba(127,231,240,.6),0 0 0 3px rgba(255,179,143,.18)}
      html[data-kit=klein] .kit-cursor .b{width:4px;height:4px;margin:-2px;border-radius:50%;background:#0E1A1F}
      html[data-kit=klein] .kit-cursor.lock .a{width:52px;height:52px;margin:-26px;border-color:rgba(108,92,231,.7);background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.7),rgba(127,231,240,.12) 45%,transparent 70%)}
      html[data-kit=klein] .kit-in{animation:kin-klein 1s cubic-bezier(.2,.7,.2,1) both}
      @keyframes kin-klein{from{opacity:0;transform:translateY(24px) scale(.98);filter:blur(8px) saturate(2)}}
      html.kit-god[data-kit=klein] main{animation:k-god 2s linear infinite}
      @keyframes k-god{to{filter:hue-rotate(360deg)}}`,
    sound: {
      // 玻璃琴：C 利底亚，慢起音的纯正弦，像手指擦过湿杯沿
      hover: (a) => a.bell(a.hz(523.3, a.MODES.lydian, 7 + Math.floor(Math.random() * 7)), { ratio: 2, index: 0.3, dur: 1.4, vol: 0.012, rev: 0.6, pan: Math.random() - 0.5 }),
      click: (a, x = 0.5) => { const d = Math.floor(x * 7); a.glass(a.hz(523.3, a.MODES.lydian, d), { dur: 1.4, vol: 0.04 }); a.glass(a.hz(523.3, a.MODES.lydian, d + 4), { dur: 1.2, vol: 0.022, t: 0.08 }); },
      route: (a) => [0, 2, 4, 6].forEach((d, i) => a.bell(a.hz(523.3, a.MODES.lydian, d + 3), { ratio: 2, index: 0.4, dur: 1.6, vol: 0.02, t: i * 0.07, rev: 0.6 })),
      open: (a) => { a.padChord([261.6, 329.6, 392, 493.9], { dur: 2.4, vol: 0.02, type: "sine", cutoff: 2000 }); [0, 2, 4, 6, 7].forEach((d, i) => a.glass(a.hz(523.3, a.MODES.lydian, d), { dur: 1.6, vol: 0.022, t: 0.2 + i * 0.14 })); },
    },
    ambient(a) {
      return a.music({
        bpm: 56, root: 261.6, mode: a.MODES.lydian, beats: 8,
        prog: [[0, 2, 4, 6], [1, 3, 5, 7], [0, 2, 4, 8], [5, 7, 9, 11]],
        pad: (fs, i) => a.padChord(fs, { dur: i.chordDur, vol: 0.016, type: "sine", uni: 2, spread: 8, cutoff: 2200 }),
        arp: { play: (f) => a.glass(f, { dur: 2.2, vol: 0.022, pan: Math.random() - 0.5 }), pattern: [0, null, null, 2, null, null, 1, null, null, 3, null, null, null, 2, null, null], oct: 1, prob: 0.75 },
        each: () => { if (Math.random() < 0.04) a.drop(rand(900, 1500), { vol: 0.012 }); },
      });
    },
    trail(api, x, y) { if (Math.random() < 0.55) api.add({ k: "kbub", x: x + api.rand(-6, 6), y, vx: api.rand(-0.2, 0.2), vy: -api.rand(0.5, 1.4), r: api.rand(2, 5), life: 1, decay: 0.016, ph: api.rand(0, 6) }); },
    burst(api, x, y) {
      ["127,231,240", "255,179,143", "108,92,231"].forEach((c, i) => api.add({ k: "kring", x: x + (i - 1) * 2, y, r: 4, vr: 3 - i * 0.3, c, life: 1, decay: 0.02 }));
      for (let i = 0; i < 10; i++) api.add({ k: "kbub", x: x + api.rand(-10, 10), y: y + api.rand(-10, 10), vx: api.rand(-1, 1), vy: -api.rand(0.8, 2.4), r: api.rand(2, 6), life: 1, decay: 0.012, ph: api.rand(0, 6) });
      api.A.play("bubble");
    },
    draw(api, p, a) {
      const g = api.g;
      if (p.k === "kbub") { p.ph += 0.15; p.x += Math.sin(p.ph) * 0.3; g.globalAlpha = a * 0.8; g.strokeStyle = "rgba(7,150,166,.8)"; g.lineWidth = 1; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.stroke(); g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.25, 0, TAU); g.fill(); }
      if (p.k === "kring") { p.r += p.vr; g.globalAlpha = a; g.strokeStyle = `rgba(${p.c},${a})`; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.stroke(); }
    },
    async intro(api, { wait, label }) {
      const S = api.stage("#F4F7F8"); S.el.insertAdjacentHTML("beforeend", `<div class="k-intro"><p>一个没有里外之分的瓶子</p></div>${label}`);
      api.A.play("open");
      await wait(1500);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    },
    saverBg: "#0B1418",
    clockStyle: `font:200 clamp(56px,11vw,140px) "Noto Sans SC",sans-serif;letter-spacing:.06em;color:#E9F7F8;text-shadow:0 0 30px rgba(127,231,240,.45)`,
    clockBottom: true,
    saverFrame(api, x, w, h, t) {
      x.fillStyle = "rgba(11,20,24,.35)"; x.fillRect(0, 0, w, h);
      const s = Math.min(w, h) * 0.27, cx = w / 2, cy = h * 0.33, th = t * 0.4, yaw = t * 0.25, pitch = -0.25;
      x.lineWidth = 1;
      for (let j = 0; j < 18; j++) {
        x.beginPath();
        let w4 = 0;
        for (let i = 0; i <= 64; i++) { const p = kleinCPU((i / 64) * Math.PI, (j / 18) * TAU, th); w4 = p[3]; const q = proj(p, yaw, pitch); i ? x.lineTo(cx + q[0] * s, cy - q[1] * s) : x.moveTo(cx + q[0] * s, cy - q[1] * s); }
        x.strokeStyle = `hsla(${(185 + j * 12 + t * 20) % 360},80%,70%,.45)`; x.stroke();
      }
    },
    godName: "第四维全开",
    sig(api, SIG) { SIG.god = (on) => { K.god = on; }; },
  };

  /* ==========================================================================
     对外接口（core.js）
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "项目", route: "projects", desc: "做过的东西。每一件都有一面朝外，一面朝里。" },
      article: { name: "文章", title: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "正在吹制", all: "全部样本", related: "同一块玻璃上", missing: "这里是瓶子的另一面，什么也没有" },
    hint: SITE.question || "",
    footer: "没有里，也没有外。",
    init() {},
    mountHero, unmountHero, cover,
    enhance(root) { if (document.body.dataset.view === "about" || root.querySelector?.(".about")) enhanceAbout(document.getElementById("main")); },
    onRoute(kind) { if (kind === "about") enhanceAbout(document.getElementById("main")); },
    setEnabled(on) { enabled = on; if (hero) hero.loop(); },
  };
})();
