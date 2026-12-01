/* ==========================================================================
   衔尾蛇 · 特效
   一条咬住自己尾巴的蛇；蛇身上流过的文字，是这一页自己的源代码
   新的身体从蛇头后面长出来，旧的身体在尾尖被吞下
   ========================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  const SITE = window.SITE || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const TC = { project: "#A3271B", article: "#3E7B63", video: "#B8862B", blog: "#4B5D8A" };
  let ITEMS = [];
  const OU = { god: false, eaten: 0 };
  window.OUROBOROS = OU;

  /* ==========================================================================
     画一条衔尾蛇（首屏、开场、屏保、进度环共用）
     ========================================================================== */
  const SPAN = TAU * 0.99;
  function snake(g, o) {
    const { cx, cy, R, phase, t, text, mx, my } = o, N = 220, W = R * 0.15;
    const pt = (s) => {
      const a = phase - s * SPAN, r = R + Math.sin(s * 22 - t * 3) * R * 0.012;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, a];
    };
    const wid = (s) => W * (s < 0.04 ? 0.75 + s * 6 : 1 - Math.pow(Math.max(0, s - 0.55) / 0.45, 1.4) * 0.68);
    // 身体：从尾巴往头画，头最后画，盖住被咬住的尾尖
    for (let i = N - 1; i >= 0; i--) {
      const s0 = i / N, s1 = (i + 1) / N, [x0, y0, a0] = pt(s0), [x1, y1, a1] = pt(s1), w0 = wid(s0), w1 = wid(s1);
      const n0 = [Math.cos(a0), Math.sin(a0)], n1 = [Math.cos(a1), Math.sin(a1)];
      const band = Math.floor(i / 6) % 2;
      g.beginPath();
      g.moveTo(x0 + n0[0] * w0, y0 + n0[1] * w0); g.lineTo(x1 + n1[0] * w1, y1 + n1[1] * w1);
      g.lineTo(x1 - n1[0] * w1, y1 - n1[1] * w1); g.lineTo(x0 - n0[0] * w0, y0 - n0[1] * w0); g.closePath();
      g.fillStyle = o.god ? `hsl(${(i * 3 + t * 120) % 360},55%,${band ? 42 : 34}%)` : band ? o.c1 || "#3E7B63" : o.c2 || "#2F6150";
      g.fill();
      // 鳞片
      if (i % 3 === 0 && w0 > 3) {
        g.strokeStyle = o.scale || "rgba(232,214,160,.35)"; g.lineWidth = 1;
        g.beginPath(); g.arc(x0, y0, w0 * 0.85, a0 + Math.PI * 0.5 - 0.6, a0 + Math.PI * 0.5 + 0.6); g.stroke();
      }
    }
    // 腹部的金线
    g.strokeStyle = o.gold || "#B8862B"; g.lineWidth = Math.max(1, W * 0.07);
    for (const side of [1, -1]) { g.beginPath(); for (let i = 0; i <= N; i++) { const s = i / N, [x, y, a] = pt(s), w = wid(s) * 0.98 * side; i ? g.lineTo(x + Math.cos(a) * w, y + Math.sin(a) * w) : g.moveTo(x + Math.cos(a) * w, y + Math.sin(a) * w); } g.stroke(); }
    // 文字：从颈后流向尾巴，到尾尖被吞下
    if (text) {
      const fs = Math.max(8, W * 0.9), step = fs * 0.72 / (R * SPAN), flow = (t * (o.god ? 10 : 1.6)) % 1e6;
      g.font = `500 ${fs}px "JetBrains Mono", monospace`; g.textAlign = "center"; g.textBaseline = "middle";
      const off = (flow * step) % step;
      for (let s = 0.05 + off, k = 0; s < 0.97; s += step, k++) {
        const w = wid(s); if (w < fs * 0.45) continue;
        const [x, y, a] = pt(s), idx = Math.floor((s - off) / step - flow) % text.length, ch = text[(idx + text.length) % text.length];
        g.save(); g.translate(x, y); g.rotate(a - Math.PI / 2 + Math.PI); g.fillStyle = o.ink || "rgba(240,228,196,.92)"; g.globalAlpha = Math.min(1, w / fs); g.fillText(ch, 0, 0); g.restore();
      }
      g.globalAlpha = 1;
    }
    // 头：张着嘴咬住尾尖
    const [hx, hy, ha] = pt(0), dir = ha + Math.PI / 2 + 0.32, HL = W * 2.3;
    g.save(); g.translate(hx, hy); g.rotate(dir);
    g.fillStyle = o.god ? "#B8862B" : o.c1 || "#3E7B63"; g.strokeStyle = o.line || "#2A1E14"; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -W * 1.05); g.quadraticCurveTo(HL * 0.75, -W * 1.25, HL, -W * 0.35); g.lineTo(HL * 0.55, -W * 0.05);
    g.lineTo(HL * 0.55, W * 0.05); g.lineTo(HL * 0.95, W * 0.45); g.quadraticCurveTo(HL * 0.7, W * 1.2, 0, W * 1.05); g.closePath(); g.fill(); g.stroke();
    // 嘴里的红
    g.fillStyle = "#A3271B"; g.beginPath(); g.moveTo(HL * 0.98, -W * 0.33); g.lineTo(HL * 0.55, -W * 0.03); g.lineTo(HL * 0.55, W * 0.03); g.lineTo(HL * 0.93, W * 0.43); g.closePath(); g.fill();
    // 眼睛：跟着鼠标
    const ex = HL * 0.55, ey = -W * 0.62, ER = W * 0.32;
    g.fillStyle = o.gold || "#B8862B"; g.beginPath(); g.arc(ex, ey, ER, 0, TAU); g.fill(); g.stroke();
    let lx = 0, ly = 0;
    if (mx != null) { const c = Math.cos(-dir), sn = Math.sin(-dir), dx = mx - hx, dy = my - hy, ux = dx * c - dy * sn - ex, uy = dx * sn + dy * c - ey, l = Math.hypot(ux, uy) || 1; lx = (ux / l) * ER * 0.4; ly = (uy / l) * ER * 0.4; }
    g.fillStyle = "#1A120B"; g.beginPath(); g.ellipse(ex + lx, ey + ly, ER * 0.18, ER * 0.75, 0, 0, TAU); g.fill();
    g.restore();
  }
  function sourceText() {
    const html = document.documentElement.outerHTML.replace(/\s+/g, " ");
    return (html.length > 6000 ? html.slice(0, 6000) : html) + "  ·  ";
  }

  /* ==========================================================================
     首屏
     ========================================================================== */
  let hero = null;
  function mountHero(el) {
    const box = el.querySelector(".hero-fx");
    const c = document.createElement("canvas"); box.appendChild(c);
    const g = c.getContext("2d");
    const ht = el.querySelector(".hero-title"); if (ht && ht.textContent.includes("，")) ht.innerHTML = ht.textContent.split("，").map((x, i, a) => x + (i < a.length - 1 ? "，" : "")).join("<br>");
    const cap = document.createElement("div"); cap.className = "ou-cap";
    cap.innerHTML = `<span>蛇身上流过的，是这一页自己的源代码</span><b>已吞下 0 个字符</b>`; el.appendChild(cap);
    const st = { el, c, g, t0: performance.now(), running: false, visible: true, raf: 0, phase: -Math.PI / 2, mx: null, my: null, text: "", last: performance.now() };
    hero = st;
    setTimeout(() => { st.text = sourceText(); }, 50);
    function size() {
      const d = Math.min(devicePixelRatio || 1, 2), r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.narrow = st.w < 760;
      c.width = st.w * d; c.height = st.h * d; g.setTransform(d, 0, 0, d, 0, 0);
      st.cx = st.narrow ? st.w * 0.5 : st.w * 0.69; st.cy = st.narrow ? st.h * 0.27 : st.h * 0.5;
      st.R = st.narrow ? Math.min(st.w * 0.36, st.h * 0.2) : Math.min(st.w * 0.2, st.h * 0.32);
      if (!st.running) draw(performance.now());
    }
    function draw(now) {
      const t = (now - st.t0) / 1000, dt = Math.min(0.05, (now - st.last) / 1000); st.last = now;
      if (enabled && !reduce) { st.phase += dt * (OU.god ? 1.6 : 0.12); OU.eaten += dt * (OU.god ? 10 : 1.6) * 1.4; }
      g.clearRect(0, 0, st.w, st.h);
      // 炼金术手稿的圆环与刻字
      g.strokeStyle = "rgba(42,30,20,.25)"; g.lineWidth = 1;
      g.beginPath(); g.arc(st.cx, st.cy, st.R * 1.42, 0, TAU); g.stroke();
      g.beginPath(); g.arc(st.cx, st.cy, st.R * 1.5, 0, TAU); g.stroke();
      g.save(); g.translate(st.cx, st.cy); g.rotate(-st.phase * 0.3);
      g.fillStyle = "rgba(42,30,20,.55)"; g.font = `500 ${Math.max(11, st.R * 0.07)}px "Noto Serif SC", serif`; g.textAlign = "center";
      const ring = "一即是全 · 终即是始 · ἓν τὸ πᾶν · ", n = ring.length * 2;
      for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU); g.translate(0, -st.R * 1.46); g.fillText(ring[i % ring.length], 0, 4); g.restore(); }
      g.restore();
      g.fillStyle = "rgba(42,30,20,.08)"; g.beginPath(); g.arc(st.cx, st.cy, st.R * 0.72, 0, TAU); g.fill();
      snake(g, { cx: st.cx, cy: st.cy, R: st.R, phase: st.phase, t: enabled && !reduce ? t : 0, text: st.text, mx: st.mx, my: st.my, god: OU.god });
      cap.querySelector("b").textContent = `已吞下 ${Math.floor(OU.eaten).toLocaleString("en-US")} 个字符`;
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; st.last = performance.now(); const f = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(f); }; st.raf = requestAnimationFrame(f); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); }
    }
    st.loop = loop;
    st.onMove = (e) => { const r = box.getBoundingClientRect(); st.mx = e.clientX - r.left; st.my = e.clientY - r.top; if (!st.running) draw(performance.now()); };
    addEventListener("pointermove", st.onMove, { passive: true });
    st.onResize = size; addEventListener("resize", size);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); }); st.io.observe(el);
    size(); loop();
  }
  function unmountHero() { if (!hero) return; hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect(); removeEventListener("resize", hero.onResize); removeEventListener("pointermove", hero.onMove); hero = null; }

  /* ==========================================================================
     全站：左下角的蛇形进度环。读到底，蛇头咬住蛇尾
     ========================================================================== */
  let ring = null;
  function initRing() {
    ring = document.createElement("div"); ring.className = "ou-ring"; ring.setAttribute("aria-hidden", "true");
    ring.innerHTML = `<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="22" class="ou-track"/><circle cx="30" cy="30" r="22" class="ou-body" pathLength="100"/><circle class="ou-head" r="4.5"/></svg>`;
    document.body.appendChild(ring);
    const body = ring.querySelector(".ou-body"), head = ring.querySelector(".ou-head");
    const upd = () => {
      const max = document.documentElement.scrollHeight - innerHeight, k = max > 0 ? Math.min(1, scrollY / max) : 0, p = Math.max(0.02, k * 0.96);
      body.style.strokeDasharray = `${p * 100} 100`;
      const a = -Math.PI / 2 + p * TAU; head.setAttribute("cx", 30 + Math.cos(a) * 22); head.setAttribute("cy", 30 + Math.sin(a) * 22);
      ring.classList.toggle("bite", k > 0.985);
    };
    addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); ring.upd = upd; upd();
  }

  /* ==========================================================================
     详情页底部：最后一件作品"咬回"第一件
     ========================================================================== */
  function enhance() {
    const main = document.getElementById("main");
    if (document.body.dataset.view !== "detail" || main.querySelector(".ou-loop")) return;
    const slug = decodeURIComponent((location.hash.match(/#\/p\/([^/?#]+)/) || [])[1] || "");
    const i = ITEMS.findIndex((x) => x.slug === slug); if (i < 0) return;
    const nx = ITEMS[(i + 1) % ITEMS.length], last = i === ITEMS.length - 1;
    const box = document.createElement("a"); box.className = "ou-loop"; box.href = `#/p/${nx.slug}`;
    box.innerHTML = `<span>${last ? "这是最后一件。蛇头咬住了蛇尾，回到第一件：" : "接下来，蛇身继续往前："}</span><b>${String(nx.title)}</b>`;
    (main.querySelector(".detail") || main).appendChild(box);
  }

  /* ==========================================================================
     封面：手稿里的衔尾蛇
     ========================================================================== */
  let seq = 0;
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "ouro")), id = "ou" + (seq++).toString(36), col = TC[x.type] || "#3E7B63";
    const W = 400, H = Math.round(400 * ratio), cx = W / 2, cy = H / 2, R = H * (0.28 + r() * 0.04), ph = r() * TAU;
    let scales = "";
    for (let i = 0; i < 64; i++) { const s = i / 64, a = ph - s * SPAN, w = 14 * (1 - Math.pow(Math.max(0, s - 0.55) / 0.45, 1.4) * 0.9); scales += `<circle cx="${(cx + Math.cos(a) * R).toFixed(1)}" cy="${(cy + Math.sin(a) * R).toFixed(1)}" r="${w.toFixed(1)}" fill="${i % 8 < 4 ? col : "#2F6150"}" stroke="#2A1E14" stroke-width=".8"/>`; }
    const hx = cx + Math.cos(ph) * R, hy = cy + Math.sin(ph) * R, hd = ((ph - Math.PI / 2) * 180) / Math.PI;
    let stars = ""; for (let i = 0; i < 9; i++) stars += `<text x="${(r() * W).toFixed(0)}" y="${(r() * H).toFixed(0)}" font-size="${(10 + r() * 8).toFixed(0)}" fill="#2A1E14" opacity=".35" font-family="serif">${["☉", "☽", "☿", "♀", "♂", "♃", "♄", "△", "▽"][i]}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><radialGradient id="${id}" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#E6DBC0"/><stop offset="1" stop-color="#C9B994"/></radialGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#${id})"/>${stars}
      <circle cx="${cx}" cy="${cy}" r="${(R * 1.45).toFixed(1)}" fill="none" stroke="#2A1E14" stroke-opacity=".25"/>${scales}
      <g transform="translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${hd.toFixed(1)})"><path d="M0 -15 Q24 -18 34 -5 L19 -1 L19 1 L32 6 Q24 17 0 15 Z" fill="${col}" stroke="#2A1E14"/><circle cx="18" cy="-8" r="3.5" fill="#B8862B" stroke="#2A1E14"/></g>
    </svg>`;
  }

  /* ==========================================================================
     fxkit 扩展：首尾相接的卡农（大键琴，D 小调）
     ========================================================================== */
  // 4 小节、每拍两个八分音符的旋律（音级，null 为休止）；第二声部晚两小节进入，奏同一段
  const MEL = [7, 9, 10, 9, 7, null, 4, 6, 7, 6, 4, 2, 4, null, 6, 7, 9, 10, 11, 10, 9, 7, 6, 4, 2, 4, 6, 4, 2, 1, 0, null];
  const BASS = [0, 5, 3, 4];
  const harp = (a, f, o = {}) => a.pluck(f, { vol: o.vol ?? 0.07, dur: o.dur || 1.6, damp: 0.993, bright: 0.6, cutoff: 4000, rev: 0.3, t: o.t, pan: o.pan });
  window.FXKIT_EXT = window.FXKIT_EXT || {};
  window.FXKIT_EXT.ouroboros = {
    label: "衔尾蛇",
    ui: { bg: "rgba(230,219,192,.97)", fg: "#2A1E14", accent: "#A3271B", line: "rgba(42,30,20,.18)", radius: "4px" },
    tilt: ".feature, .card a",
    magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .ht, .view-toggle button",
    reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head, .ou-loop",
    hoverSel: "a, button",
    colors: () => ["#3E7B63", "#B8862B", "#A3271B"],
    css: `
      html[data-kit=ouroboros] .kit-cursor .a{width:28px;height:28px;margin:-14px;border-radius:50%;border:2px solid #3E7B63;border-right-color:transparent;animation:ou-cur 2.4s linear infinite}
      @keyframes ou-cur{to{transform:rotate(360deg)}}
      html[data-kit=ouroboros] .kit-cursor .b{width:6px;height:6px;margin:-3px;border-radius:50%;background:#A3271B}
      html[data-kit=ouroboros] .kit-cursor.lock .a{width:46px;height:46px;margin:-23px;border-color:#B8862B;border-right-color:transparent}
      html[data-kit=ouroboros] .kit-in{animation:kin-ou 1s cubic-bezier(.2,.7,.2,1) both}
      @keyframes kin-ou{from{opacity:0;transform:rotate(-2deg) translateY(20px)}}
      .ou-intro{position:absolute;inset:0}
      .ou-intro p{position:absolute;left:0;right:0;bottom:12%;margin:0;text-align:center;font:700 22px "Noto Serif SC",serif;letter-spacing:.5em;color:#2A1E14}`,
    sound: {
      hover: (a) => harp(a, a.hz(293.7, a.MODES.minor, 7 + Math.floor(Math.random() * 5)), { vol: 0.03, dur: 0.9 }),
      click: (a, x = 0.5) => { const d = Math.floor(x * 7); [0, 2, 4].forEach((k, i) => harp(a, a.hz(293.7, a.MODES.minor, d + k), { vol: 0.07, t: i * 0.05 })); },
      route: (a) => [7, 6, 4, 2, 0].forEach((k, i) => harp(a, a.hz(293.7, a.MODES.minor, k), { vol: 0.05, t: i * 0.07 })),
      open: (a) => { MEL.slice(0, 8).forEach((k, i) => k != null && harp(a, a.hz(293.7, a.MODES.minor, k - 7), { vol: 0.06, t: i * 0.13 })); a.pluck(73.4, { vol: 0.1, dur: 3, damp: 0.997, bright: 0.4, cutoff: 1500 }); },
    },
    ambient(a) {
      return a.music({
        bpm: 84, root: 146.8, mode: a.MODES.minor, beats: 4,
        prog: [[0, 2, 4]],
        each: (i) => {
          const k = i.i % 32, m1 = MEL[k];
          if (m1 != null) harp(a, i.hz(m1, 0), { vol: 0.045, pan: -0.3 });
          if (i.i >= 16) { const m2 = MEL[(i.i - 16) % 32]; if (m2 != null) harp(a, i.hz(m2, -1), { vol: 0.04, pan: 0.3 }); }
          if (k % 8 === 0) { const b = BASS[(k / 8) % 4]; a.pluck(i.hz(b, -2), { vol: 0.08, dur: 2.4, damp: 0.997, bright: 0.35, cutoff: 1200, rev: 0.3 }); a.padChord([i.hz(b, 0), i.hz(b + 2, 0), i.hz(b + 4, 0)], { dur: i.step * 8, vol: 0.008, cutoff: 900 }); }
        },
      });
    },
    trail(api, x, y) { if (Math.random() < 0.4) api.add({ k: "ouscale", x, y, a: api.rand(0, TAU), life: 1, decay: 0.02 }); },
    burst(api, x, y) { for (let i = 0; i < 36; i++) api.add({ k: "ourng", x, y, i, life: 1, decay: 0.012 }); },
    draw(api, p, a) {
      const g = api.g;
      if (p.k === "ouscale") { g.globalAlpha = a * 0.7; g.strokeStyle = "#3E7B63"; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 5, p.a, p.a + Math.PI); g.stroke(); }
      if (p.k === "ourng") {
        // 一圈鳞片，像蛇一样追着自己的尾巴转
        const prog = 1 - a, R = 20 + prog * 50, an = (p.i / 36) * SPAN + prog * 4;
        g.globalAlpha = a; g.fillStyle = p.i === 0 ? "#A3271B" : p.i % 6 < 3 ? "#3E7B63" : "#B8862B";
        g.beginPath(); g.arc(p.x + Math.cos(an) * R, p.y + Math.sin(an) * R, p.i === 0 ? 4 : 2.5 * (1 - p.i / 50), 0, TAU); g.fill();
      }
    },
    async intro(api, { wait, label }) {
      const S = api.stage("#D9CCAE");
      S.el.insertAdjacentHTML("beforeend", `<div class="ou-intro"><p>终即是始</p></div>${label}`);
      const { x, w, h } = S, t0 = performance.now(), dur = 2600, R = Math.min(w, h) * 0.22, text = sourceText();
      api.A.play("open");
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3), t = (performance.now() - t0) / 1000;
        x.fillStyle = "#D9CCAE"; x.fillRect(0, 0, w, h);
        x.save(); x.beginPath(); x.moveTo(w / 2, h * 0.44); x.arc(w / 2, h * 0.44, R * 2, -Math.PI / 2, -Math.PI / 2 + TAU * e + 0.01); x.closePath(); x.clip();
        snake(x, { cx: w / 2, cy: h * 0.44, R, phase: -Math.PI / 2 + TAU * e, t, text });
        x.restore();
        if (k < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(dur + 400);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    },
    saverBg: "#1F1710",
    clockStyle: `font:700 clamp(40px,6vw,80px) "Noto Serif SC",serif;color:#E6DBC0;letter-spacing:.06em`,
    saverInit(api, data) { data.ph = 0; data.text = sourceText(); },
    saverFrame(api, x, w, h, t, data) {
      x.fillStyle = "#1F1710"; x.fillRect(0, 0, w, h); data.ph += 0.004;
      snake(x, { cx: w / 2, cy: h / 2, R: Math.min(w, h) * 0.3, phase: data.ph, t, text: data.text, c1: "#2F5C4A", c2: "#244A3C", ink: "rgba(230,219,192,.75)" });
    },
    godName: "自我吞噬",
    sig(api, SIG) { SIG.god = (on) => { OU.god = on; }; },
  };

  /* ==========================================================================
     对外接口
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "项目", route: "projects", desc: "做过的东西。每一件都喂养着下一件。" },
      article: { name: "文章", title: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "蛇头", all: "整条蛇身", related: "相邻的鳞片", missing: "这一段已经被吞下去了" },
    hint: SITE.question || "",
    footer: "一即是全。读到这里，回到开头。",
    init(ctx) { ITEMS = ctx.items; initRing(); },
    mountHero, unmountHero, cover, enhance,
    onRoute() { ring && ring.upd(); },
    setEnabled(on) { enabled = on; if (hero) hero.loop(); },
  };
})();
