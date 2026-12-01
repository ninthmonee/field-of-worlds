/* ==========================================================================
   彭罗斯阶梯 · 特效
   等轴测的不可能阶梯：36 级台阶一直往上，走完一圈回到原处
   作品放在台阶上，小人永远在爬；背景音是谢泼德音阶（听起来永远在升高）
   ========================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  const SITE = window.SITE || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const TC = { project: "#2346B8", article: "#3C6E5B", video: "#B8862B", blog: "#7A4E8C" };
  let ITEMS = [];
  const PR = { god: false, climbed: 0 };
  window.PENROSE = PR;

  /* ==========================================================================
     几何：+x 12 级，+y 12 级，−x 6 级，−y 6 级，每级升高 1/6
     在等轴测投影下，第 36 级和第 0 级落在屏幕上同一个位置
     ========================================================================== */
  const N = 36, RISE = 1 / 6, CX = 0.8660254;
  const CELLS = (() => {
    const moves = [...Array(12).fill([1, 0]), ...Array(12).fill([0, 1]), ...Array(6).fill([-1, 0]), ...Array(6).fill([0, -1])];
    const out = []; let x = 0, y = 0;
    for (let i = 0; i <= N; i++) { out.push({ i, x, y, z: i * RISE, dir: moves[i % N] }); if (i < N) { x += moves[i][0]; y += moves[i][1]; } }
    return out; // out[36] 是虚拟的"第 0 级"
  })();
  const P = (x, y, z) => [(x - y) * CX, (x + y) * 0.5 - z];
  function blocks(base = -5) {
    return CELLS.slice(0, N).map((c) => {
      const { x, y, z } = c;
      return {
        c, key: x + y,
        top: [P(x, y, z), P(x + 1, y, z), P(x + 1, y + 1, z), P(x, y + 1, z)],
        right: [P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, base), P(x + 1, y, base)],
        left: [P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, base), P(x, y + 1, base)],
      };
    }).sort((a, b) => a.key - b.key || a.c.z - b.c.z);
  }
  const BL = blocks();
  const BOUNDS = (() => { let a = [1e9, 1e9, -1e9, -1e9]; BL.forEach((b) => b.top.forEach(([x, y]) => { a[0] = Math.min(a[0], x); a[1] = Math.min(a[1], y); a[2] = Math.max(a[2], x); a[3] = Math.max(a[3], y); })); return a; })();
  // 小人的位置：在两级之间插值；从第 35 级走向"第 36 级"，正好落回第 0 级
  function walkerAt(t) {
    const k = Math.floor(t) % N, f = t - Math.floor(t), a = CELLS[k], b = CELLS[k + 1];
    const x = a.x + (b.x - a.x) * f + 0.5, y = a.y + (b.y - a.y) * f + 0.5, z = a.z + (b.z - a.z) * f;
    return { x, y, z, key: Math.min(a.x + a.y, b.x + b.y) + 0.6, dir: a.dir, f };
  }
  const itemCell = (i) => (i * 3 + 1) % N;

  const FACE = {
    day: { top: "#EEF0EC", right: "#8E9DA3", left: "#B7C2C5", edge: "rgba(28,42,48,.55)", ink: "#1C2A30" },
    night: { top: "#3A4A52", right: "#121B20", left: "#1E2A31", edge: "rgba(200,220,228,.25)", ink: "#E8EEF0" },
  };
  function poly(g, pts, ox, oy, S) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(ox + x * S, oy + y * S) : g.moveTo(ox + x * S, oy + y * S))); g.closePath(); }
  function drawWalker(g, sx, sy, S, dir, phase, ink, hood) {
    const flip = dir[0] - dir[1] < 0 ? -1 : 1, h = S * 0.95, sw = Math.sin(phase * TAU);
    g.save(); g.translate(sx, sy); g.scale(flip, 1);
    g.strokeStyle = ink; g.lineWidth = Math.max(1.5, S * 0.08); g.lineCap = "round";
    g.beginPath(); g.moveTo(0, -h * 0.45); g.lineTo(-h * 0.18 * sw, 0); g.moveTo(0, -h * 0.45); g.lineTo(h * 0.18 * sw, -h * 0.02 - Math.max(0, sw) * h * 0.12); g.stroke();
    g.fillStyle = hood; g.beginPath(); g.moveTo(-h * 0.17, -h * 0.4); g.lineTo(h * 0.17, -h * 0.4); g.lineTo(h * 0.1, -h * 0.86); g.lineTo(-h * 0.1, -h * 0.86); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, -h * 0.97, h * 0.13, 0, TAU); g.fill();
    g.restore();
  }
  function render(g, ox, oy, S, o) {
    const F = o.night ? FACE.night : FACE.day, wk = o.walker, items = o.items || [];
    let walkerDrawn = !wk;
    g.lineJoin = "round"; g.lineWidth = Math.max(0.6, S * 0.03);
    for (const b of BL) {
      if (!walkerDrawn && wk.key < b.key) { drawWalker(g, ox + P(wk.x, wk.y, wk.z)[0] * S, oy + P(wk.x, wk.y, wk.z)[1] * S, S, wk.dir, wk.f, F.ink, o.hood || "#2346B8"); walkerDrawn = true; }
      const it = items[b.c.i];
      poly(g, b.left, ox, oy, S); g.fillStyle = F.left; g.fill(); g.strokeStyle = F.edge; g.stroke();
      poly(g, b.right, ox, oy, S); g.fillStyle = F.right; g.fill(); g.stroke();
      poly(g, b.top, ox, oy, S); g.fillStyle = o.hover === b.c.i ? "#FFFFFF" : F.top; g.fill(); g.stroke();
      if (it) {
        // 有作品的台阶：顶面一道彩色的边，竖一面小旗
        const [x, y, z] = [b.c.x, b.c.y, b.c.z];
        g.fillStyle = TC[it.type] || "#2346B8";
        poly(g, [P(x, y + 0.78, z), P(x + 1, y + 0.78, z), P(x + 1, y + 1, z), P(x, y + 1, z)], ox, oy, S); g.fill();
        const base = P(x + 0.5, y + 0.3, z), fx = ox + base[0] * S, fy = oy + base[1] * S;
        g.strokeStyle = F.ink; g.lineWidth = Math.max(1, S * 0.05); g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy - S * 1.3); g.stroke();
        g.beginPath(); g.moveTo(fx, fy - S * 1.3); g.lineTo(fx + S * 0.6, fy - S * 1.1); g.lineTo(fx, fy - S * 0.9); g.closePath(); g.fill();
        g.lineWidth = Math.max(0.6, S * 0.03);
      }
    }
    if (!walkerDrawn) drawWalker(g, ox + P(wk.x, wk.y, wk.z)[0] * S, oy + P(wk.x, wk.y, wk.z)[1] * S, S, wk.dir, wk.f, F.ink, o.hood || "#2346B8");
  }
  function inPoly(px, py, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c; } return c; }

  /* ==========================================================================
     首屏
     ========================================================================== */
  let hero = null;
  function mountHero(el) {
    const box = el.querySelector(".hero-fx");
    const c = document.createElement("canvas"); box.appendChild(c);
    const g = c.getContext("2d");
    const ht = el.querySelector(".hero-title"); if (ht && ht.textContent.includes("，")) ht.innerHTML = ht.textContent.split("，").map((x, i, a) => x + (i < a.length - 1 ? "，" : "")).join("<br>");
    const read = document.createElement("div"); read.className = "pr-read";
    read.innerHTML = `<div><span>已经爬了</span><b data-k="n">0 级</b></div><div><span>海拔</span><b data-k="h">+0.0 m</b></div><div><span>位置</span><b>原地</b></div>`;
    el.appendChild(read);
    const tip = document.createElement("a"); tip.className = "pr-tip"; tip.hidden = true; el.appendChild(tip);
    const items = {}; ITEMS.forEach((it, i) => { if (i < 12) items[itemCell(i)] = it; });
    const st = { el, c, g, t: 0.2, last: performance.now(), running: false, visible: true, raf: 0, hover: -1, lastScroll: scrollY };
    hero = st;
    function size() {
      const d = Math.min(devicePixelRatio || 1, 2), r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.narrow = st.w < 760;
      c.width = st.w * d; c.height = st.h * d; g.setTransform(d, 0, 0, d, 0, 0);
      const bw = BOUNDS[2] - BOUNDS[0], bh = BOUNDS[3] - BOUNDS[1] + 3;
      const aw = st.narrow ? st.w * 0.9 : st.w * 0.5, ah = st.narrow ? st.h * 0.42 : st.h * 0.62;
      st.S = Math.min(aw / bw, ah / bh);
      const cx = st.narrow ? st.w * 0.5 : st.w * 0.7, cy = st.narrow ? st.h * 0.26 : st.h * 0.44;
      st.ox = cx - ((BOUNDS[0] + BOUNDS[2]) / 2) * st.S; st.oy = cy - ((BOUNDS[1] + BOUNDS[3]) / 2) * st.S;
      if (!st.running) draw(performance.now());
    }
    function draw(now) {
      const dt = Math.min(0.05, (now - st.last) / 1000); st.last = now;
      const ds = scrollY - st.lastScroll; st.lastScroll = scrollY;
      if (enabled && !reduce) st.t += dt * (PR.god ? 6 : 0.9) + Math.max(0, ds) * 0.01;
      PR.climbed = st.t;
      g.clearRect(0, 0, st.w, st.h);
      // 底下的雾
      const fog = g.createLinearGradient(0, st.h * 0.55, 0, st.h); fog.addColorStop(0, "rgba(201,209,211,0)"); fog.addColorStop(1, "rgba(201,209,211,1)");
      render(g, st.ox, st.oy, st.S, { walker: walkerAt(st.t % N), items, hover: st.hover, hood: "#2346B8" });
      g.fillStyle = fog; g.fillRect(0, st.h * 0.55, st.w, st.h * 0.45);
      read.querySelector('[data-k="n"]').textContent = `${Math.floor(st.t)} 级`;
      read.querySelector('[data-k="h"]').textContent = `+${(st.t * 0.17).toFixed(1)} m`;
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; st.last = performance.now(); const f = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(f); }; st.raf = requestAnimationFrame(f); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); }
    }
    st.loop = loop;
    // 悬停台阶：显示上面的作品
    function pick(e) {
      const r = box.getBoundingClientRect(), x = (e.clientX - r.left - st.ox) / st.S, y = (e.clientY - r.top - st.oy) / st.S;
      for (let i = BL.length - 1; i >= 0; i--) if (inPoly(x, y, BL[i].top)) return BL[i];
      return null;
    }
    st.onMove = (e) => {
      const b = pick(e), it = b && items[b.c.i];
      st.hover = it ? b.c.i : -1; c.style.cursor = it ? "pointer" : "";
      if (it) {
        const r = box.getBoundingClientRect();
        tip.hidden = false; tip.href = `#/p/${it.slug}`; tip.style.left = `${e.clientX - r.left + 14}px`; tip.style.top = `${e.clientY - r.top - 12}px`;
        tip.innerHTML = `<small>第 ${b.c.i + 1} 级</small>${String(it.title)}`; tip.style.setProperty("--c", TC[it.type]);
      } else tip.hidden = true;
      if (!st.running) draw(performance.now());
    };
    c.addEventListener("pointermove", st.onMove);
    c.addEventListener("pointerleave", () => { st.hover = -1; tip.hidden = true; });
    c.addEventListener("click", (e) => { const b = pick(e), it = b && items[b.c.i]; if (it) location.hash = `#/p/${it.slug}`; });
    st.onResize = size; addEventListener("resize", size);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); }); st.io.observe(el);
    size(); loop();
  }
  function unmountHero() { if (!hero) return; hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect(); removeEventListener("resize", hero.onResize); hero = null; }

  /* ==========================================================================
     全站：右侧的阶梯进度条（滚到底，又回到最下面一级）
     ========================================================================== */
  let climb = null;
  function initClimb() {
    climb = document.createElement("div"); climb.className = "pr-climb"; climb.setAttribute("aria-hidden", "true");
    let s = ""; for (let i = 0; i < 9; i++) s += `<i style="--i:${i}"></i>`;
    climb.innerHTML = `${s}<b></b><span></span>`;
    document.body.appendChild(climb);
    const upd = () => {
      const max = document.documentElement.scrollHeight - innerHeight, k = max > 0 ? scrollY / max : 0, step = Math.min(8, Math.floor(k * 9));
      climb.style.setProperty("--k", k); climb.style.setProperty("--s", step);
      climb.querySelector("span").textContent = `第 ${step + 1} 级`;
    };
    addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); climb.upd = upd; upd();
  }

  /* ==========================================================================
     封面：一小段等轴测阶梯
     ========================================================================== */
  let seq = 0;
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "penrose")), col = TC[x.type] || "#2346B8", id = "pr" + (seq++).toString(36);
    const W = 400, H = Math.round(400 * ratio), hi = Math.floor(r() * N);
    const bw = BOUNDS[2] - BOUNDS[0], bh = BOUNDS[3] - BOUNDS[1] + 2, S = Math.min((W * 0.8) / bw, (H * 0.9) / bh);
    const ox = W / 2 - ((BOUNDS[0] + BOUNDS[2]) / 2) * S, oy = H / 2 - ((BOUNDS[1] + BOUNDS[3]) / 2) * S + S;
    const pth = (pts, fill) => `<path d="M${pts.map(([a, b]) => (ox + a * S).toFixed(1) + " " + (oy + b * S).toFixed(1)).join("L")}Z" fill="${fill}" stroke="rgba(28,42,48,.5)" stroke-width=".6" stroke-linejoin="round"/>`;
    let s = "";
    for (const b of BL) s += pth(b.left, "#B7C2C5") + pth(b.right, "#8E9DA3") + pth(b.top, b.c.i === hi ? col : "#EEF0EC");
    const w = P(CELLS[hi].x + 0.5, CELLS[hi].y + 0.5, CELLS[hi].z);
    s += `<circle cx="${(ox + w[0] * S).toFixed(1)}" cy="${(oy + w[1] * S - S * 0.9).toFixed(1)}" r="${(S * 0.22).toFixed(1)}" fill="#1C2A30"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DCE2E3"/><stop offset="1" stop-color="#BCC5C8"/></linearGradient><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C3CBCE" stop-opacity="0"/><stop offset="1" stop-color="#C3CBCE"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/>${s}<rect y="${H * 0.6}" width="${W}" height="${H * 0.4}" fill="url(#${id}f)"/></svg>`;
  }

  /* ==========================================================================
     fxkit 扩展：谢泼德音阶
     ========================================================================== */
  const SCALE = [0, 2, 4, 5, 7, 9, 11];
  let stepN = 0;
  function shepard(a, semis, d = 0.5, v = 0.03, delay = 0) {
    // 同一个音级在 5 个八度上同时响，按高斯包络加权：听起来永远在升高
    for (let o = 0; o < 5; o++) {
      const f = 55 * Math.pow(2, o + semis / 12), lf = Math.log2(f / 55) / 5;
      const amp = Math.exp(-Math.pow((lf - 0.5) / 0.22, 2) / 2);
      if (amp > 0.03) a.note(f, { dur: d * 0.35, attack: 0.015, release: d, sustain: 0.6, vol: v * amp, rev: 0.5, t: delay });
    }
  }
  window.FXKIT_EXT = window.FXKIT_EXT || {};
  window.FXKIT_EXT.penrose = {
    label: "彭罗斯阶梯",
    ui: { bg: "rgba(238,240,236,.97)", fg: "#1C2A30", accent: "#2346B8", line: "rgba(28,42,48,.16)", radius: "3px" },
    tilt: ".feature, .card a",
    magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .ht, .view-toggle button",
    reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head",
    hoverSel: "a, button",
    colors: () => ["#2346B8", "#1C2A30", "#B8862B"],
    css: `
      html[data-kit=penrose] .kit-cursor .a{width:22px;height:22px;margin:-11px;border:1.5px solid #1C2A30;transform:rotate(30deg) skewX(-30deg) scaleY(.86)}
      html[data-kit=penrose] .kit-cursor .b{width:6px;height:6px;margin:-3px;background:#2346B8}
      html[data-kit=penrose] .kit-cursor.lock .a{width:40px;height:40px;margin:-20px;border-color:#2346B8;background:rgba(35,70,184,.08)}
      html[data-kit=penrose] .kit-in{animation:kin-penrose .9s cubic-bezier(.2,.7,.2,1) both}
      @keyframes kin-penrose{from{opacity:0;transform:translate(-24px,18px)}}
      .pr-intro{position:absolute;inset:0}
      .pr-intro p{position:absolute;left:0;right:0;bottom:16%;margin:0;text-align:center;font:600 18px "Noto Serif SC",serif;letter-spacing:.4em;color:#1C2A30}`,
    sound: {
      // 谢泼德音阶：每一声都比上一声高，转一圈却回到原点
      hover: (a) => { shepard(a, SCALE[stepN % 7], 0.5, 0.016); stepN++; },
      click: (a) => { a.marimba(196, { vol: 0.04, len: 0.3 }); shepard(a, SCALE[stepN % 7], 0.9, 0.035); stepN++; },
      route: (a) => [0, 1, 2, 3].forEach((i) => shepard(a, SCALE[(stepN + i) % 7], 0.6, 0.026, i * 0.13)),
      open: (a) => { for (let i = 0; i < 8; i++) shepard(a, SCALE[(stepN + i) % 7], 0.7, 0.024, i * 0.15); stepN += 8; },
    },
    ambient(a) {
      let k = 0;
      return a.music({
        bpm: 84, root: 130.8, mode: a.MODES.major, beats: 4,
        prog: [[0, 2, 4]],
        each: (i) => {
          // 每两拍走一级，永远在上行
          if (i.s % (PR.god ? 1 : 2) === 0) { shepard(a, SCALE[k % 7], 1.1, 0.03); k++; }
          if (i.s === 0) { for (let o = 0; o < 3; o++) a.note(65.4 * Math.pow(2, o) * Math.pow(2, SCALE[k % 7] / 12), { type: "triangle", dur: i.chordDur * 0.9, attack: 1.2, release: 1.6, vol: [0.008, 0.014, 0.008][o], cutoff: 900, rev: 0.6 }); }
        },
      });
    },
    trail(api, x, y) { if (Math.random() < 0.3) api.add({ k: "pcube", x, y, vy: -api.rand(0.3, 0.8), s: api.rand(4, 8), life: 1, decay: 0.016 }); },
    burst(api, x, y) { for (let i = 0; i < 24; i++) api.add({ k: "pstair", x, y, i, life: 1, decay: 0.014 }); },
    draw(api, p, a) {
      const g = api.g;
      if (p.k === "pcube") {
        p.y += p.vy; const s = p.s, cx = p.x, cy = p.y;
        g.globalAlpha = a;
        g.fillStyle = "#EEF0EC"; g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s * CX, cy - s / 2); g.lineTo(cx, cy); g.lineTo(cx - s * CX, cy - s / 2); g.fill();
        g.fillStyle = "#B7C2C5"; g.beginPath(); g.moveTo(cx - s * CX, cy - s / 2); g.lineTo(cx, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s * CX, cy + s / 2); g.fill();
        g.fillStyle = "#8E9DA3"; g.beginPath(); g.moveTo(cx + s * CX, cy - s / 2); g.lineTo(cx, cy); g.lineTo(cx, cy + s); g.lineTo(cx + s * CX, cy + s / 2); g.fill();
      }
      if (p.k === "pstair") {
        // 一圈小方块沿着等轴测的方环一级级升高
        const prog = 1 - a, k = p.i / 24, side = Math.floor(k * 4), f = (k * 4) % 1, R = 20 + prog * 60;
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]], c0 = corners[side], c1 = corners[side + 1];
        const gx = (c0[0] + (c1[0] - c0[0]) * f) * R, gy = (c0[1] + (c1[1] - c0[1]) * f) * R;
        const X = p.x + (gx - gy) * CX * 0.7, Y = p.y + (gx + gy) * 0.35 - k * 30 - prog * 20;
        g.globalAlpha = a; g.fillStyle = p.i % 6 ? "#1C2A30" : "#2346B8"; g.fillRect(X - 2.5, Y - 2.5, 5, 5);
      }
    },
    async intro(api, { wait, label }) {
      const S = api.stage("#C9D1D3");
      S.el.insertAdjacentHTML("beforeend", `<div class="pr-intro"><p>一直往上走</p></div>${label}`);
      const { x, w, h } = S, t0 = performance.now(), dur = 2600;
      const bw = BOUNDS[2] - BOUNDS[0], bh = BOUNDS[3] - BOUNDS[1] + 3, sc = Math.min((w * 0.6) / bw, (h * 0.55) / bh);
      const ox = w / 2 - ((BOUNDS[0] + BOUNDS[2]) / 2) * sc, oy = h * 0.42 - ((BOUNDS[1] + BOUNDS[3]) / 2) * sc;
      api.A.play("open");
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / dur);
        x.fillStyle = "#C9D1D3"; x.fillRect(0, 0, w, h);
        const n = Math.ceil(k * 1.4 * N);
        x.save();
        // 逐级"砌"出来
        const F = FACE.day; x.lineWidth = 0.8; x.strokeStyle = F.edge;
        for (const b of BL) { if (b.c.i >= n) continue; const lift = Math.max(0, 1 - (n - b.c.i) / 3) * 40; x.translate(0, -lift); poly(x, b.left, ox, oy, sc); x.fillStyle = F.left; x.fill(); x.stroke(); poly(x, b.right, ox, oy, sc); x.fillStyle = F.right; x.fill(); x.stroke(); poly(x, b.top, ox, oy, sc); x.fillStyle = F.top; x.fill(); x.stroke(); x.translate(0, lift); }
        x.restore();
        if (k > 0.75) { const wk = walkerAt((k - 0.75) * 12); const p = P(wk.x, wk.y, wk.z); drawWalker(x, ox + p[0] * sc, oy + p[1] * sc, sc, wk.dir, wk.f, "#1C2A30", "#2346B8"); }
        if (k < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(dur + 300);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    },
    saverBg: "#0F171B",
    clockStyle: `font:300 clamp(56px,10vw,130px) "Noto Serif SC",serif;color:#E8EEF0;letter-spacing:.06em`,
    clockBottom: true,
    saverInit(api, data) { data.t = 0; },
    saverFrame(api, x, w, h, t, data) {
      x.fillStyle = "#0F171B"; x.fillRect(0, 0, w, h);
      data.t += 0.03;
      const bw = BOUNDS[2] - BOUNDS[0], bh = BOUNDS[3] - BOUNDS[1] + 3, sc = Math.min((w * 0.5) / bw, (h * 0.45) / bh);
      const ox = w / 2 - ((BOUNDS[0] + BOUNDS[2]) / 2) * sc, oy = h * 0.32 - ((BOUNDS[1] + BOUNDS[3]) / 2) * sc;
      render(x, ox, oy, sc, { night: true, walker: walkerAt(data.t % N), hood: "#E8B04B" });
      const fog = x.createLinearGradient(0, h * 0.45, 0, h * 0.7); fog.addColorStop(0, "rgba(15,23,27,0)"); fog.addColorStop(1, "rgba(15,23,27,1)"); x.fillStyle = fog; x.fillRect(0, h * 0.45, w, h * 0.55);
    },
    godName: "永远向上",
    sig(api, SIG) { SIG.god = (on) => { PR.god = on; }; },
  };

  /* ==========================================================================
     对外接口
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "项目", route: "projects", desc: "做过的东西。每一件都是往上的一级。" },
      article: { name: "文章", title: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "最高的一级", all: "全部台阶", related: "相邻的台阶", missing: "这一级台阶是空的" },
    hint: SITE.question || "",
    footer: "每一级都在往上，整座楼梯却没有顶。",
    init(ctx) { ITEMS = ctx.items; initClimb(); },
    mountHero, unmountHero, cover,
    onRoute() { climb && climb.upd(); },
    setEnabled(on) { enabled = on; if (hero) hero.loop(); },
  };
})();
