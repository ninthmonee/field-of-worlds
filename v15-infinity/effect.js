/* ==========================================================================
   无限符号 · 特效
   黑板上的粉笔 ∞：作品是挂在上面的小珠子，永远走不完
   列表页是"希尔伯特旅馆"：住满了，也总能再住进一位客人
   ========================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  const SITE = window.SITE || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const TC = { project: "#F2E394", article: "#9ED3F2", video: "#F2A7B5", blog: "#B9E3A8" };
  let ITEMS = [];
  const INF = { god: false };
  window.INFINITY = INF;
  const FORMULAS = ["∞ + 1 = ∞", "ℵ₀", "1 + ½ + ¼ + ⅛ + … = 2", "0.999… = 1", "|ℕ| = |ℤ| = |ℚ|", "∑ 1/n² = π²/6", "∞ × 2 = ∞", "lim n→∞"];

  // 伯努利双纽线
  const lem = (t, a) => { const s = Math.sin(t), c = Math.cos(t), d = 1 + s * s; return [(a * c) / d, (a * s * c) / d]; };

  /* ==========================================================================
     粉笔笔触：很多抖动的短线叠在一起
     ========================================================================== */
  function chalkLine(g, pts, col, w, alpha = 0.9) {
    g.strokeStyle = col; g.lineCap = "round";
    for (let pass = 0; pass < 3; pass++) {
      g.globalAlpha = alpha * (pass ? 0.35 : 0.8); g.lineWidth = w * (pass ? 0.6 : 1);
      g.beginPath();
      pts.forEach(([x, y], i) => { const jx = (Math.random() - 0.5) * w * 0.5, jy = (Math.random() - 0.5) * w * 0.5; i ? g.lineTo(x + jx, y + jy) : g.moveTo(x + jx, y + jy); });
      g.stroke();
    }
    // 粉笔留下的颗粒
    g.globalAlpha = alpha * 0.5; g.fillStyle = col;
    for (let i = 0; i < pts.length; i += 2) { const [x, y] = pts[i]; for (let k = 0; k < 2; k++) g.fillRect(x + (Math.random() - 0.5) * w * 2.4, y + (Math.random() - 0.5) * w * 2.4, 1, 1); }
    g.globalAlpha = 1;
  }
  function board(g, w, h, dense) {
    g.fillStyle = "#1E2B26"; g.fillRect(0, 0, w, h);
    // 擦过的痕迹
    for (let i = 0; i < (dense ? 14 : 8); i++) { const x = Math.random() * w, y = Math.random() * h, r = 80 + Math.random() * 220; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(220,230,220,.045)"); gr.addColorStop(1, "rgba(220,230,220,0)"); g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1.8, 0.6); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.restore(); }
  }

  /* ==========================================================================
     首屏
     ========================================================================== */
  let hero = null;
  function mountHero(el) {
    const box = el.querySelector(".hero-fx");
    const bg = document.createElement("canvas"); box.appendChild(bg);
    const c = document.createElement("canvas"); c.className = "inf-live"; box.appendChild(c);
    const gb = bg.getContext("2d"), g = c.getContext("2d");
    const ht = el.querySelector(".hero-title"); if (ht && ht.textContent.includes("，")) ht.innerHTML = ht.textContent.split("，").map((x, i, a) => x + (i < a.length - 1 ? "，" : "")).join("<br>");
    const tip = document.createElement("a"); tip.className = "inf-tip"; tip.hidden = true; el.appendChild(tip);
    const beads = ITEMS.map((x, i) => ({ x, u: (i / ITEMS.length) * TAU, px: 0, py: 0, r: 6 }));
    const st = { el, c, g, t0: performance.now(), last: performance.now(), running: false, visible: true, raf: 0, dust: [], hover: null, mx: -1e4, my: -1e4, laps: 0 };
    hero = st;
    function size() {
      const d = Math.min(devicePixelRatio || 1, 2), r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.narrow = st.w < 760;
      [bg, c].forEach((cv) => { cv.width = st.w * d; cv.height = st.h * d; }); gb.setTransform(d, 0, 0, d, 0, 0); g.setTransform(d, 0, 0, d, 0, 0);
      st.cx = st.narrow ? st.w * 0.5 : st.w * 0.71; st.cy = st.narrow ? st.h * 0.27 : st.h * 0.5;
      st.A = st.narrow ? st.w * 0.44 : Math.min(st.w * 0.24, st.h * 0.52);
      // 静态黑板：公式和一个粉笔画的 ∞
      board(gb, st.w, st.h, true);
      gb.font = `${Math.max(16, st.w * 0.014)}px "Long Cang", "Noto Serif SC", cursive`; gb.fillStyle = "rgba(241,239,230,.22)";
      const spots = st.narrow ? [] : [[0.42, 0.14], [0.84, 0.13], [0.45, 0.86], [0.66, 0.93], [0.9, 0.27], [0.62, 0.24]];
      spots.forEach(([x, y], i) => { gb.save(); gb.translate(st.w * x, st.h * y); gb.rotate((Math.random() - 0.5) * 0.12); gb.fillText(FORMULAS[i], 0, 0); gb.restore(); });
      const pts = []; for (let i = 0; i <= 400; i++) { const [x, y] = lem((i / 400) * TAU, st.A); pts.push([st.cx + x, st.cy + y]); }
      chalkLine(gb, pts, "#F1EFE6", Math.max(3, st.A * 0.022));
      if (!st.running) draw(performance.now());
    }
    function draw(now) {
      const dt = Math.min(0.05, (now - st.last) / 1000), t = (now - st.t0) / 1000; st.last = now;
      const live = enabled && !reduce, sp = (INF.god ? 1.6 : 0.16) * (st.hover ? 0.15 : 1);
      g.clearRect(0, 0, st.w, st.h);
      // 粉笔灰沿着 ∞ 流动
      if (live) for (let k = 0; k < (INF.god ? 10 : 3); k++) st.dust.push({ u: Math.random() * TAU, v: rand(0.2, 0.6), o: rand(-1, 1) * st.A * 0.03, life: 1 });
      st.dust = st.dust.filter((p) => {
        p.u += dt * p.v * (INF.god ? 4 : 1); p.life -= dt * 0.25;
        const [x, y] = lem(p.u, st.A + p.o); g.globalAlpha = Math.max(0, p.life) * 0.6; g.fillStyle = "#F1EFE6"; g.fillRect(st.cx + x, st.cy + y, 1.4, 1.4);
        return p.life > 0;
      });
      g.globalAlpha = 1;
      // 珠子：每件作品一颗
      beads.forEach((b) => {
        if (live) b.u += dt * sp;
        const [x, y] = lem(b.u, st.A), depth = Math.sin(b.u * 2);
        b.px = st.cx + x; b.py = st.cy + y; b.r = 6 + depth * 2;
        const col = TC[b.x.type] || "#F2E394", on = st.hover === b;
        g.fillStyle = col; g.shadowColor = col; g.shadowBlur = on ? 18 : 6;
        g.beginPath(); g.arc(b.px, b.py, b.r * (on ? 1.6 : 1), 0, TAU); g.fill(); g.shadowBlur = 0;
      });
      st.laps = Math.floor((beads[0]?.u || 0) / TAU);
      if (st.hover) {
        const b = st.hover; tip.hidden = false; tip.href = `#/p/${b.x.slug}`; tip.textContent = String(b.x.title);
        tip.style.left = `${b.px + 14}px`; tip.style.top = `${b.py - 14}px`; tip.style.setProperty("--c", TC[b.x.type]);
      } else tip.hidden = true;
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; st.last = performance.now(); const f = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(f); }; st.raf = requestAnimationFrame(f); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); }
    }
    st.loop = loop;
    const pick = () => { let best = null, bd = 22; beads.forEach((b) => { const d = Math.hypot(b.px - st.mx, b.py - st.my); if (d < bd) { bd = d; best = b; } }); return best; };
    st.onMove = (e) => { const r = box.getBoundingClientRect(); st.mx = e.clientX - r.left; st.my = e.clientY - r.top; const b = pick(); if (b !== st.hover && b) window.FXKIT?.audio?.play?.("hover"); st.hover = b; c.style.cursor = b ? "pointer" : ""; if (!st.running) draw(performance.now()); };
    c.addEventListener("pointermove", st.onMove);
    c.addEventListener("pointerleave", () => { st.hover = null; });
    c.addEventListener("click", () => { if (st.hover) location.hash = `#/p/${st.hover.x.slug}`; });
    st.onResize = size; addEventListener("resize", size);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); }); st.io.observe(el);
    size(); loop();
    document.fonts?.ready?.then(() => { if (hero === st) size(); });
  }
  function unmountHero() { if (!hero) return; hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect(); removeEventListener("resize", hero.onResize); hero = null; }

  /* ==========================================================================
     希尔伯特旅馆：列表页每件作品住一个房间
     ========================================================================== */
  const ops = [];
  function enhance() {
    const main = document.getElementById("main"), view = document.body.dataset.view;
    if (view !== "list" && view !== "home") return;
    const cards = [...main.querySelectorAll(".card, .row")]; if (!cards.length) return;
    const room = (i) => ops.reduce((n, op) => (op === 1 ? n + 1 : n * 2), i + 1);
    cards.forEach((el, i) => {
      let b = el.querySelector(".inf-room");
      if (!b) { b = document.createElement("span"); b.className = "inf-room"; (el.querySelector("a") || el).appendChild(b); }
      b.textContent = `房间 ${room(i)}`;
    });
    if (view === "list" && !main.querySelector(".inf-hotel")) {
      const bar = document.createElement("div"); bar.className = "inf-hotel";
      bar.innerHTML = `<div><b>希尔伯特旅馆</b><span>房间有无穷多间，而且全都住满了。</span></div><button type="button" data-g="1">来了一位新客人</button><button type="button" data-g="inf">来了无穷多位客人</button><output></output>`;
      const head = main.querySelector(".page-head"); (head || main.firstElementChild).after(bar);
      const out = bar.querySelector("output");
      const relabel = () => cards.forEach((el, i) => { const b = el.querySelector(".inf-room"); b.classList.remove("moved"); void b.offsetWidth; b.textContent = `房间 ${room(i)}`; b.classList.add("moved"); });
      bar.addEventListener("click", (e) => {
        const btn = e.target.closest("button"); if (!btn) return;
        if (btn.dataset.g === "1") { ops.push(1); out.textContent = `每位客人都从 n 号房搬到 n + 1 号房。1 号房空出来了，新客人住了进去。`; }
        else { ops.push(2); out.textContent = `每位客人都从 n 号房搬到 2n 号房。所有奇数号房间都空出来了，无穷多位新客人全都住了进去。`; }
        relabel(); window.FXKIT?.audio?.play?.("route");
      });
    }
  }

  /* ==========================================================================
     封面：黑板上的 ∞ 和一道公式
     ========================================================================== */
  let seq = 0;
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "inf")), id = "inf" + (seq++).toString(36), col = TC[x.type] || "#F2E394";
    const W = 400, H = Math.round(400 * ratio), cx = W * (0.45 + r() * 0.1), cy = H * 0.48, A = Math.min(W * 0.34, H * 0.7), rot = (r() - 0.5) * 0.3;
    let d = "", d2 = ""; for (let i = 0; i <= 160; i++) { const [px, py] = lem((i / 160) * TAU, A); d += (i ? "L" : "M") + (cx + px).toFixed(1) + " " + (cy + py).toFixed(1); const [qx, qy] = lem((i / 160) * TAU, A * 0.97); d2 += (i ? "L" : "M") + (cx + qx + 1).toFixed(1) + " " + (cy + qy + 1).toFixed(1); }
    const f = FORMULAS[Math.floor(r() * FORMULAS.length)];
    let bead = ""; for (let i = 0; i < 4; i++) { const [bx, by] = lem(r() * TAU, A); bead += `<circle cx="${(cx + bx).toFixed(1)}" cy="${(cy + by).toFixed(1)}" r="5" fill="${i ? "#F1EFE6" : col}"/>`; }
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><filter id="${id}"><feTurbulence baseFrequency=".8" numOctaves="2" seed="${Math.floor(r() * 99)}"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter>
      <radialGradient id="${id}b" cx="40%" cy="40%" r="80%"><stop offset="0" stop-color="#26362F"/><stop offset="1" stop-color="#18231F"/></radialGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#${id}b)"/>
      <g transform="rotate(${(rot * 57).toFixed(1)} ${cx} ${cy})" filter="url(#${id})"><path d="${d}" fill="none" stroke="#F1EFE6" stroke-width="5" stroke-linecap="round" opacity=".85"/><path d="${d2}" fill="none" stroke="#F1EFE6" stroke-width="2" opacity=".35"/>${bead}</g>
      <text x="22" y="${H - 22}" font-family="Long Cang, cursive" font-size="22" fill="${col}" opacity=".8">${f}</text>
    </svg>`;
  }

  /* ==========================================================================
     fxkit 扩展：沿着 ∞ 走的竖琴琶音，两个圈是两个调
     ========================================================================== */
  const harp = (a, f, o = {}) => a.pluck(f, { vol: o.vol ?? 0.06, dur: o.dur || 2.4, damp: 0.997, bright: 0.3, cutoff: 3600, rev: 0.5, t: o.t, pan: o.pan });
  window.FXKIT_EXT = window.FXKIT_EXT || {};
  window.FXKIT_EXT.infinity = {
    label: "无限符号",
    ui: { bg: "rgba(30,43,38,.97)", fg: "#F1EFE6", accent: "#F2E394", line: "rgba(241,239,230,.16)", radius: "6px" },
    tilt: ".feature, .card a",
    magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .ht, .view-toggle button, .inf-hotel button",
    reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head, .inf-hotel",
    hoverSel: "a, button",
    colors: () => ["#F1EFE6", "#F2E394", "#9ED3F2", "#F2A7B5"],
    css: `
      html[data-kit=infinity] .kit-cursor .a{width:26px;height:14px;margin:-7px -13px;background:none;border:0}
      html[data-kit=infinity] .kit-cursor .a::before{content:"∞";position:absolute;left:0;top:-12px;font:28px/1 "Long Cang",cursive;color:#F1EFE6;opacity:.8}
      html[data-kit=infinity] .kit-cursor .b{width:5px;height:5px;margin:-2.5px;border-radius:50%;background:#F2E394}
      html[data-kit=infinity] .kit-cursor.lock .a::before{color:#F2E394;transform:scale(1.4)}
      html[data-kit=infinity] .kit-in{animation:kin-inf .9s cubic-bezier(.2,.7,.2,1) both}
      @keyframes kin-inf{from{opacity:0;clip-path:inset(0 100% 0 0);filter:blur(1px)}to{clip-path:inset(0)}}
      .inf-intro{position:absolute;inset:0}
      .inf-intro p{position:absolute;left:0;right:0;bottom:14%;margin:0;text-align:center;font:clamp(30px,4vw,48px) "Long Cang",cursive;color:#F2E394;opacity:0;animation:inf-fade .8s 1.8s forwards}
      @keyframes inf-fade{to{opacity:1}}`,
    sound: {
      hover: (a) => harp(a, a.hz(523.3, a.MODES.major, Math.floor(Math.random() * 8)), { vol: 0.035, dur: 1.6 }),
      click: (a, x = 0.5) => { const d = Math.floor(x * 7); [0, 2, 4, 7].forEach((k, i) => harp(a, a.hz(261.6, a.MODES.major, d + k), { vol: 0.06, t: i * 0.05 })); },
      route: (a) => { for (let i = 0; i < 8; i++) { const [x, y] = lem((i / 8) * TAU, 1); harp(a, a.hz(x > 0 ? 261.6 : 196, a.MODES.major, Math.round(7 - y * 8 + x * 2)), { vol: 0.045, t: i * 0.07 }); } },
      open: (a) => { for (let i = 0; i < 16; i++) { const [x, y] = lem((i / 16) * TAU, 1); harp(a, a.hz(x > 0 ? 261.6 : 196, a.MODES.major, Math.round(7 - y * 8 + x * 2)), { vol: 0.05, t: i * 0.08, pan: x * 0.8 }); } },
    },
    ambient(a) {
      let lobe = 0;
      return a.music({
        bpm: 92, root: 261.6, mode: a.MODES.major, beats: 4, prog: [[0, 2, 4]],
        each: (i) => {
          // 一个 ∞ = 32 个八分音符；右边的圈在 C 大调，左边的圈在 G 大调，交叉点换调
          const u = ((i.i % 32) / 32) * TAU, [x, y] = lem(u, 1), cur = x >= 0 ? 0 : 1;
          const root = cur ? 196 : 261.6;
          harp(a, a.hz(root, a.MODES.major, Math.round(7 - y * 8 + x * 2)), { vol: 0.04, pan: x * 0.7 });
          if (cur !== lobe || i.i === 0) { lobe = cur; harp(a, root / 2, { vol: 0.07, dur: 3.2 }); a.padChord([root, root * 1.26, root * 1.5], { dur: i.step * 16, vol: 0.01, type: "sine", cutoff: 1400 }); }
          if (i.i % 8 === 4 && Math.random() < 0.4) a.bell(a.hz(root, a.MODES.major, 11 + Math.floor(Math.random() * 3)), { ratio: 4, index: 0.4, dur: 1.6, vol: 0.012, rev: 0.7 });
        },
      });
    },
    trail(api, x, y) { if (Math.random() < 0.6) api.add({ k: "chalk", x: x + api.rand(-2, 2), y: y + api.rand(-2, 2), vy: api.rand(0.2, 0.6), life: 1, decay: 0.02 }); },
    burst(api, x, y) { for (let i = 0; i < 48; i++) api.add({ k: "lem", x, y, u: (i / 48) * TAU, life: 1, decay: 0.012 }); },
    draw(api, p, a) {
      const g = api.g;
      if (p.k === "chalk") { p.y += p.vy; g.globalAlpha = a * 0.6; g.fillStyle = "#F1EFE6"; g.fillRect(p.x, p.y, 1.5, 1.5); }
      if (p.k === "lem") { p.u += 0.04; const s = (1 - a) * 70 + 10, [lx, ly] = lem(p.u, s); g.globalAlpha = a; g.fillStyle = p.u % 1 < 0.1 ? "#F2E394" : "#F1EFE6"; g.fillRect(p.x + lx - 1, p.y + ly - 1, 2, 2); }
    },
    async intro(api, { wait, label }) {
      const S = api.stage("#1E2B26");
      S.el.insertAdjacentHTML("beforeend", `<div class="inf-intro"><p>∞ + 1 = ∞</p></div>${label}`);
      const { x, w, h } = S, t0 = performance.now(), dur = 2600, A = Math.min(w * 0.32, h * 0.5);
      board(x, w, h);
      api.A.play("open");
      let drawn = 0;
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / (dur * 0.7)), n = Math.floor(k * 300);
        if (n > drawn) { const pts = []; for (let i = Math.max(0, drawn - 1); i <= n; i++) { const [px, py] = lem((i / 300) * TAU - Math.PI / 2, A); pts.push([w / 2 + px, h * 0.44 + py]); } chalkLine(x, pts, "#F1EFE6", Math.max(4, A * 0.03)); drawn = n; }
        if (performance.now() - t0 < dur) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(dur + 300);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    },
    saverBg: "#1E2B26",
    clockStyle: `font:clamp(70px,12vw,160px) "Long Cang",cursive;color:#F1EFE6;letter-spacing:.04em`,
    clockBottom: true,
    saverInit(api, data) { data.p = Array.from({ length: 500 }, () => ({ u: Math.random() * TAU, v: 0.2 + Math.random() * 0.5, o: (Math.random() - 0.5) * 0.06 })); },
    saverFrame(api, x, w, h, t, data) {
      x.fillStyle = "rgba(30,43,38,.25)"; x.fillRect(0, 0, w, h);
      const A = Math.min(w * 0.32, h * 0.55);
      data.p.forEach((p) => { p.u += 0.004 * p.v * 6; const [px, py] = lem(p.u, A * (1 + p.o)); x.fillStyle = "rgba(241,239,230,.6)"; x.fillRect(w / 2 + px, h * 0.36 + py, 1.6, 1.6); });
    },
    godName: "无穷",
    sig(api, SIG) { SIG.god = (on) => { INF.god = on; }; },
  };

  /* ==========================================================================
     对外接口
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "项目", route: "projects", desc: "做过的东西。做完一件，总还有下一件。" },
      article: { name: "文章", title: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "第一号房间", all: "所有房间", related: "隔壁的房间", missing: "这间房是空的（在无穷旅馆里，这很少见）" },
    hint: SITE.question || "",
    footer: "写不完的，就留给下一个 n。",
    init(ctx) { ITEMS = ctx.items; },
    mountHero, unmountHero, cover, enhance,
    setEnabled(on) { enabled = on; if (hero) hero.loop(); },
  };
})();
