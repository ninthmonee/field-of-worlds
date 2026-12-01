/* ==========================================================================
   数字版 · 特效
   背景数据流 + 首屏粒子文字（多个词之间重组）+ 标题解码 + 扫描线转场 + 数据封面
   ========================================================================== */
(function () {
  "use strict";

  const COLORS = { project: "#4DA3FF", article: "#B48CFF", video: "#FF7A45", blog: "#3EE0D0" };
  const BG = "#070B14";
  const GLYPHS = "0123456789ABCDEF<>/=+*#";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;

  /* ==========================================================================
     背景数据流
     ========================================================================== */
  const rain = {
    c: null, g: null, w: 0, h: 0, cols: [], size: 16, last: 0, raf: 0, running: false, dim: 0, dimTarget: 0, mx: -999, my: -999,
    init() {
      this.c = document.querySelector(".sky"); this.g = this.c.getContext("2d");
      this.resize(); addEventListener("resize", () => this.resize());
      addEventListener("pointermove", (e) => { this.mx = e.clientX; this.my = e.clientY; }, { passive: true });
      document.addEventListener("visibilitychange", () => this.loop());
      this.loop();
    },
    resize() {
      this.w = innerWidth; this.h = innerHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      this.c.width = this.w * dpr; this.c.height = this.h * dpr;
      this.c.style.width = this.w + "px"; this.c.style.height = this.h + "px";
      this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.g.fillStyle = BG; this.g.fillRect(0, 0, this.w, this.h);
      const n = Math.ceil(this.w / this.size);
      this.cols = Array.from({ length: n }, () => ({ y: Math.random() * this.h, sp: 0.4 + Math.random() * 0.9, on: Math.random() < 0.55 }));
      if (!this.running) this.still();
    },
    still() {
      // 关闭特效时的静态画面：稀疏的字符网格
      const g = this.g; g.fillStyle = BG; g.fillRect(0, 0, this.w, this.h);
      g.font = `12px "JetBrains Mono", monospace`;
      for (let x = 0; x < this.w; x += this.size * 2) for (let y = 0; y < this.h; y += this.size * 2) {
        if (Math.random() < 0.12) { g.fillStyle = "rgba(77,163,255,.07)"; g.fillText(GLYPHS[Math.floor(Math.random() * GLYPHS.length)], x, y); }
      }
    },
    loop() {
      const want = enabled && !reduce && !document.hidden;
      if (want && !this.running) { this.running = true; const step = (t) => { if (!this.running) return; this.frame(t); this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); }
      else if (!want && this.running) { this.running = false; cancelAnimationFrame(this.raf); this.still(); }
    },
    frame(now) {
      if (now - this.last < 55) return; // 约 18 帧，更像老式终端
      this.last = now;
      this.dim += (this.dimTarget - this.dim) * 0.1;
      const g = this.g, S = this.size;
      g.fillStyle = "rgba(7,11,20,.16)"; g.fillRect(0, 0, this.w, this.h);
      g.font = `500 13px "JetBrains Mono", monospace`;
      const base = 0.16 * (1 - this.dim * 0.85);
      this.cols.forEach((col, i) => {
        if (!col.on) { if (Math.random() < 0.002) col.on = true; return; }
        const x = i * S + 2;
        col.y += S * col.sp;
        const near = Math.max(0, 1 - Math.hypot(x - this.mx, col.y - this.my) / 220);
        const ch = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        g.fillStyle = near > 0 ? `rgba(255,122,69,${(base + near * 0.6).toFixed(3)})` : `rgba(130,185,255,${(base * 1.9).toFixed(3)})`;
        g.fillText(ch, x, col.y);
        if (col.y > this.h + 40) { col.y = -Math.random() * 200; col.sp = 0.4 + Math.random() * 0.9; col.on = Math.random() < 0.7; }
      });
    },
  };

  /* ==========================================================================
     首屏粒子文字
     ========================================================================== */
  let hero = null;
  function sprites() {
    const out = {};
    const make = (col) => GLYPHS.split("").map((ch) => {
      const c = document.createElement("canvas"); c.width = 12; c.height = 14;
      const g = c.getContext("2d"); g.font = `700 11px "JetBrains Mono", monospace`; g.fillStyle = col; g.textBaseline = "top"; g.fillText(ch, 1, 1);
      return c;
    });
    out.main = make(COLORS.project); out.hot = make(COLORS.video); out.white = make("#E6EEFF"); out.teal = make(COLORS.blog);
    return out;
  }
  let SPR = null;

  function mountHero(el, ctx) {
    const words = (window.SITE && window.SITE.words && window.SITE.words.length) ? window.SITE.words : ["代码", "文字", "影像", "思考"];
    const box = el.querySelector(".hero-fx");
    const c = document.createElement("canvas"); box.appendChild(c);
    const g = c.getContext("2d");
    const coord = document.createElement("div"); coord.className = "hero-coord"; el.appendChild(coord);
    SPR = SPR || sprites();
    const st = { el, c, g, words, wi: 0, parts: [], targets: [], mx: -9999, my: -9999, running: false, visible: true, raf: 0, nextMorph: 0, t0: performance.now() };
    hero = st;

    function sample(word) {
      const narrow = st.w < 760;
      const rw = narrow ? st.w * 0.92 : st.w * 0.5, rh = narrow ? 230 : st.h * 0.62;
      const ox = narrow ? st.w * 0.04 : st.w * 0.47, oy = narrow ? 18 : st.h * 0.16;
      const off = document.createElement("canvas"); off.width = Math.ceil(rw); off.height = Math.ceil(rh);
      const og = off.getContext("2d");
      let fs = rh * 0.9;
      og.font = `900 ${fs}px "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", sans-serif`;
      const mw = og.measureText(word).width;
      if (mw > rw * 0.96) fs *= (rw * 0.96) / mw;
      og.font = `900 ${fs}px "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", sans-serif`;
      og.textAlign = "center"; og.textBaseline = "middle"; og.fillStyle = "#fff";
      og.fillText(word, rw / 2, rh / 2);
      const data = og.getImageData(0, 0, off.width, off.height).data;
      const step = narrow ? 5 : Math.max(6, Math.round(st.w / 230));
      const pts = [];
      for (let y = 0; y < off.height; y += step) for (let x = 0; x < off.width; x += step) {
        if (data[(y * off.width + x) * 4 + 3] > 128) pts.push([ox + x + (Math.random() - 0.5) * 1.5, oy + y + (Math.random() - 0.5) * 1.5]);
      }
      for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
      return pts;
    }
    function layout() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height;
      c.width = st.w * dpr; c.height = st.h * dpr; c.style.width = st.w + "px"; c.style.height = st.h + "px";
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      st.targets = st.words.map(sample);
      const n = Math.min(3200, Math.max(...st.targets.map((t) => t.length)) + 120);
      while (st.parts.length < n) {
        const roll = Math.random();
        st.parts.push({ x: Math.random() * st.w, y: Math.random() * st.h, vx: 0, vy: 0, gi: Math.floor(Math.random() * GLYPHS.length), set: roll < 0.08 ? "hot" : roll < 0.16 ? "white" : roll < 0.26 ? "teal" : "main", tx: 0, ty: 0, free: true, a: 0 });
      }
      st.parts.length = n;
      assign();
      if (!st.running) render(true);
    }
    function assign() {
      const T = st.targets[st.wi];
      st.parts.forEach((p, i) => {
        if (i < T.length) { p.tx = T[i][0]; p.ty = T[i][1]; p.free = false; }
        else { p.tx = Math.random() * st.w; p.ty = Math.random() * st.h; p.free = true; }
      });
    }
    function render(settle) {
      const { g } = st;
      g.clearRect(0, 0, st.w, st.h);
      const now = performance.now();
      if (!settle && now > st.nextMorph) {
        if (st.nextMorph) { st.wi = (st.wi + 1) % st.words.length; assign(); }
        st.nextMorph = now + 3800;
      }
      for (const p of st.parts) {
        if (settle) { p.x = p.tx; p.y = p.ty; p.a = p.free ? 0.08 : 0.95; }
        else {
          const dx = p.x - st.mx, dy = p.y - st.my, d2 = dx * dx + dy * dy;
          if (d2 < 9000) { const d = Math.sqrt(d2) || 1, f = (1 - d / 95) * 3.2; p.vx += (dx / d) * f; p.vy += (dy / d) * f; }
          p.vx = (p.vx + (p.tx - p.x) * (p.free ? 0.004 : 0.055)) * 0.84;
          p.vy = (p.vy + (p.ty - p.y) * (p.free ? 0.004 : 0.055)) * 0.84;
          p.x += p.vx; p.y += p.vy;
          p.a += ((p.free ? 0.1 : 0.95) - p.a) * 0.06;
          if (Math.random() < 0.015) p.gi = Math.floor(Math.random() * GLYPHS.length);
          if (p.free && Math.abs(p.tx - p.x) < 4) { p.tx = Math.random() * st.w; p.ty = Math.random() * st.h; }
        }
        const sp = Math.hypot(p.vx, p.vy);
        g.globalAlpha = Math.min(1, p.a + sp * 0.04);
        g.drawImage(SPR[sp > 5 ? "hot" : p.set][p.gi], p.x - 5, p.y - 6);
      }
      g.globalAlpha = 1;
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; const step = () => { if (!st.running) return; render(false); st.raf = requestAnimationFrame(step); }; st.raf = requestAnimationFrame(step); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); render(true); }
    }
    st.loop = loop;
    st.onMove = (e) => {
      const r = c.getBoundingClientRect(); st.mx = e.clientX - r.left; st.my = e.clientY - r.top;
      coord.textContent = `x=${String(Math.max(0, Math.round(st.mx))).padStart(4, "0")}  y=${String(Math.max(0, Math.round(st.my))).padStart(4, "0")}  n=${st.parts.length}`;
    };
    st.onLeave = () => { st.mx = st.my = -9999; };
    el.addEventListener("pointermove", st.onMove);
    el.addEventListener("pointerleave", st.onLeave);
    coord.textContent = `x=0000  y=0000  n=0`;
    st.onResize = () => layout();
    addEventListener("resize", st.onResize);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); });
    st.io.observe(el);
    const start = () => { if (hero !== st) return; layout(); if (!enabled || reduce) render(true); loop(); coord.textContent = `x=0000  y=0000  n=${st.parts.length}`; };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(start);
  }
  function unmountHero() {
    if (!hero) return;
    hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect();
    removeEventListener("resize", hero.onResize);
    hero = null;
  }

  /* ==========================================================================
     标题解码
     ========================================================================== */
  const SCR = "01ABCDEF#%&*<>/=+▓▒░";
  const io = "IntersectionObserver" in window ? new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { io.unobserve(en.target); decode(en.target); } }), { threshold: 0.3 }) : null;
  function decode(el) {
    const nodes = [];
    const walk = (n) => n.nodeType === 3 ? (n.nodeValue.trim() && nodes.push(n)) : n.childNodes.forEach(walk);
    walk(el);
    const orig = nodes.map((n) => n.nodeValue);
    const total = orig.join("").length;
    const dur = Math.min(900, 300 + total * 35);
    const offs = []; let acc = 0; orig.forEach((s) => { offs.push(acc); acc += s.length; });
    const t0 = performance.now();
    el.classList.add("decoding");
    const step = (now) => {
      const k = (now - t0) / dur;
      nodes.forEach((n, ni) => {
        const s = orig[ni];
        let out = "";
        for (let i = 0; i < s.length; i++) {
          const pos = (offs[ni] + i) / Math.max(1, total);
          out += k > pos * 0.75 + 0.25 || s[i] === " " ? s[i] : SCR[Math.floor(Math.random() * SCR.length)];
        }
        n.nodeValue = out;
      });
      if (k < 1) requestAnimationFrame(step);
      else { nodes.forEach((n, i) => (n.nodeValue = orig[i])); el.classList.remove("decoding"); }
    };
    requestAnimationFrame(step);
  }
  function enhance(root) {
    if (!enabled || reduce || !io) return;
    root.querySelectorAll('[data-fx="title"]:not([data-decoded])').forEach((el) => { el.dataset.decoded = "1"; io.observe(el); });
  }

  /* ==========================================================================
     数据封面
     ========================================================================== */
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "dat"));
    const W = 400, H = Math.round(400 * ratio);
    const col = COLORS[x.type] || "#4DA3FF";
    const cs = 20, cols = Math.ceil(W / cs), rows = Math.ceil(H / cs);
    // 一块"热点"：以某点为中心的强度场
    const hx = r() * cols, hy = r() * rows, hr = 3 + r() * 5;
    const hx2 = r() * cols, hy2 = r() * rows, hr2 = 2 + r() * 3;
    let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="${W}" height="${H}" fill="#0A101C"/>`;
    for (let yy = 0; yy < rows; yy++) for (let xx = 0; xx < cols; xx++) {
      const d = Math.min(Math.hypot(xx - hx, (yy - hy) * 1.3) / hr, Math.hypot(xx - hx2, (yy - hy2) * 1.3) / hr2);
      const v = Math.max(0, 1 - d) * (0.6 + r() * 0.4);
      if (v > 0.05) s += `<rect x="${xx * cs + 1}" y="${yy * cs + 1}" width="${cs - 2}" height="${cs - 2}" fill="${col}" fill-opacity="${(v * 0.85).toFixed(2)}"/>`;
      else if (r() < 0.12) s += `<text x="${xx * cs + 5}" y="${yy * cs + 14}" font-family="monospace" font-size="10" fill="#5B6B8C" fill-opacity=".55">${"0123456789ABCDEF"[Math.floor(r() * 16)]}</text>`;
    }
    // 波形
    let path = `M0 ${(H * 0.78).toFixed(0)}`;
    for (let xx = 0; xx <= W; xx += 8) path += ` L${xx} ${(H * 0.78 + Math.sin(xx * 0.05 + r() * 6) * 6 + (r() - 0.5) * 14).toFixed(1)}`;
    s += `<path d="${path}" fill="none" stroke="#E6EEFF" stroke-opacity=".5" stroke-width="1.2"/>`;
    s += `<line x1="0" y1="${(H * (0.2 + r() * 0.5)).toFixed(0)}" x2="${W}" y2="${(H * (0.2 + r() * 0.5)).toFixed(0)}" stroke="${col}" stroke-opacity=".5" stroke-dasharray="2 4"/>`;
    s += `<text x="12" y="22" font-family="monospace" font-size="11" fill="#E6EEFF" fill-opacity=".7">0x${(hash(x.slug) >>> 0).toString(16).toUpperCase().padStart(8, "0")}</text>`;
    return s + `</svg>`;
  }

  /* ==========================================================================
     转场：扫描线擦除
     ========================================================================== */
  let wipe = null;
  function transition() {
    if (!wipe) { wipe = document.createElement("div"); wipe.className = "wipe"; wipe.setAttribute("aria-hidden", "true"); document.body.appendChild(wipe); }
    wipe.classList.remove("out"); void wipe.offsetWidth; wipe.classList.add("in");
    return new Promise((res) => setTimeout(res, 340));
  }

  window.EFFECT = {
    types: {
      project: { name: "项目", title: "~/projects", route: "projects", desc: "做过的东西。有的还在运行，有的已经归档。" },
      article: { name: "文章", title: "~/articles", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "~/videos", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "~/blog", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "正在运行", all: "全部输出", related: "相关进程", missing: "404：地址不存在" },
    hint: "移动鼠标扰动粒子",
    footer: "仍在编译中。",
    transitionScope: ".hero, .feature, .grid, .stream, .related, .pager",
    init() { rain.init(); },
    mountHero, unmountHero, cover, enhance, transition,
    setEnabled(on) { enabled = on; rain.loop(); if (hero) hero.loop(); },
    onRoute(kind) {
      rain.dimTarget = kind === "home" ? 0 : 1;
      if (wipe && wipe.classList.contains("in")) { wipe.classList.remove("in"); wipe.classList.add("out"); }
    },
  };
})();
