/* ==========================================================================
   无尽深渊 · 特效
   WebGL 埃舍尔式德罗斯特螺旋（舷窗套舷窗，无限下坠）+ 凝视你的眼睛
   + 深度计 + 海雪 + 视频自反射 + fxkit 扩展（声呐、气泡、下潜开场、深渊回望）
   ========================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  const SITE = window.SITE || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const TC = { project: "#3CF2E2", article: "#7EA6FF", video: "#E94BFF", blog: "#9BFF8A" };
  let ITEMS = [];
  const AB = { gaze: 0, gazeT: 0, depth: 0 };
  window.ABYSS = AB;

  /* ==========================================================================
     背景：海雪与生物荧光
     ========================================================================== */
  const sea = {
    c: null, g: null, w: 0, h: 0, ps: [], glows: [], lastY: 0, raf: 0, running: false,
    init() {
      this.c = document.querySelector(".sky"); this.g = this.c.getContext("2d");
      this.size(); addEventListener("resize", () => this.size());
      document.addEventListener("visibilitychange", () => this.loop());
      this.loop();
    },
    size() {
      const d = Math.min(devicePixelRatio || 1, 2); this.w = innerWidth; this.h = innerHeight;
      this.c.width = this.w * d; this.c.height = this.h * d; this.c.style.width = this.w + "px"; this.c.style.height = this.h + "px"; this.g.setTransform(d, 0, 0, d, 0, 0);
      this.ps = Array.from({ length: Math.round((this.w * this.h) / 5200) }, () => ({ x: Math.random() * this.w, y: Math.random() * this.h, z: 0.3 + Math.random() * 0.7, ph: Math.random() * TAU }));
      if (!this.running) this.frame(performance.now());
    },
    loop() {
      const want = enabled && !reduce && !document.hidden;
      if (want && !this.running) { this.running = true; const f = (t) => { if (!this.running) return; this.frame(t); this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); }
      else if (!want && this.running) { this.running = false; cancelAnimationFrame(this.raf); this.frame(performance.now()); }
    },
    frame(now) {
      const g = this.g, t = now / 1000, dy = scrollY - this.lastY; this.lastY = scrollY;
      g.clearRect(0, 0, this.w, this.h);
      if (this.running && Math.random() < 0.006 && this.glows.length < 4) this.glows.push({ x: Math.random() * this.w, y: Math.random() * this.h, r: 40 + Math.random() * 120, t0: t, c: Math.random() < 0.5 ? "60,242,226" : "233,75,255" });
      this.glows = this.glows.filter((o) => { const k = (t - o.t0) / 5; if (k > 1) return false; const a = Math.sin(k * Math.PI) * 0.12; const gr = g.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r); gr.addColorStop(0, `rgba(${o.c},${a})`); gr.addColorStop(1, `rgba(${o.c},0)`); g.fillStyle = gr; g.fillRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2); return true; });
      for (const p of this.ps) {
        if (this.running) { p.y -= (0.12 + dy * 0.6) * p.z; p.x += Math.sin(t * 0.4 + p.ph) * 0.15 * p.z; }
        if (p.y < -4) { p.y = this.h + 4; p.x = Math.random() * this.w; } if (p.y > this.h + 4) { p.y = -4; p.x = Math.random() * this.w; }
        g.globalAlpha = 0.12 + p.z * 0.35; g.fillStyle = "#BFEFF0"; g.fillRect(p.x, p.y, p.z * 1.6, p.z * 1.6);
      }
      g.globalAlpha = 1;
    },
  };

  /* ==========================================================================
     舷窗贴图：一圈作品标题绕着舷窗
     ========================================================================== */
  const RATIO = 0.42;
  function portholeTexture() {
    const S = 1024, c = document.createElement("canvas"); c.width = c.height = S;
    const g = c.getContext("2d"), C = S / 2, R = S / 2, r = R * RATIO;
    // 底色：深海渐变
    const bg = g.createRadialGradient(C, C, r, C, C, R); bg.addColorStop(0, "#04161C"); bg.addColorStop(0.5, "#06222A"); bg.addColorStop(1, "#020A0E");
    g.fillStyle = bg; g.beginPath(); g.arc(C, C, R, 0, TAU); g.fill();
    // 外圈金属舷窗框
    const rim = g.createRadialGradient(C, C, R * 0.88, C, C, R);
    rim.addColorStop(0, "#020608"); rim.addColorStop(0.35, "#1C3238"); rim.addColorStop(0.55, "#3A5960"); rim.addColorStop(0.75, "#13252A"); rim.addColorStop(1, "#010304");
    g.fillStyle = rim; g.beginPath(); g.arc(C, C, R, 0, TAU); g.arc(C, C, R * 0.88, 0, TAU, true); g.fill();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, x = C + Math.cos(a) * R * 0.94, y = C + Math.sin(a) * R * 0.94; const gr = g.createRadialGradient(x - 3, y - 3, 1, x, y, 9); gr.addColorStop(0, "#7FA3AA"); gr.addColorStop(1, "#0C1A1E"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 8, 0, TAU); g.fill(); }
    // 内圈荧光边
    g.strokeStyle = "rgba(60,242,226,.9)"; g.lineWidth = 3; g.shadowColor = "#3CF2E2"; g.shadowBlur = 24; g.beginPath(); g.arc(C, C, R * 0.875, 0, TAU); g.stroke(); g.shadowBlur = 0;
    // 刻度与深度
    g.strokeStyle = "rgba(191,239,240,.35)"; g.fillStyle = "rgba(191,239,240,.55)"; g.font = "500 15px 'JetBrains Mono', monospace"; g.textAlign = "center";
    for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, l = i % 6 ? 10 : 22; g.lineWidth = i % 6 ? 1 : 2; g.beginPath(); g.moveTo(C + Math.cos(a) * R * 0.86, C + Math.sin(a) * R * 0.86); g.lineTo(C + Math.cos(a) * (R * 0.86 - l), C + Math.sin(a) * (R * 0.86 - l)); g.stroke(); }
    // 作品标题绕成一圈
    const titles = ITEMS.map((x) => ({ t: String(x.title).split(/[：:]/)[0], c: TC[x.type] || "#3CF2E2" }));
    const rr = R * 0.66;
    let ang = -Math.PI / 2;
    g.font = "300 30px 'Noto Serif SC', serif";
    const END = -Math.PI / 2 + TAU - 0.12;
    titles.forEach(({ t, c }) => {
      g.fillStyle = c;
      for (const ch of t) { if (ang > END) return; const cw = g.measureText(ch).width + 3; g.save(); g.translate(C + Math.cos(ang) * rr, C + Math.sin(ang) * rr); g.rotate(ang + Math.PI / 2); g.globalAlpha = 0.85; g.fillText(ch, 0, 0); g.restore(); ang += cw / rr; }
      ang += 0.09;
    });
    g.globalAlpha = 1;
    // 内侧深色过渡，接上下一层的外框
    const inner = g.createRadialGradient(C, C, r, C, C, r * 1.25); inner.addColorStop(0, "#010304"); inner.addColorStop(1, "rgba(1,3,4,0)");
    g.fillStyle = inner; g.beginPath(); g.arc(C, C, r * 1.25, 0, TAU); g.fill();
    g.strokeStyle = "rgba(233,75,255,.55)"; g.lineWidth = 2; g.beginPath(); g.arc(C, C, r * 1.28, 0, TAU); g.stroke();
    return c;
  }

  const VS = `attribute vec2 aP; void main(){ gl_Position = vec4(aP, 0.0, 1.0); }`;
  const FS = `
  precision highp float;
  uniform sampler2D uT; uniform vec2 uC; uniform float uS, uTime, uR, uTwist;
  void main(){
    vec2 p = (gl_FragCoord.xy - uC) / uS;
    float r = max(length(p), 1e-5);
    float L = log(1.0 / uR);
    vec2 w = vec2(log(r), atan(p.y, p.x));
    float a = atan(L / 6.2831853) * uTwist, c = cos(a), s = sin(a);
    vec2 w2 = vec2(w.x*c*c - w.y*c*s, w.x*c*s + w.y*c*c);
    w2.x -= uTime * L;
    float x = mod(w2.x, L) - L;
    vec2 z = exp(x) * vec2(cos(w2.y), sin(w2.y));
    vec3 col = texture2D(uT, z * 0.5 + 0.5).rgb;
    float fog = smoothstep(0.0, 0.9, pow(r, 0.55));
    col = mix(vec3(0.004, 0.02, 0.028), col, fog);
    col += vec3(0.0, 0.05, 0.06) * (1.0 - fog) * 0.5;
    gl_FragColor = vec4(col, 1.0);
  }`;
  function makeGL(canvas) {
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) return null;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(x)); return null; } return x; };
    const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS); if (!v || !f) return null;
    const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, "aP"); gl.linkProgram(p); gl.useProgram(p);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, portholeTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const U = {}; ["uT", "uC", "uS", "uTime", "uR", "uTwist"].forEach((n) => (U[n] = gl.getUniformLocation(p, n)));
    gl.uniform1i(U.uT, 0); gl.uniform1f(U.uR, RATIO); gl.uniform1f(U.uTwist, 1);
    return { gl, U };
  }

  /* ==========================================================================
     眼睛：你凝视深渊时，它也在看你
     ========================================================================== */
  function drawEye(g, x, y, R, lookX, lookY, open, t) {
    if (open <= 0.02) { g.strokeStyle = "rgba(191,239,240,.4)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - R, y); g.quadraticCurveTo(x, y + R * 0.2, x + R, y); g.stroke(); return; }
    g.save();
    g.beginPath(); g.moveTo(x - R, y); g.quadraticCurveTo(x, y - R * 0.9 * open, x + R, y); g.quadraticCurveTo(x, y + R * 0.9 * open, x - R, y); g.closePath();
    g.fillStyle = "rgba(4,18,22,.9)"; g.fill(); g.clip();
    const ir = R * 0.48, ix = x + lookX * R * 0.35, iy = y + lookY * R * 0.2;
    const gr = g.createRadialGradient(ix, iy, ir * 0.15, ix, iy, ir); gr.addColorStop(0, "#F7B6FF"); gr.addColorStop(0.35, "#E94BFF"); gr.addColorStop(0.7, "#3CF2E2"); gr.addColorStop(1, "rgba(60,242,226,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(ix, iy, ir, 0, TAU); g.fill();
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + t * 0.1; g.strokeStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.moveTo(ix + Math.cos(a) * ir * 0.3, iy + Math.sin(a) * ir * 0.3); g.lineTo(ix + Math.cos(a) * ir * 0.9, iy + Math.sin(a) * ir * 0.9); g.stroke(); }
    g.fillStyle = "#000"; g.beginPath(); g.ellipse(ix, iy, ir * 0.18, ir * 0.42, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.arc(ix - ir * 0.25, iy - ir * 0.3, ir * 0.08, 0, TAU); g.fill();
    g.restore();
    g.strokeStyle = "rgba(60,242,226,.55)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - R, y); g.quadraticCurveTo(x, y - R * 0.9 * open, x + R, y); g.quadraticCurveTo(x, y + R * 0.9 * open, x - R, y); g.stroke();
  }

  /* ==========================================================================
     首屏
     ========================================================================== */
  let hero = null;
  function mountHero(el) {
    const box = el.querySelector(".hero-fx");
    const c = document.createElement("canvas"); box.appendChild(c);
    const ov = document.createElement("canvas"); ov.className = "ab-eye"; box.appendChild(ov);
    const go = ov.getContext("2d");
    const R = makeGL(c);
    const meter = document.createElement("div"); meter.className = "ab-meter"; meter.innerHTML = `<span>当前深度</span><b>0 m</b><small>往下滚动，继续下潜</small>`; el.appendChild(meter);
    const st = { el, c, ov, go, R, t0: performance.now(), mx: 0, my: 0, running: false, visible: true, raf: 0, blink: 0, nextBlink: performance.now() + 3000, time: 0 };
    hero = st;
    const ht = el.querySelector(".hero-title"); if (ht && ht.textContent.includes("，")) ht.innerHTML = ht.textContent.split("，").map((x, i, a) => x + (i < a.length - 1 ? "，" : "")).join("<br>");
    function size() {
      const d = Math.min(devicePixelRatio || 1, 1.5), r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.narrow = st.w < 760; st.d = d;
      c.width = st.w * d; c.height = st.h * d; ov.width = st.w * 2; ov.height = st.h * 2; go.setTransform(2, 0, 0, 2, 0, 0);
      st.cx = st.narrow ? st.w * 0.5 : st.w * 0.68; st.cy = st.narrow ? st.h * 0.3 : st.h * 0.5;
      if (R) R.gl.viewport(0, 0, c.width, c.height);
      if (!st.running) draw(performance.now());
    }
    function draw(now) {
      const t = (now - st.t0) / 1000;
      st.time = (enabled && !reduce ? t * 0.045 : 0) + scrollY / innerHeight * 0.55;
      AB.depth = Math.round(st.time * 420);
      meter.querySelector("b").textContent = `${AB.depth.toLocaleString("en-US")} m`;
      if (R) {
        const { gl, U } = R;
        gl.uniform2f(U.uC, st.cx * st.d, (st.h - st.cy) * st.d);
        gl.uniform1f(U.uS, Math.max(st.w, st.h) * 0.62 * st.d);
        gl.uniform1f(U.uTime, st.time);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      // 眼睛
      go.clearRect(0, 0, st.w, st.h);
      AB.gaze += ((AB.gazeT || 0) - AB.gaze) * 0.04;
      if (now > st.nextBlink) { st.blink = now; st.nextBlink = now + 3500 + Math.random() * 5000; }
      const bk = now - st.blink < 180 ? Math.abs(Math.sin(((now - st.blink) / 180) * Math.PI)) : 0;
      const near = Math.max(0, 1 - Math.hypot(st.mx - st.cx, st.my - st.cy) / 360);
      const ER = 26 + near * 18 + AB.gaze * Math.min(st.w, st.h) * 0.32;
      const open = Math.max(0, (0.45 + near * 0.55 + AB.gaze) * (1 - bk));
      const dx = st.mx - st.cx, dy = st.my - st.cy, dl = Math.hypot(dx, dy) || 1;
      const glow = go.createRadialGradient(st.cx, st.cy, 0, st.cx, st.cy, ER * 3); glow.addColorStop(0, `rgba(233,75,255,${0.12 + near * 0.1 + AB.gaze * 0.2})`); glow.addColorStop(1, "rgba(233,75,255,0)");
      go.fillStyle = glow; go.fillRect(st.cx - ER * 3, st.cy - ER * 3, ER * 6, ER * 6);
      drawEye(go, st.cx, st.cy, ER, (dx / dl) * Math.min(1, dl / 200), (dy / dl) * Math.min(1, dl / 200), Math.min(1.1, open), t);
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; const f = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(f); }; st.raf = requestAnimationFrame(f); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); }
    }
    st.loop = loop;
    st.onMove = (e) => { const r = box.getBoundingClientRect(); st.mx = e.clientX - r.left; st.my = e.clientY - r.top; };
    addEventListener("pointermove", st.onMove, { passive: true });
    st.onScroll = () => { if (!st.running) draw(performance.now()); };
    addEventListener("scroll", st.onScroll, { passive: true });
    st.onResize = size; addEventListener("resize", size);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); }); st.io.observe(el);
    size(); loop();
  }
  function unmountHero() {
    if (!hero) return; hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect();
    removeEventListener("resize", hero.onResize); removeEventListener("pointermove", hero.onMove); removeEventListener("scroll", hero.onScroll);
    const l = hero.R && hero.R.gl.getExtension("WEBGL_lose_context"); if (l) l.loseContext(); hero = null;
  }

  /* ==========================================================================
     深度计（所有页面）
     ========================================================================== */
  let gauge = null, routeBase = 0;
  function initGauge() {
    gauge = document.createElement("div"); gauge.className = "ab-gauge"; gauge.setAttribute("aria-hidden", "true");
    gauge.innerHTML = `<div class="ab-tape"></div><span class="ab-mark"></span><b class="ab-read">0 m</b>`;
    document.body.appendChild(gauge);
    const upd = () => {
      const d = Math.round(routeBase + scrollY * 0.6);
      gauge.querySelector(".ab-tape").style.backgroundPositionY = `${-d * 0.8}px`;
      gauge.querySelector(".ab-read").textContent = `${d.toLocaleString("en-US")} m`;
    };
    addEventListener("scroll", upd, { passive: true }); gauge.upd = upd; upd();
  }
  function enhanceDepth(main) {
    main.querySelectorAll(".card, .row").forEach((el, i) => {
      if (el.querySelector(".ab-depth")) return;
      const meta = el.querySelector(".card-meta, .row-meta"); if (!meta) return;
      const s = document.createElement("span"); s.className = "ab-depth"; s.textContent = `−${(routeBase + 180 + i * 140).toLocaleString("en-US")} m`;
      meta.appendChild(s);
    });
  }

  /* ==========================================================================
     视频自反射：播放器外圈映出视频自己，一圈套一圈
     ========================================================================== */
  function enhanceVideo(main) {
    const player = main.querySelector(".player"), vid = player && player.querySelector("video");
    if (!vid || player.dataset.abEcho) return;
    player.dataset.abEcho = 1;
    const wrap = document.createElement("div"); wrap.className = "ab-echo-wrap";
    player.parentNode.insertBefore(wrap, player); wrap.appendChild(player);
    const cv = document.createElement("canvas"); cv.className = "ab-echo"; wrap.prepend(cv);
    const g = cv.getContext("2d");
    const loop = () => {
      if (!cv.isConnected) return;
      const r = wrap.getBoundingClientRect(), W = r.width + 160, H = r.height + 160;
      if (cv.width !== W) { cv.width = W; cv.height = H; }
      g.clearRect(0, 0, W, H);
      if (vid.readyState >= 2 && enabled) {
        for (let k = 4; k >= 1; k--) {
          const s = 1 + k * 0.12, w = r.width * s, h = r.height * s;
          g.globalAlpha = 0.16 / k * 2; g.drawImage(vid, (W - w) / 2, (H - h) / 2, w, h);
          g.globalAlpha = 0.5; g.strokeStyle = "rgba(60,242,226,.35)"; g.strokeRect((W - w) / 2, (H - h) / 2, w, h);
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ==========================================================================
     舷窗封面
     ========================================================================== */
  let seq = 0;
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "deep")), id = "ab" + (seq++).toString(36), col = TC[x.type] || "#3CF2E2";
    const W = 400, H = Math.round(400 * ratio), cx = W * (0.35 + r() * 0.3), cy = H * 0.5;
    let rings = "", rr = H * 0.62, ang = 0;
    for (let k = 0; k < 9; k++) { const ox = Math.cos(ang) * k * 2.5, oy = Math.sin(ang) * k * 2.5; rings += `<circle cx="${(cx + ox).toFixed(1)}" cy="${(cy + oy).toFixed(1)}" r="${rr.toFixed(1)}" fill="none" stroke="${k % 2 ? col : "#BFEFF0"}" stroke-opacity="${(0.55 - k * 0.05).toFixed(2)}" stroke-width="${k ? 1 : 2}"/>`; rr *= 0.72; ang += 0.9; }
    let snow = ""; for (let i = 0; i < 40; i++) snow += `<circle cx="${(r() * W).toFixed(1)}" cy="${(r() * H).toFixed(1)}" r="${(0.4 + r()).toFixed(2)}" fill="#BFEFF0" fill-opacity="${(0.2 + r() * 0.5).toFixed(2)}"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><radialGradient id="${id}g" cx="${(cx / W * 100).toFixed(0)}%" cy="50%" r="70%"><stop offset="0" stop-color="#000"/><stop offset=".35" stop-color="#03141A"/><stop offset="1" stop-color="#062A33"/></radialGradient>
      <radialGradient id="${id}e"><stop offset="0" stop-color="${col}" stop-opacity=".9"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#${id}g)"/>${snow}${rings}
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="url(#${id}e)"/>
      <text x="14" y="${H - 14}" font-family="JetBrains Mono, monospace" font-size="11" fill="#BFEFF0" fill-opacity=".55">−${(Math.floor(r() * 9000) + 300).toLocaleString("en-US")} m</text>
    </svg>`;
  }

  /* ==========================================================================
     fxkit 扩展
     ========================================================================== */
  const ping = (a, f, v = 0.03) => { a.tone(f, 1.4, "sine", v, f * 0.98); a.tone(f, 1.1, "sine", v * 0.35, f * 0.98, 0.38); a.tone(f, 0.9, "sine", v * 0.12, f * 0.98, 0.76); };
  window.FXKIT_EXT = window.FXKIT_EXT || {};
  window.FXKIT_EXT.abyss = {
    label: "无尽深渊",
    ui: { bg: "rgba(4,16,20,.96)", fg: "#D8F3F5", accent: "#3CF2E2", line: "rgba(120,230,240,.18)", radius: "10px" },
    tilt: ".feature, .card a",
    magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .ht, .view-toggle button",
    reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head",
    hoverSel: "a, button",
    colors: () => ["#3CF2E2", "#E94BFF", "#BFEFF0"],
    css: `
      html[data-kit=abyss] .kit-cursor .a{width:30px;height:30px;margin:-15px;border-radius:50%;border:1px solid rgba(60,242,226,.55)}
      html[data-kit=abyss] .kit-cursor .b{width:8px;height:8px;margin:-4px;border-radius:50%;background:#3CF2E2;box-shadow:0 0 12px 3px rgba(60,242,226,.7)}
      html[data-kit=abyss] .kit-cursor.lock .a{width:54px;height:54px;margin:-27px;border-color:rgba(233,75,255,.7);box-shadow:0 0 20px rgba(233,75,255,.35)}
      html[data-kit=abyss] .kit-in{animation:kin-abyss 1.4s cubic-bezier(.2,.7,.2,1) both}
      @keyframes kin-abyss{from{opacity:0;transform:translateY(60px) scale(.97);filter:blur(6px) brightness(.3)}}
      html.kit-god[data-kit=abyss] main{filter:brightness(.55) saturate(1.4);transition:filter 1.5s}
      .ab-dive{position:absolute;inset:0;display:grid;place-content:center;text-align:center;color:#D8F3F5}
      .ab-dive b{font:200 clamp(48px,9vw,110px)/1 "Noto Serif SC",serif;letter-spacing:.04em;font-variant-numeric:tabular-nums}
      .ab-dive span{margin-top:14px;font:400 13px "Noto Sans SC",sans-serif;letter-spacing:.5em;opacity:.7}`,
    sound: {
      // 深海：D 弗里几亚，声呐是带回声的纯音，背景是缓慢的低音铺底
      hover: (a) => a.note(a.hz(293.7, a.MODES.phrygian, 7 + Math.floor(Math.random() * 5)), { dur: 0.02, attack: 0.002, release: 0.7, vol: 0.01, rev: 0.75 }),
      click: (a, x = 0.5) => { const f = a.hz(293.7, a.MODES.phrygian, Math.floor(x * 7) + 2); [0, 0.38, 0.76].forEach((t, k) => a.note(f, { dur: 0.03, attack: 0.003, release: 1.2, vol: 0.04 / (k * 1.6 + 1), rev: 0.7, t, pan: k % 2 ? 0.4 : -0.4 })); },
      route: (a) => a.note(73.4, { type: "sine", dur: 1.2, attack: 0.3, release: 1.4, vol: 0.06, glide: 55, rev: 0.6 }),
      open: (a) => { a.padChord([73.4, 110, 146.8, 174.6], { dur: 3, vol: 0.03, type: "sawtooth", cutoff: 420 }); a.note(587.3, { dur: 0.03, release: 2, vol: 0.03, rev: 0.8, t: 0.4 }); },
    },
    ambient(a) {
      return a.music({
        bpm: 40, root: 73.4, mode: a.MODES.phrygian, beats: 8,
        prog: [[0, 2, 4], [1, 3, 5], [0, 2, 4], [6, 8, 10]],
        pad: (fs, i) => { a.padChord(fs, { dur: i.chordDur, vol: 0.03, type: "sawtooth", uni: 3, spread: 10, cutoff: 360 }); a.note(fs[0] / 2, { dur: i.chordDur, attack: 3, release: 4, vol: 0.03, rev: 0.3 }); },
        arp: { play: (f, i) => [0, 0.5, 1].forEach((t, k) => a.note(f, { dur: 0.03, attack: 0.003, release: 1.6, vol: 0.02 / (k * 1.8 + 1), rev: 0.8, t, pan: k % 2 ? 0.5 : -0.5 })), pattern: [0, null, null, null, null, null, 2, null, null, null, 1, null, null, null, null, null], oct: 3, prob: 0.55 },
        each: () => { if (Math.random() < 0.03) { const f = rand(160, 260); a.note(f, { dur: 2.2, attack: 0.6, release: 1.4, vol: 0.016, glide: f * (Math.random() < 0.5 ? 0.75 : 1.33), glideT: 2, vib: 20, vibRate: 3, rev: 0.85 }); } },
      });
    },
    trail(api, x, y) { if (Math.random() < 0.5) api.add({ k: "abub", x: x + api.rand(-5, 5), y, vy: -api.rand(0.6, 1.6), r: api.rand(1.5, 4), ph: api.rand(0, 6), life: 1, decay: 0.014 }); },
    burst(api, x, y) {
      for (let i = 0; i < 3; i++) api.add({ k: "sonar", x, y, r: 4, vr: 3.2, w: 2 - i * 0.5, life: 1, decay: 0.014, delay: i * 9 });
      for (let i = 0; i < 12; i++) { const a = api.rand(0, TAU), s = api.rand(0.5, 2.2); api.add({ k: "plank", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 0.96, life: 1, decay: 0.012, c: Math.random() < 0.5 ? "60,242,226" : "233,75,255" }); }
    },
    draw(api, p, a) {
      const g = api.g;
      if (p.k === "abub") { p.ph += 0.12; p.x += Math.sin(p.ph) * 0.4; g.globalAlpha = a * 0.7; g.strokeStyle = "#BFEFF0"; g.lineWidth = 1; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.stroke(); }
      if (p.k === "sonar") { if (p.delay > 0) return; p.r += p.vr; g.globalAlpha = a * 0.9; g.strokeStyle = "#3CF2E2"; g.lineWidth = p.w; g.shadowColor = "#3CF2E2"; g.shadowBlur = 10; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.stroke(); g.shadowBlur = 0; }
      if (p.k === "plank") { g.globalAlpha = a; g.fillStyle = `rgb(${p.c})`; g.shadowColor = `rgb(${p.c})`; g.shadowBlur = 8; g.beginPath(); g.arc(p.x, p.y, 1.8, 0, TAU); g.fill(); g.shadowBlur = 0; }
    },
    async intro(api, { wait, label }) {
      const S = api.stage("#1E6A8A"); S.el.insertAdjacentHTML("beforeend", `<div class="ab-dive"><b>0 m</b><span>下潜中</span></div>${label}`);
      const { x, w, h } = S, t0 = performance.now(), dur = 2600, num = S.el.querySelector(".ab-dive b");
      api.A.play("open");
      const rays = Array.from({ length: 9 }, () => ({ x: Math.random() * w, w: 30 + Math.random() * 90, s: Math.random() }));
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / dur), e = k * k;
        const top = [30 - 28 * e, 106 - 100 * e, 138 - 128 * e], bot = [6 - 5 * e, 40 - 37 * e, 56 - 50 * e];
        const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `rgb(${top.map(Math.round)})`); gr.addColorStop(1, `rgb(${bot.map(Math.round)})`);
        x.fillStyle = gr; x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = "lighter";
        rays.forEach((r, i) => { const a = (1 - k) * 0.12; const g2 = x.createLinearGradient(0, 0, 0, h * 0.9); g2.addColorStop(0, `rgba(190,240,255,${a})`); g2.addColorStop(1, "rgba(190,240,255,0)"); x.fillStyle = g2; x.beginPath(); x.moveTo(r.x, 0); x.lineTo(r.x + r.w, 0); x.lineTo(r.x + r.w * 2.4 + Math.sin(k * 6 + i) * 20, h); x.lineTo(r.x + r.w * 0.6, h); x.fill(); });
        x.globalCompositeOperation = "source-over";
        for (let i = 0; i < 40; i++) { const yy = (h + ((i * 97 - k * 1400) % h + h) % h) % h; x.fillStyle = "rgba(220,250,255,.4)"; x.fillRect((i * 173) % w, yy, 1.5, 1.5); }
        num.textContent = `${Math.round(e * 1000).toLocaleString("en-US")} m`;
        if (k < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(dur + 200);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    },
    saverBg: "#010508",
    clockStyle: `font:200 clamp(56px,10vw,130px) "Noto Serif SC",serif;color:#D8F3F5;letter-spacing:.05em;text-shadow:0 0 30px rgba(60,242,226,.4)`,
    clockBottom: true,
    saverInit(api, data, w, h) { data.snow = Array.from({ length: 160 }, () => ({ x: Math.random() * w, y: Math.random() * h, z: Math.random() })); data.mx = w / 2; data.my = h / 2; addEventListener("pointermove", (e) => { data.mx = e.clientX; data.my = e.clientY; }, { passive: true }); },
    saverFrame(api, x, w, h, t, data) {
      x.fillStyle = "rgba(1,5,8,.4)"; x.fillRect(0, 0, w, h);
      data.snow.forEach((p) => { p.y -= 0.2 + p.z * 0.4; if (p.y < 0) { p.y = h; p.x = Math.random() * w; } x.fillStyle = `rgba(191,239,240,${0.15 + p.z * 0.4})`; x.fillRect(p.x, p.y, 1.4, 1.4); });
      const cx = w / 2, cy = h * 0.36, R = Math.min(w, h) * 0.16, blink = Math.sin(t * 0.7) > 0.985 ? 0.05 : 1;
      const dx = data.mx - cx, dy = data.my - cy, dl = Math.hypot(dx, dy) || 1;
      const gl = x.createRadialGradient(cx, cy, 0, cx, cy, R * 3); gl.addColorStop(0, "rgba(233,75,255,.16)"); gl.addColorStop(1, "rgba(233,75,255,0)"); x.fillStyle = gl; x.fillRect(cx - R * 3, cy - R * 3, R * 6, R * 6);
      drawEye(x, cx, cy, R, (dx / dl) * Math.min(1, dl / 300), (dy / dl) * Math.min(1, dl / 300), blink, t);
    },
    godName: "深渊回望",
    sig(api, SIG) { SIG.god = (on) => { AB.gazeT = on ? 1 : 0; if (on) api.A.play("open"); }; },
  };

  /* ==========================================================================
     对外接口（core.js）
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "项目", route: "projects", desc: "做过的东西，沉在最深的地方。" },
      article: { name: "文章", title: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "最深处", all: "全部沉积物", related: "同一深度", missing: "这里太深了，什么也没有" },
    hint: SITE.question || "",
    footer: "当你凝视深渊，深渊也在凝视你。",
    init(ctx) { ITEMS = ctx.items; sea.init(); initGauge(); },
    mountHero, unmountHero, cover,
    enhance(root) { const main = document.getElementById("main"); routeBase = { home: 0, list: 400, detail: 1200, about: 2400, missing: 9999 }[document.body.dataset.view] || 0; enhanceDepth(main); enhanceVideo(main); },
    onRoute(kind) { routeBase = { home: 0, list: 400, detail: 1200, about: 2400, missing: 9999 }[kind] || 0; gauge && gauge.upd(); },
    setEnabled(on) { enabled = on; sea.loop(); if (hero) hero.loop(); },
  };
})();
