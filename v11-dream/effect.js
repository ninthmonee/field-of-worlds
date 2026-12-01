/* ==========================================================================
   庄周梦蝶 · 特效
   一团粒子，在"周"字和一只蝴蝶之间来回变化
   网站有"醒"和"梦"两种样子：进来时随机，你自己也分不清
   ========================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  const SITE = window.SITE || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const TC = { project: "#6E4BF2", article: "#2DA8A0", video: "#E0508E", blog: "#D49A2A" };
  let ITEMS = [];
  const KEY = "dream-state";
  const DR = { dream: false, god: false };
  window.DREAM = DR;
  try { const s = sessionStorage.getItem(KEY); DR.dream = s ? s === "1" : Math.random() < 0.5; sessionStorage.setItem(KEY, DR.dream ? "1" : "0"); } catch (e) { DR.dream = Math.random() < 0.5; }
  const root = document.documentElement;
  const listeners = [];
  function setDream(on, quiet) {
    DR.dream = on; root.dataset.dream = on ? "1" : "0";
    try { sessionStorage.setItem(KEY, on ? "1" : "0"); } catch (e) { /* 忽略 */ }
    document.querySelectorAll(".dr-toggle").forEach((b) => { b.setAttribute("aria-pressed", on ? "true" : "false"); b.querySelector("span").textContent = on ? "梦" : "醒"; });
    listeners.forEach((f) => f(on));
    if (!quiet) window.FXKIT?.audio?.play?.("open");
  }
  root.dataset.dream = DR.dream ? "1" : "0";

  /* ==========================================================================
     形状：蝴蝶曲线（Temple Fay）和一个"周"字
     ========================================================================== */
  function butterflyPath(g, cx, cy, s) {
    g.beginPath();
    for (let i = 0; i <= 2400; i++) {
      const t = (i / 2400) * 12 * Math.PI, r = Math.exp(Math.sin(t)) - 2 * Math.cos(4 * t) + Math.pow(Math.sin((2 * t - Math.PI) / 24), 5);
      const x = cx + Math.sin(t) * r * s, y = cy - Math.cos(t) * r * s;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
  }
  function sample(draw, n, size = 360) {
    const c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d", { willReadFrequently: true }); draw(g, size);
    const d = g.getImageData(0, 0, size, size).data, pts = [];
    for (let y = 0; y < size; y += 2) for (let x = 0; x < size; x += 2) if (d[(y * size + x) * 4 + 3] > 128) pts.push([x / size - 0.5, y / size - 0.5]);
    const out = [];
    for (let i = 0; i < n; i++) { const p = pts[Math.floor(Math.random() * pts.length)] || [0, 0]; out.push([p[0] + (Math.random() - 0.5) * 0.004, p[1] + (Math.random() - 0.5) * 0.004]); }
    return out;
  }
  const shapeB = (n) => sample((g, S) => { g.strokeStyle = "#000"; g.lineWidth = S * 0.016; g.lineJoin = "round"; butterflyPath(g, S / 2, S * 0.58, S * 0.105); g.stroke(); g.fillStyle = "#000"; g.beginPath(); g.ellipse(S / 2, S * 0.56, S * 0.018, S * 0.17, 0, 0, TAU); g.fill(); g.lineWidth = S * 0.01; g.beginPath(); g.moveTo(S / 2, S * 0.4); g.quadraticCurveTo(S * 0.47, S * 0.28, S * 0.41, S * 0.24); g.moveTo(S / 2, S * 0.4); g.quadraticCurveTo(S * 0.53, S * 0.28, S * 0.59, S * 0.24); g.stroke(); }, n);
  const shapeZ = (n) => sample((g, S) => { g.fillStyle = "#000"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${S * 0.86}px "ZCOOL XiaoWei", "Noto Serif SC", serif`; g.fillText("周", S / 2, S * 0.52); }, n);

  /* ==========================================================================
     背景：梦里有蝴蝶在飞
     ========================================================================== */
  function drawFly(g, x, y, s, flap, ang, col, a) {
    g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = a;
    const k = 0.25 + 0.75 * Math.abs(Math.cos(flap));
    g.fillStyle = col;
    for (const sx of [-1, 1]) {
      g.save(); g.scale(sx * k, 1);
      g.beginPath(); g.ellipse(s * 0.55, -s * 0.35, s * 0.55, s * 0.42, -0.5, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(s * 0.4, s * 0.32, s * 0.36, s * 0.3, 0.6, 0, TAU); g.fill();
      g.restore();
    }
    g.fillStyle = "#1D1B26"; g.fillRect(-s * 0.05, -s * 0.55, s * 0.1, s * 1.1);
    g.restore();
  }
  const sky = {
    c: null, g: null, w: 0, h: 0, flies: [], raf: 0, running: false,
    init() {
      this.c = document.querySelector(".sky"); this.g = this.c.getContext("2d");
      this.size(); addEventListener("resize", () => this.size());
      document.addEventListener("visibilitychange", () => this.loop());
      this.flies = Array.from({ length: 7 }, (_, i) => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, a: Math.random() * TAU, s: 10 + Math.random() * 12, ph: Math.random() * TAU, sp: 0.4 + Math.random() * 0.6, hue: [262, 330, 175, 40, 290, 200, 345][i] }));
      this.loop();
    },
    size() { const d = Math.min(devicePixelRatio || 1, 2); this.w = innerWidth; this.h = innerHeight; this.c.width = this.w * d; this.c.height = this.h * d; this.c.style.width = this.w + "px"; this.c.style.height = this.h + "px"; this.g.setTransform(d, 0, 0, d, 0, 0); },
    loop() {
      const want = enabled && !reduce && !document.hidden;
      if (want && !this.running) { this.running = true; const f = (t) => { if (!this.running) return; this.frame(t); this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); }
      else if (!want && this.running) { this.running = false; cancelAnimationFrame(this.raf); this.g.clearRect(0, 0, this.w, this.h); }
    },
    frame(t) {
      const g = this.g; g.clearRect(0, 0, this.w, this.h);
      const show = DR.dream ? 1 : 0.0;
      this.vis = (this.vis || 0) + (show - (this.vis || 0)) * 0.03;
      if (this.vis < 0.01) return;
      this.flies.forEach((f) => {
        f.a += Math.sin(t / 1300 + f.ph) * 0.02; f.x += Math.cos(f.a) * f.sp; f.y += Math.sin(f.a) * f.sp * 0.7 + Math.sin(t / 200 + f.ph) * 0.3;
        if (f.x < -30) f.x = this.w + 30; if (f.x > this.w + 30) f.x = -30; if (f.y < -30) f.y = this.h + 30; if (f.y > this.h + 30) f.y = -30;
        drawFly(g, f.x, f.y, f.s, t / 90 + f.ph, f.a + Math.PI / 2, `hsla(${f.hue},85%,68%,1)`, 0.5 * this.vis);
      });
    },
  };

  /* ==========================================================================
     首屏：粒子在"周"与"蝶"之间
     ========================================================================== */
  let hero = null;
  function mountHero(el) {
    const box = el.querySelector(".hero-fx");
    const c = document.createElement("canvas"); box.appendChild(c);
    const g = c.getContext("2d");
    const ht = el.querySelector(".hero-title"); if (ht && ht.textContent.includes("，")) ht.innerHTML = ht.textContent.split("，").map((x, i, a) => `<span>${x + (i < a.length - 1 ? "，" : "")}</span>`).join("<br>");
    const cap = document.createElement("p"); cap.className = "dr-cap"; el.appendChild(cap);
    const N = matchMedia("(max-width: 760px)").matches ? 1400 : 2600;
    let TZ = shapeZ(N), TB = shapeB(N);
    document.fonts?.ready?.then(() => { TZ = shapeZ(N); });
    const P = Array.from({ length: N }, (_, i) => ({ x: Math.random(), y: Math.random(), vx: 0, vy: 0, h: Math.random(), s: 0.6 + Math.random() * 1.4, i }));
    const st = { el, c, g, t0: performance.now(), running: false, visible: true, raf: 0, mx: -1e4, my: -1e4, morph: DR.dream ? 1 : 0, capI: 0, capT: 0, init: false };
    hero = st;
    const caps = () => (DR.dream ? ["一只蝴蝶，栩栩然，自喻适志", "它梦见自己变成了庄周？", "点一下，醒来"] : ["庄周，正在书桌前", "他刚刚梦见自己成了蝴蝶？", "点一下，入梦"]);
    const setCap = () => { const a = caps(); cap.textContent = a[st.capI % a.length]; };
    setCap();
    function size() {
      const d = Math.min(devicePixelRatio || 1, 2), r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.narrow = st.w < 760;
      c.width = st.w * d; c.height = st.h * d; g.setTransform(d, 0, 0, d, 0, 0);
      st.cx = st.narrow ? st.w * 0.5 : st.w * 0.69; st.cy = st.narrow ? st.h * 0.27 : st.h * 0.47;
      st.S = st.narrow ? Math.min(st.w * 0.8, st.h * 0.42) : Math.min(st.w * 0.42, st.h * 0.74);
      if (!st.init) { P.forEach((p) => { p.x = st.cx + (Math.random() - 0.5) * st.w; p.y = st.cy + (Math.random() - 0.5) * st.h; }); st.init = true; }
      if (!st.running) draw(performance.now(), true);
    }
    function draw(now, snap) {
      const t = (now - st.t0) / 1000, live = enabled && !reduce;
      st.morph += ((DR.dream ? 1 : 0) - st.morph) * (snap ? 1 : 0.035);
      const m = st.morph, flap = 0.3 + 0.7 * Math.abs(Math.cos(t * (DR.god ? 7 : 2.4)));
      if (now - st.capT > 3200) { st.capT = now; st.capI++; setCap(); }
      g.clearRect(0, 0, st.w, st.h);
      g.globalCompositeOperation = DR.dream ? "lighter" : "source-over";
      for (const p of P) {
        const z = TZ[p.i], b = TB[p.i];
        const bx = b[0] * (b[0] < 0 ? 1 : 1) * flap, by = b[1] + Math.sin(t * 1.3) * 0.01;
        const tx = st.cx + (z[0] * (1 - m) + bx * m) * st.S, ty = st.cy + (z[1] * (1 - m) + by * m) * st.S + (m > 0.5 ? Math.sin(t * 0.9) * 10 : 0);
        if (snap || !live) { p.x = tx; p.y = ty; }
        else {
          p.vx += (tx - p.x) * 0.02; p.vy += (ty - p.y) * 0.02;
          const dx = p.x - st.mx, dy = p.y - st.my, d2 = dx * dx + dy * dy;
          if (d2 < 9000) { const f = (9000 - d2) / 9000 * 2.4; p.vx += (dx / Math.sqrt(d2 + 1)) * f; p.vy += (dy / Math.sqrt(d2 + 1)) * f; }
          p.vx *= 0.86; p.vy *= 0.86; p.x += p.vx; p.y += p.vy;
        }
        if (DR.dream) { const hue = 260 + p.h * 120 + Math.sin(t + p.h * 6) * 30; g.fillStyle = `hsla(${hue},90%,62%,.55)`; g.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2); }
        else { g.fillStyle = `rgba(29,27,38,${0.55 + p.h * 0.4})`; g.fillRect(p.x - p.s * 0.7, p.y - p.s * 0.7, p.s * 1.4, p.s * 1.4); }
      }
      g.globalCompositeOperation = "source-over";
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; const f = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(f); }; st.raf = requestAnimationFrame(f); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now(), true); }
    }
    st.loop = loop;
    st.onMove = (e) => { const r = box.getBoundingClientRect(); st.mx = e.clientX - r.left; st.my = e.clientY - r.top; };
    addEventListener("pointermove", st.onMove, { passive: true });
    c.addEventListener("click", () => setDream(!DR.dream));
    st.onDream = () => { st.capI = 0; st.capT = performance.now(); setCap(); P.forEach((p) => { p.vx += (Math.random() - 0.5) * 30; p.vy += (Math.random() - 0.5) * 30; }); if (!st.running) draw(performance.now(), true); };
    listeners.push(st.onDream);
    st.onResize = size; addEventListener("resize", size);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); }); st.io.observe(el);
    size(); loop();
  }
  function unmountHero() {
    if (!hero) return; hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect();
    removeEventListener("resize", hero.onResize); removeEventListener("pointermove", hero.onMove);
    const i = listeners.indexOf(hero.onDream); if (i >= 0) listeners.splice(i, 1); hero = null;
  }

  /* ==========================================================================
     顶栏的"醒 / 梦"开关
     ========================================================================== */
  function initToggle() {
    const tools = document.querySelector(".bar-tools"); if (!tools || tools.querySelector(".dr-toggle")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "dr-toggle"; b.title = "在醒和梦之间切换";
    b.innerHTML = `<i aria-hidden="true"></i><span>${DR.dream ? "梦" : "醒"}</span>`; b.setAttribute("aria-pressed", DR.dream ? "true" : "false"); b.setAttribute("aria-label", "醒或梦");
    tools.prepend(b);
    b.addEventListener("click", () => setDream(!DR.dream));
  }

  /* ==========================================================================
     封面：水墨蝴蝶；入梦后染上虹彩
     ========================================================================== */
  let seq = 0;
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "dream")), id = "dr" + (seq++).toString(36), col = TC[x.type] || "#6E4BF2";
    const W = 400, H = Math.round(400 * ratio), cx = W * (0.4 + r() * 0.2), cy = H * (0.5 + (r() - 0.5) * 0.1), s = H * (0.075 + r() * 0.015), rot = (r() - 0.5) * 0.5;
    let d = "";
    for (let i = 0; i <= 900; i++) { const t = (i / 900) * 12 * Math.PI, rr = Math.exp(Math.sin(t)) - 2 * Math.cos(4 * t) + Math.pow(Math.sin((2 * t - Math.PI) / 24), 5); d += (i ? "L" : "M") + (Math.sin(t) * rr * s).toFixed(1) + " " + (-Math.cos(t) * rr * s).toFixed(1); }
    let dots = ""; for (let i = 0; i < 26; i++) dots += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * H).toFixed(0)}" r="${(0.6 + r() * 1.6).toFixed(1)}" fill="${col}" opacity="${(0.15 + r() * 0.35).toFixed(2)}"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="${id}i" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7B5CFF"/><stop offset=".5" stop-color="#FF7AB6"/><stop offset="1" stop-color="#4FD1C5"/></linearGradient>
        <radialGradient id="${id}b" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#F6F5F8"/><stop offset="1" stop-color="#DCD9E4"/></radialGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#${id}b)"/><rect class="dr-iri" width="${W}" height="${H}" fill="url(#${id}i)" opacity="0"/>${dots}
      <g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${(rot * 57).toFixed(1)})"><path d="${d}" fill="#1D1B26" fill-opacity=".86" stroke="#1D1B26" stroke-width="1.2" class="dr-ink"/><path d="M0 ${(-s * 1.2).toFixed(1)}q${(-s * 0.3).toFixed(1)} ${(-s * 1.1).toFixed(1)} ${(-s * 0.9).toFixed(1)} ${(-s * 1.5).toFixed(1)}M0 ${(-s * 1.2).toFixed(1)}q${(s * 0.3).toFixed(1)} ${(-s * 1.1).toFixed(1)} ${(s * 0.9).toFixed(1)} ${(-s * 1.5).toFixed(1)}" fill="none" stroke="#1D1B26" stroke-width="1.5" class="dr-ant"/></g>
      <text x="${W - 26}" y="${H - 22}" text-anchor="end" font-family="ZCOOL XiaoWei, serif" font-size="22" fill="#1D1B26" class="dr-ink-t">${r() < 0.5 ? "周" : "蝶"}</text>
    </svg>`;
  }

  /* ==========================================================================
     fxkit 扩展
     ========================================================================== */
  const LYD = [261.6, 293.7, 329.6, 370, 392, 440, 493.9, 523.3];
  window.FXKIT_EXT = window.FXKIT_EXT || {};
  window.FXKIT_EXT.dream = {
    label: "庄周梦蝶",
    ui: { bg: "rgba(246,245,248,.96)", fg: "#1D1B26", accent: "#6E4BF2", line: "rgba(29,27,38,.12)", radius: "16px" },
    tilt: ".feature, .card a",
    magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .dr-toggle, .ht, .view-toggle button",
    reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head",
    hoverSel: "a, button",
    colors: () => (DR.dream ? ["#7B5CFF", "#FF7AB6", "#4FD1C5", "#E8B04B"] : ["#1D1B26", "#6E4BF2"]),
    css: `
      html[data-kit=dream] .kit-cursor .a{width:28px;height:28px;margin:-14px;border-radius:50%;border:1px solid rgba(29,27,38,.5);transition:border-color .4s,width .3s,height .3s,margin .3s}
      html[data-kit=dream][data-dream="1"] .kit-cursor .a{border-color:rgba(123,92,255,.7);box-shadow:0 0 16px rgba(255,122,182,.4)}
      html[data-kit=dream] .kit-cursor .b{width:6px;height:6px;margin:-3px;border-radius:50%;background:#1D1B26}
      html[data-kit=dream][data-dream="1"] .kit-cursor .b{background:#FF7AB6}
      html[data-kit=dream] .kit-cursor.lock .a{width:46px;height:46px;margin:-23px}
      html[data-kit=dream] .kit-in{animation:kin-dream 1.2s cubic-bezier(.2,.7,.2,1) both}
      @keyframes kin-dream{from{opacity:0;filter:blur(10px);transform:scale(.98)}}
      html.kit-god[data-kit=dream] body{animation:dr-god 6s linear infinite}
      @keyframes dr-god{to{filter:hue-rotate(360deg)}}
      .dr-intro{position:absolute;inset:0}
      .dr-intro p{position:absolute;left:0;right:0;bottom:18%;margin:0;text-align:center;font:400 20px "ZCOOL XiaoWei",serif;letter-spacing:.4em;color:#E9E4FF}`,
    sound: {
      // 醒：八音盒；梦：钢片琴 + 柔软的铺底（C 利底亚）
      hover: (a) => (DR.dream ? a.bell(a.hz(523.3, a.MODES.lydian, 7 + Math.floor(Math.random() * 7)), { ratio: 4, index: 0.5, dur: 1.6, vol: 0.014, rev: 0.75, pan: Math.random() - 0.5 }) : a.bell(a.hz(523.3, a.MODES.penta, 5 + Math.floor(Math.random() * 5)), { ratio: 7, index: 0.25, dur: 0.6, vol: 0.016, rev: 0.25 })),
      click: (a, x = 0.5) => { const d = 7 + Math.floor(x * 7); if (DR.dream) [0, 2, 4].forEach((k, i) => a.bell(a.hz(523.3, a.MODES.lydian, d + k), { ratio: 4, index: 0.7, dur: 2.4, vol: 0.03 / (i + 1), t: i * 0.08, rev: 0.75 })); else { a.bell(a.hz(523.3, a.MODES.penta, d - 2), { ratio: 7, index: 0.3, dur: 1, vol: 0.035, rev: 0.25 }); a.bell(a.hz(523.3, a.MODES.penta, d), { ratio: 7, index: 0.3, dur: 0.8, vol: 0.022, t: 0.1, rev: 0.25 }); } },
      route: (a) => [0, 2, 4, 6].forEach((k, i) => (DR.dream ? a.bell(a.hz(523.3, a.MODES.lydian, k + 7), { ratio: 4, index: 0.6, dur: 1.8, vol: 0.02, t: i * 0.1, rev: 0.75 }) : a.bell(a.hz(523.3, a.MODES.penta, k + 3), { ratio: 7, index: 0.3, dur: 0.7, vol: 0.022, t: i * 0.09, rev: 0.25 }))),
      open: (a) => { if (DR.dream) { a.padChord([261.6, 329.6, 370, 493.9], { dur: 3, vol: 0.022, type: "sawtooth", uni: 3, cutoff: 1400 }); [0, 2, 4, 6, 7, 9].forEach((k, i) => a.bell(a.hz(523.3, a.MODES.lydian, k + 7), { ratio: 4, index: 0.6, dur: 2.2, vol: 0.018, t: 0.3 + i * 0.12, rev: 0.8 })); } else [7, 6, 5, 4, 3, 2, 1, 0].forEach((k, i) => a.bell(a.hz(523.3, a.MODES.penta, k), { ratio: 7, index: 0.3, dur: 0.8, vol: 0.02, t: i * 0.09, rev: 0.3 })); },
    },
    ambient(a) {
      return a.music({
        bpm: 66, root: 261.6, mode: a.MODES.lydian, beats: 4,
        prog: [[0, 2, 4, 6], [1, 3, 5, 7], [5, 7, 9, 11], [4, 6, 8, 10]],
        live: () => (DR.dream
          ? { mode: a.MODES.lydian, pad: (fs, i) => a.padChord(fs, { dur: i.chordDur, vol: 0.022, type: "sawtooth", uni: 3, spread: 16, cutoff: 1300 }),
              arp: { play: (f) => a.bell(f, { ratio: 4, index: 0.5, dur: 2.6, vol: 0.016, rev: 0.8, pan: Math.random() - 0.5 }), pattern: [0, null, 2, 3, null, 1, null, 2], oct: 2, prob: 0.6 } }
          : { mode: a.MODES.major, bass: (f) => a.bell(f * 2, { ratio: 7, index: 0.25, dur: 1.4, vol: 0.032, rev: 0.3 }),
              arp: { play: (f) => a.bell(f, { ratio: 7, index: 0.25, dur: 0.9, vol: 0.026, rev: 0.3 }), pattern: [0, 2, 1, 2, 0, 2, 1, null], oct: 2, prob: 0.7 } }),
      });
    },
    trail(api, x, y) { if (Math.random() < (DR.dream ? 0.12 : 0.04)) api.add({ k: "fly", x, y, vx: api.rand(-0.6, 0.6), vy: -api.rand(0.4, 1.2), s: api.rand(4, 7), ph: api.rand(0, 6), hue: api.rand(250, 360), life: 1, decay: 0.01 }); },
    burst(api, x, y) { for (let i = 0; i < 10; i++) { const a = api.rand(0, TAU), s = api.rand(1, 3); api.add({ k: "fly", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, s: api.rand(5, 10), ph: api.rand(0, 6), hue: api.rand(250, 380), life: 1, decay: 0.008 }); } },
    draw(api, p, a) {
      if (p.k !== "fly") return;
      p.ph += 0.35; p.x += p.vx + Math.sin(p.ph * 0.3) * 0.4; p.y += p.vy; p.vx *= 0.99;
      drawFly(api.g, p.x, p.y, p.s, p.ph, Math.atan2(p.vy, p.vx) + Math.PI / 2, DR.dream ? `hsl(${p.hue % 360},85%,66%)` : "#1D1B26", a * 0.85);
    },
    async intro(api, { wait, label }) {
      const S = api.stage("#14111F");
      S.el.insertAdjacentHTML("beforeend", `<div class="dr-intro"><p>昔者庄周梦为胡蝶</p></div>${label}`);
      const { x, w, h } = S, t0 = performance.now(), dur = 2800, n = 1500, sz = Math.min(w, h) * 0.5;
      const A = shapeZ(n), B = shapeB(n), cx = w / 2, cy = h * 0.44;
      api.A.play("open");
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / dur), m = Math.max(0, Math.min(1, (k - 0.25) / 0.5)), e = m * m * (3 - 2 * m), t = performance.now() / 1000;
        x.fillStyle = "rgba(20,17,31,.35)"; x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = "lighter";
        const flap = 0.3 + 0.7 * Math.abs(Math.cos(t * 2.6));
        for (let i = 0; i < n; i++) {
          const px = cx + (A[i][0] * (1 - e) + B[i][0] * flap * e) * sz + Math.sin(i + t * 2) * 4 * Math.sin(e * Math.PI);
          const py = cy + (A[i][1] * (1 - e) + B[i][1] * e) * sz + Math.cos(i * 1.7 + t * 2) * 4 * Math.sin(e * Math.PI);
          x.fillStyle = e < 0.5 ? `rgba(233,228,255,.6)` : `hsla(${260 + (i % 120)},90%,65%,.6)`; x.fillRect(px, py, 1.8, 1.8);
        }
        x.globalCompositeOperation = "source-over";
        if (k < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(dur + 300);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    },
    saverBg: "#14111F",
    clockStyle: `font:400 clamp(56px,10vw,130px) "ZCOOL XiaoWei",serif;color:#E9E4FF;letter-spacing:.06em;text-shadow:0 0 30px rgba(123,92,255,.5)`,
    clockBottom: true,
    saverInit(api, data, w, h) { data.n = 1600; data.A = shapeZ(data.n); data.B = shapeB(data.n); data.P = data.A.map(() => [w / 2, h / 2]); },
    saverFrame(api, x, w, h, t, data) {
      x.fillStyle = "rgba(20,17,31,.3)"; x.fillRect(0, 0, w, h);
      const ph = (Math.sin(t * 0.35) + 1) / 2, e = ph * ph * (3 - 2 * ph), sz = Math.min(w, h) * 0.42, cx = w / 2, cy = h * 0.34, flap = 0.3 + 0.7 * Math.abs(Math.cos(t * 2.4));
      x.globalCompositeOperation = "lighter";
      for (let i = 0; i < data.n; i++) {
        const tx = cx + (data.A[i][0] * (1 - e) + data.B[i][0] * flap * e) * sz, ty = cy + (data.A[i][1] * (1 - e) + data.B[i][1] * e) * sz, p = data.P[i];
        p[0] += (tx - p[0]) * 0.08; p[1] += (ty - p[1]) * 0.08;
        x.fillStyle = `hsla(${260 + e * 100 + (i % 60)},80%,${70 - e * 8}%,.5)`; x.fillRect(p[0], p[1], 1.6, 1.6);
      }
      x.globalCompositeOperation = "source-over";
    },
    godName: "物化",
    godTick() { const n = performance.now(); if (n - (DR.lastFlip || 0) > 2200) { DR.lastFlip = n; setDream(!DR.dream, true); } },
    sig(api, SIG) { SIG.god = (on) => { DR.god = on; }; },
  };

  /* ==========================================================================
     对外接口
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "项目", route: "projects", desc: "做过的东西。醒着做的，也有梦里想到的。" },
      article: { name: "文章", title: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "此刻最清晰的", all: "全部", related: "同一个梦里的", missing: "这一页像醒来后忘掉的梦" },
    hint: SITE.question || "",
    footer: "周与胡蝶，则必有分矣。此之谓物化。",
    init(ctx) { ITEMS = ctx.items; sky.init(); initToggle(); },
    mountHero, unmountHero, cover,
    setEnabled(on) { enabled = on; sky.loop(); if (hero) hero.loop(); },
  };
})();
