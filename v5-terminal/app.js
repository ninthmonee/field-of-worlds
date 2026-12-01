/* ==========================================================================
   终端版 · 程序
   开机序列 / 数字雨 / 3D 神经网络球 / 可交互终端 / 雷达图 / 阅读窗口 / 音效 / 准星光标
   不需要改动这个文件。内容请编辑 content.js。
   ========================================================================== */
(function () {
  "use strict";

  const SITE = window.SITE || {};
  const ITEMS = (window.CONTENT || [])
    .filter((x) => x && x.slug && x.type)
    .map((x) => ({ tags: [], body: "", summary: "", ...x }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const BY_SLUG = new Map(ITEMS.map((x) => [x.slug, x]));
  const NAME = SITE.name || "NAME";
  const USER = (SITE.handle || "user").toLowerCase();
  const HOST = (SITE.host || "localhost").toLowerCase();
  const TYPE = {
    project: { name: "项目", dir: "projects", lv: "PROJECT" },
    article: { name: "文章", dir: "articles", lv: "ARTICLE" },
    video: { name: "视频", dir: "videos", lv: "VIDEO" },
    blog: { name: "博客", dir: "blog", lv: "BLOG" },
  };
  const DIR_TO_TYPE = Object.fromEntries(Object.entries(TYPE).map(([k, v]) => [v.dir, k]));
  const SECTIONS = ["top", "about", "skills", "projects", "content", "terminal", "contact"];
  const SEC_NAME = { top: "首页", about: "关于", skills: "能力", projects: "项目", content: "内容", terminal: "终端", contact: "联系" };

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;

  /* ---------- 小工具 ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } },
  };
  const sess = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* 忽略 */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* 忽略 */ } },
  };
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const two = (n) => String(n).padStart(2, "0");
  const pd = (d) => { const [y, m, day] = String(d).split("-").map(Number); return { y, m, d: day }; };
  const fmtDate = (d) => { const p = pd(d); return `${p.y}-${two(p.m)}-${two(p.d)}`; };
  const fakeTime = (slug) => { const h = hash(slug); return `${two(h % 24)}:${two((h >>> 5) % 60)}:${two((h >>> 11) % 60)}`; };
  function readMinutes(text) {
    const cjk = (String(text).match(/[一-鿿]/g) || []).length;
    const words = (String(text).replace(/[一-鿿]/g, " ").match(/[A-Za-z0-9]+/g) || []).length;
    return Math.max(1, Math.round(cjk / 400 + words / 220));
  }
  const toSec = (t) => String(t).split(":").reduce((a, b) => a * 60 + Number(b), 0);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rgb = () => getComputedStyle(root).getPropertyValue("--p-rgb").trim() || "51,255,153";
  const srgb = () => getComputedStyle(root).getPropertyValue("--s-rgb").trim() || "255,61,139";
  let toastT;
  function toast(msg) { const t = $(".toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1800); }
  const fxOn = () => root.dataset.fx === "on" && !reduce;
  const splitTitle = (t) => { const i = String(t).search(/[：:]/); return i > 0 ? [t.slice(0, i), t.slice(i + 1)] : [t, ""]; };

  /* ---------- Markdown（够用的子集） ---------- */
  function inline(s) {
    let out = esc(s); const codes = [];
    out = out.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
    out = out
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy" />')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
        const m = u.match(/^#\/p\/(.+)$/);
        if (m) return `<a href="#/p/${m[1]}" data-open="${m[1]}">${t}</a>`;
        return `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ""}>${t}</a>`;
      })
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
    return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
  }
  function markdown(src) {
    const lines = String(src || "").replace(/\r/g, "").replace(/^\n+|\s+$/g, "").split("\n");
    const html = []; let i = 0, para = [];
    const flush = () => { if (para.length) { html.push(`<p>${inline(para.join(""))}</p>`); para = []; } };
    while (i < lines.length) {
      const line = lines[i]; let m;
      if ((m = line.match(/^```\s*(\S*)/))) { flush(); const lang = m[1], buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; html.push(`<pre>${lang ? `<span class="lang">${esc(lang)}</span>` : ""}<code>${esc(buf.join("\n"))}</code></pre>`); continue; }
      if ((m = line.match(/^(#{1,4})\s+(.*)/))) { flush(); const lvl = Math.min(Math.max(m[1].length, 2), 4); html.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`); i++; continue; }
      if (/^(-{3,}|\*{3,})\s*$/.test(line)) { flush(); html.push("<hr />"); i++; continue; }
      if (/^>\s?/.test(line)) { flush(); const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, "")); html.push(`<blockquote>${buf.join("\n").split(/\n\s*\n/).map((p) => `<p>${inline(p.replace(/\n/g, ""))}</p>`).join("")}</blockquote>`); continue; }
      if (/^\s*([-*]|\d+\.)\s+/.test(line)) { flush(); const ordered = /^\s*\d+\./.test(line), buf = []; while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, "")); const tag = ordered ? "ol" : "ul"; html.push(`<${tag}>${buf.map((b) => `<li>${inline(b)}</li>`).join("")}</${tag}>`); continue; }
      if (/^\|.*\|\s*$/.test(line) && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] || "")) { flush(); const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()); const head = cells(line); i += 2; const rows = []; while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++])); html.push(`<table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`); continue; }
      if (!line.trim()) { flush(); i++; continue; }
      para.push(line.trim()); i++;
    }
    flush(); return html.join("\n");
  }
  const plain = (md) => String(md || "").replace(/```[\s\S]*?```/g, " ").replace(/[#>*`|\[\]()!-]/g, " ").replace(/\s+/g, " ").trim();

  /* ==========================================================================
     音效（WebAudio 合成，默认关闭）
     ========================================================================== */
  const sfx = {
    on: store.get("term-sfx", "off") === "on", ctx: null, last: 0,
    ensure() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.on = false; } } if (this.ctx?.state === "suspended") this.ctx.resume(); },
    tone(f, d = 0.05, type = "square", v = 0.03, f2) {
      if (!this.on) return; this.ensure(); if (!this.ctx) return;
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      if (!this.out) { this.out = c.createGain(); this.out.gain.value = 0.7; const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination); }
      lp.type = "lowpass"; lp.frequency.value = Math.min(3200, f * 2.5);
      o.type = type === "square" || type === "sawtooth" ? "triangle" : type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.7, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.04);
      o.connect(lp).connect(g).connect(this.out); o.start(t); o.stop(t + d + 0.08);
    },
    // 机械键盘般的轻响，提示音用纯净的两声
    tick() { const n = performance.now(); if (n - this.last < 60) return; this.last = n; this.tone(1600, 0.02, "sine", 0.012); },
    click() { this.tone(1046.5, 0.05, "sine", 0.03); setTimeout(() => this.tone(1568, 0.07, "sine", 0.022), 50); },
    key() { this.tone(520 + Math.random() * 80, 0.015, "triangle", 0.016); },
    good() { this.tone(784, 0.1, "sine", 0.03); setTimeout(() => this.tone(1174.7, 0.16, "sine", 0.03), 90); },
    bad() { this.tone(330, 0.16, "triangle", 0.03, 247); },
  };
  document.addEventListener("pointerover", (e) => { const el = e.target.closest("[data-sfx], a, button"); if (el && !el.contains(e.relatedTarget)) sfx.tick(); });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-sfx], a, button")) sfx.click(); });

  /* ==========================================================================
     数字雨
     ========================================================================== */
  const rain = {
    c: $(".rain"), g: null, cols: [], w: 0, h: 0, last: 0, raf: 0, running: false, boost: 0, mx: -999, my: -999,
    chars: "",
    init() {
      this.g = this.c.getContext("2d");
      const cjk = [...new Set(ITEMS.map((x) => x.title).join("").replace(/[^一-鿿]/g, ""))].join("");
      this.chars = "0123456789ABCDEF<>/{}[]=+*" + cjk;
      this.resize(); addEventListener("resize", () => this.resize());
      addEventListener("pointermove", (e) => { this.mx = e.clientX; this.my = e.clientY; }, { passive: true });
      document.addEventListener("visibilitychange", () => this.loop());
      this.loop();
    },
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      this.w = innerWidth; this.h = innerHeight;
      this.c.width = this.w * dpr; this.c.height = this.h * dpr; this.c.style.width = this.w + "px"; this.c.style.height = this.h + "px";
      this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.g.fillStyle = "#020604"; this.g.fillRect(0, 0, this.w, this.h);
      this.cols = [];
      for (const [size, depth] of [[12, 0], [18, 1]]) {
        const n = Math.ceil(this.w / (size * (depth ? 2.2 : 1.4)));
        for (let i = 0; i < n; i++) this.cols.push({ x: (i + Math.random() * 0.5) * this.w / n, y: Math.random() * -this.h, size, depth, sp: (depth ? 0.55 : 0.35) + Math.random() * 0.6, on: Math.random() < (depth ? 0.35 : 0.5) });
      }
      if (!this.running) this.still();
    },
    still() { this.g.fillStyle = "#020604"; this.g.fillRect(0, 0, this.w, this.h); },
    intensify(ms) { this.boost = performance.now() + ms; this.cols.forEach((c) => (c.on = true)); },
    loop() {
      const want = fxOn() && !document.hidden;
      if (want && !this.running) { this.running = true; const step = (t) => { if (!this.running) return; this.frame(t); this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); }
      else if (!want && this.running) { this.running = false; cancelAnimationFrame(this.raf); this.still(); }
    },
    frame(now) {
      const boosted = now < this.boost;
      if (now - this.last < (boosted ? 25 : 45)) return;
      this.last = now;
      const g = this.g, P = rgb(), S = srgb();
      g.fillStyle = boosted ? "rgba(2,6,4,.08)" : "rgba(2,6,4,.14)"; g.fillRect(0, 0, this.w, this.h);
      const heroFade = Math.min(1, scrollY / innerHeight);
      const base = boosted ? 0.9 : 0.2 - heroFade * 0.09;
      for (const col of this.cols) {
        if (!col.on) { if (Math.random() < 0.003) col.on = true; continue; }
        col.y += col.size * col.sp * (boosted ? 2 : 1);
        const ch = this.chars[Math.floor(Math.random() * this.chars.length)];
        const near = Math.max(0, 1 - Math.hypot(col.x - this.mx, col.y - this.my) / 160);
        g.font = `${col.depth ? 700 : 500} ${col.size}px "JetBrains Mono", "Noto Sans SC", monospace`;
        const a = (col.depth ? base * 0.8 : base * 0.6) + near * 0.55;
        g.fillStyle = near > 0.05 ? `rgba(${S},${Math.min(1, a)})` : `rgba(${P},${Math.min(1, a)})`;
        g.fillText(ch, col.x, col.y);
        if (Math.random() < 0.02) { g.fillStyle = `rgba(235,255,245,${Math.min(1, a + 0.3)})`; g.fillText(ch, col.x, col.y); }
        if (col.y > this.h + 30) { col.y = -Math.random() * 300; col.sp = (col.depth ? 0.55 : 0.35) + Math.random() * 0.6; col.on = boosted || Math.random() < 0.65; }
      }
    },
  };

  /* ==========================================================================
     3D 神经网络球
     ========================================================================== */
  const globe = {
    c: $(".globe"), g: null, pts: [], edges: [], packets: [], rings: [],
    rx: -0.35, ry: 0, vy: 0.0022, vx: 0, drag: null, mx: -999, my: -999, visible: true, running: false, raf: 0, t0: performance.now(),
    init() {
      this.g = this.c.getContext("2d");
      this.build(); this.resize();
      addEventListener("resize", () => { this.build(); this.resize(); });
      const hero = $(".hero");
      hero.addEventListener("pointermove", (e) => { const r = this.c.getBoundingClientRect(); this.mx = e.clientX - r.left; this.my = e.clientY - r.top; if (this.drag) { const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y; this.ry = this.drag.ry + dx * 0.006; this.rx = Math.max(-1.2, Math.min(1.2, this.drag.rx + dy * 0.004)); this.vy = (e.clientX - this.drag.lx) * 0.0012; this.drag.lx = e.clientX; if (!this.running) this.draw(); } });
      hero.addEventListener("pointerleave", () => { this.mx = this.my = -999; });
      this.c.addEventListener("pointerdown", (e) => { this.drag = { x: e.clientX, y: e.clientY, lx: e.clientX, rx: this.rx, ry: this.ry }; this.c.classList.add("dragging"); this.c.setPointerCapture?.(e.pointerId); });
      const up = () => { if (!this.drag) return; this.drag = null; this.c.classList.remove("dragging"); };
      this.c.addEventListener("pointerup", up); this.c.addEventListener("pointercancel", up);
      new IntersectionObserver(([en]) => { this.visible = en.isIntersecting; this.loop(); }).observe(hero);
      document.addEventListener("visibilitychange", () => this.loop());
      this.loop();
    },
    build() {
      const N = innerWidth < 760 ? 320 : 620;
      if (this.pts.length === N) return;
      this.pts = [];
      const ga = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < N; i++) {
        const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * i;
        this.pts.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r, nb: [] });
      }
      const seen = new Set(); this.edges = [];
      this.pts.forEach((p, i) => {
        const d = this.pts.map((q, j) => [j, (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(1, 4);
        d.forEach(([j]) => { p.nb.push(j); const k = i < j ? `${i}-${j}` : `${j}-${i}`; if (!seen.has(k)) { seen.add(k); this.edges.push([i, j]); } });
      });
      this.packets = Array.from({ length: N > 400 ? 46 : 24 }, () => { const a = Math.floor(Math.random() * N); return { a, b: this.pts[a].nb[0], t: Math.random(), sp: 0.012 + Math.random() * 0.02, trail: [] }; });
      this.rings = [{ tilt: 0.42, rot: 0.3, r: 1.32, sp: 0.35, dots: 3 }, { tilt: -0.9, rot: 1.2, r: 1.55, sp: -0.22, dots: 2 }];
    },
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2), r = this.c.getBoundingClientRect();
      this.w = r.width; this.h = r.height;
      this.c.width = this.w * dpr; this.c.height = this.h * dpr; this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.R = Math.min(this.w * 0.36, this.h * 0.34);
      this.cx = this.w / 2; this.cy = this.h * 0.47;
      if (!this.running) this.draw();
    },
    loop() {
      const want = fxOn() && this.visible && !document.hidden;
      if (want && !this.running) { this.running = true; const step = () => { if (!this.running) return; this.tick(); this.draw(); this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); }
      else if (!want && this.running) { this.running = false; cancelAnimationFrame(this.raf); this.draw(); }
    },
    tick() {
      const k = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.9)));
      if (!this.drag) { this.ry += this.vy * (1 + k * 6); this.vy += ((this.spin || 0.0022) - this.vy) * 0.02; }
      this.packets.forEach((p) => {
        p.t += p.sp;
        if (p.t >= 1) { const nb = this.pts[p.b].nb; p.a = p.b; p.b = nb[Math.floor(Math.random() * nb.length)]; p.t = 0; }
      });
    },
    project(p) {
      const cy = Math.cos(this.ry), sy = Math.sin(this.ry), cx = Math.cos(this.rx), sx = Math.sin(this.rx);
      let x = p.x * cy - p.z * sy, z = p.x * sy + p.z * cy, y = p.y;
      const y2 = y * cx - z * sx; z = y * sx + z * cx; y = y2;
      const s = 2.8 / (2.8 + z);
      const R = this.Rk || this.R;
      return { X: this.cx + x * R * s, Y: this.cy + y * R * s, z, f: (1 - z) / 2, s };
    },
    draw() {
      const g = this.g, P = rgb(), S = srgb();
      g.clearRect(0, 0, this.w, this.h);
      const wk = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.9)));
      this.Rk = this.R * (1 + wk * wk * 3.4);
      g.globalAlpha = 1 - wk * 0.85;
      const t = (performance.now() - this.t0) / 1000;
      const pr = this.pts.map((p) => this.project(p));
      // 外圈光晕
      const halo = g.createRadialGradient(this.cx, this.cy, this.R * 0.2, this.cx, this.cy, this.R * 1.25);
      halo.addColorStop(0, `rgba(${P},.07)`); halo.addColorStop(1, `rgba(${P},0)`);
      g.fillStyle = halo; g.beginPath(); g.arc(this.cx, this.cy, this.R * 1.25, 0, 7); g.fill();
      // 连线：按深度分 4 档批量画
      const buckets = [[], [], [], []];
      this.edges.forEach(([i, j]) => { const f = (pr[i].f + pr[j].f) / 2; buckets[Math.min(3, Math.floor(f * 4))].push([pr[i], pr[j]]); });
      buckets.forEach((b, k) => {
        g.strokeStyle = `rgba(${P},${[0.04, 0.08, 0.16, 0.3][k]})`; g.lineWidth = k > 2 ? 1 : 0.7;
        g.beginPath(); b.forEach(([a, c]) => { g.moveTo(a.X, a.Y); g.lineTo(c.X, c.Y); }); g.stroke();
      });
      // 扫描纬线
      const scanY = Math.sin(t * 0.6) * 0.95;
      // 点
      pr.forEach((q, i) => {
        const p = this.pts[i];
        const near = Math.max(0, 1 - Math.hypot(q.X - this.mx, q.Y - this.my) / 110);
        const scan = Math.max(0, 1 - Math.abs(p.y - scanY) / 0.06);
        const a = 0.15 + q.f * 0.75 + near * 0.6 + scan * 0.5;
        const r = (0.6 + q.f * 1.6) * (1 + near * 1.2);
        g.fillStyle = near > 0.1 ? `rgba(${S},${Math.min(1, a)})` : scan > 0.1 ? `rgba(235,255,245,${Math.min(1, a)})` : `rgba(${P},${Math.min(1, a)})`;
        g.fillRect(q.X - r / 2, q.Y - r / 2, r, r);
      });
      // 数据包
      this.packets.forEach((p) => {
        const A = this.pts[p.a], B = this.pts[p.b];
        const m = { x: A.x + (B.x - A.x) * p.t, y: A.y + (B.y - A.y) * p.t, z: A.z + (B.z - A.z) * p.t };
        const l = Math.hypot(m.x, m.y, m.z) || 1; m.x /= l; m.y /= l; m.z /= l;
        const q = this.project(m);
        if (this.running) { p.trail.push([q.X, q.Y]); if (p.trail.length > 7) p.trail.shift(); }
        if (p.trail.length > 1) {
          g.strokeStyle = `rgba(235,255,245,${0.15 + q.f * 0.5})`; g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(p.trail[0][0], p.trail[0][1]); p.trail.forEach(([x, y]) => g.lineTo(x, y)); g.stroke();
        }
        g.fillStyle = `rgba(255,255,255,${0.3 + q.f * 0.7})`; g.fillRect(q.X - 1.5, q.Y - 1.5, 3, 3);
      });
      // 轨道环
      this.rings.forEach((ring, k) => {
        g.strokeStyle = `rgba(${P},.22)`; g.lineWidth = 1; g.setLineDash([2, 6]); g.beginPath();
        const ang = t * ring.sp;
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * Math.PI * 2;
          const q = this.project(this.ringPt(ring, a));
          i ? g.lineTo(q.X, q.Y) : g.moveTo(q.X, q.Y);
        }
        g.stroke(); g.setLineDash([]);
        for (let d = 0; d < ring.dots; d++) {
          const q = this.project(this.ringPt(ring, ang + (d / ring.dots) * Math.PI * 2));
          g.fillStyle = k ? `rgba(${S},${0.4 + q.f * 0.6})` : `rgba(${P},${0.4 + q.f * 0.6})`;
          g.beginPath(); g.arc(q.X, q.Y, 2 + q.f * 2.5, 0, 7); g.fill();
        }
      });
      g.globalAlpha = 1;
    },
    ringPt(ring, a) {
      let x = Math.cos(a) * ring.r, y = 0, z = Math.sin(a) * ring.r;
      const ct = Math.cos(ring.tilt), st = Math.sin(ring.tilt);
      const y2 = y * ct - z * st; z = y * st + z * ct; y = y2;
      const cr = Math.cos(ring.rot), sr = Math.sin(ring.rot);
      return { x: x * cr - y * sr, y: x * sr + y * cr, z };
    },
  };
  let fpsN = 0, fpsT = performance.now();
  (function fpsLoop() { if (fxOn()) tickFps(); else $(".hud-fps").textContent = "-- FPS"; requestAnimationFrame(fpsLoop); })();
  function tickFps() { fpsN++; const n = performance.now(); if (n - fpsT > 1000) { $(".hud-fps").textContent = `${Math.round((fpsN * 1000) / (n - fpsT))} FPS`; fpsN = 0; fpsT = n; } }

  /* ==========================================================================
     文字效果：解码乱码、打字机
     ========================================================================== */
  const SCR = "!<>-_\\/[]{}=+*^?#01ABCDEF▓▒░";
  function scramble(el, text, dur = 900) {
    if (!fxOn()) { el.textContent = text; return Promise.resolve(); }
    return new Promise((res) => {
      const t0 = performance.now();
      const step = (n) => {
        const k = (n - t0) / dur;
        let out = "";
        for (let i = 0; i < text.length; i++) out += k > (i / text.length) * 0.7 + 0.3 || text[i] === " " ? text[i] : SCR[Math.floor(Math.random() * SCR.length)];
        el.textContent = out;
        if (k < 1) requestAnimationFrame(step); else { el.textContent = text; res(); }
      };
      requestAnimationFrame(step);
    });
  }
  async function typeInto(el, text, speed = 42, sound = true) {
    if (!fxOn()) { el.textContent = text; return; }
    el.textContent = "";
    for (const ch of text) { el.textContent += ch; if (sound) sfx.key(); await sleep(speed + Math.random() * speed * 0.6); }
  }

  /* ==========================================================================
     开机序列
     ========================================================================== */
  async function boot(force) {
    const el = $(".boot");
    if (!force && (!fxOn() || sess.get("term-booted"))) return;
    sess.set("term-booted", "1");
    el.hidden = false; document.body.style.overflow = "hidden";
    const log = $(".boot-log", el), bar = $(".boot-bar span", el);
    let skip = false;
    const onSkip = () => { skip = true; };
    addEventListener("keydown", onSkip, { once: true }); el.addEventListener("pointerdown", onSkip, { once: true });
    const counts = Object.keys(TYPE).map((t) => `${TYPE[t].dir}:${ITEMS.filter((x) => x.type === t).length}`).join("  ");
    const lines = [
      `FIELD BIOS v5.0.26   ${new Date().getFullYear()} ${HOST.toUpperCase()} SYSTEMS`, "",
      "CPU0 ........ NEURAL CORE @ 4.20GHz ............ [ OK ]",
      "MEM ......... 65536 MB ECC ...................... [ OK ]",
      "GPU ......... PHOSPHOR RENDER PIPELINE .......... [ OK ]",
      "", "Loading kernel modules:",
      "  [ OK ] matrix_rain.ko", "  [ OK ] neural_globe.ko", "  [ OK ] glitch_engine.ko", "  [ OK ] crt_shader.ko", "  [ OK ] interactive_shell.ko",
      `  [ OK ] content_index   (${ITEMS.length} entries: ${counts})`,
      "", `Mounting /home/${USER} .......................... done`,
      "Establishing secure channel ..................... done",
      "Handshake TLS_FIELD_AES_256 ...................... verified",
      `Decrypting profile: ${NAME} ........................ 100%`, "",
      `Welcome, visitor. Session ${Math.random().toString(16).slice(2, 10).toUpperCase()} opened.`,
    ];
    for (let i = 0; i < lines.length && !skip; i++) {
      log.textContent += lines[i] + "\n";
      bar.style.width = ((i + 1) / lines.length) * 100 + "%";
      if (i % 3 === 0) sfx.key();
      await sleep(lines[i] ? 40 + Math.random() * 70 : 30);
    }
    bar.style.width = "100%";
    el.classList.add("granted"); sfx.good();
    await sleep(skip ? 350 : 900);
    el.classList.add("off");
    await sleep(480);
    el.hidden = true; el.classList.remove("granted", "off"); log.textContent = ""; bar.style.width = "0";
    document.body.style.overflow = "";
    root.classList.add("powering"); setTimeout(() => root.classList.remove("powering"), 750);
  }

  /* ==========================================================================
     首屏
     ========================================================================== */
  const startedAt = Date.now();
  function heroInit() {
    const h1 = $(".hero-name"); h1.dataset.text = NAME;
    $(".hn", h1).textContent = NAME;
    $(".hero-handle").textContent = "@" + USER.toUpperCase();
    $(".hero-role").textContent = SITE.role || "";
    $(".logo-name").textContent = NAME;
    document.title = `${NAME} // ${USER}@${HOST}`;
    $(".win-title").textContent = `about.exe — ${USER}@${HOST}`;
    $(".term-title").textContent = `${USER}@${HOST}: ~`;
    $(".term-ps1").innerHTML = `${esc(USER)}@${esc(HOST)}:~$`;
    $(".eof-name").textContent = `© ${new Date().getFullYear()} ${NAME}`;
    statusTick(); setInterval(statusTick, 1000);
  }
  function statusTick() {
    const now = new Date(), up = Math.floor((Date.now() - startedAt) / 1000);
    const clock = `${now.getFullYear()}/${two(now.getMonth() + 1)}/${two(now.getDate())} ${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
    $(".status-log").textContent = [
      `${HOST.toUpperCase()}_OS v5.0.26`, "────────────────────────",
      `neural_globe : ${fxOn() ? "ROTATING" : "PAUSED"}`,
      `matrix_rain  : ${fxOn() ? "ACTIVE" : "IDLE"}`,
      `entries      : ${ITEMS.length}`,
      `theme        : ${root.dataset.theme.toUpperCase()}`,
      `uptime       : ${two(Math.floor(up / 3600))}:${two(Math.floor(up / 60) % 60)}:${two(up % 60)}`,
      ...(window.__statusExtra ? window.__statusExtra() : []),
      "────────────────────────", "LOC: LOCALHOST", clock,
    ].join("\n");
    $(".hud-clock").textContent = `${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
  }
  async function heroIntro() {
    const hn = $(".hero-name .hn");
    await scramble(hn, NAME, 1100);
    const phrases = (SITE.echoes && SITE.echoes.length ? SITE.echoes : [SITE.slogan || "hello, world"]).map((p) => `"${p}"`);
    const el = $(".echo-text");
    if (!fxOn() || phrases.length === 1) { await typeInto(el, phrases[0], 55, false); return; }
    let i = 0;
    for (;;) {
      await typeInto(el, phrases[i], 55, false);
      await sleep(2600);
      while (el.textContent.length) { el.textContent = el.textContent.slice(0, -1); await sleep(18); }
      i = (i + 1) % phrases.length;
    }
  }

  /* ==========================================================================
     关于：像素名牌
     ========================================================================== */
  function drawIdenticon() {
    const c = $(".identicon"), g = c.getContext("2d"), P = rgb();
    const N = 22, cell = c.width / N;
    const off = document.createElement("canvas"); off.width = N; off.height = N;
    const og = off.getContext("2d");
    og.fillStyle = "#fff"; og.font = `900 ${N - 2}px "Noto Sans SC", "PingFang SC", sans-serif`; og.textAlign = "center"; og.textBaseline = "middle";
    og.fillText(Array.from(NAME)[0] || "?", N / 2, N / 2 + 1);
    const d = og.getImageData(0, 0, N, N).data;
    let seed = hash(NAME);
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    g.clearRect(0, 0, c.width, c.height);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const on = d[(y * N + x) * 4 + 3] > 100;
      const a = on ? 0.55 + rnd() * 0.45 : rnd() < 0.08 ? 0.12 : 0.03;
      g.fillStyle = `rgba(${P},${a.toFixed(2)})`;
      g.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
    }
  }
  function aboutInit() {
    $(".id-name").textContent = `${NAME} / ${USER}`;
    $(".id-role").textContent = SITE.role || "";
    $(".whoami").textContent = SITE.whoami || SITE.intro || "";
    $(".traits").innerHTML = (SITE.traits || []).map((t) => `<li>${esc(t)}</li>`).join("");
    $(".timeline").innerHTML = (SITE.timeline || []).map((t, i) => `<div class="tl"><div class="tl-head"><span class="tl-tag ${i ? "past" : ""}">${esc(t.tag)}</span>${esc(t.title)}</div><ul>${(t.points || []).map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`).join("");
    (document.fonts?.ready || Promise.resolve()).then(drawIdenticon);
  }

  /* ==========================================================================
     能力：雷达图 + 字符进度条
     ========================================================================== */
  const skills = SITE.skills || [];
  function radarInit() {
    const svg = $(".radar"), n = skills.length; if (!n) return;
    const R = 140, ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
    const pt = (i, r) => [Math.cos(ang(i)) * r, Math.sin(ang(i)) * r];
    let s = `<defs><linearGradient id="sweepGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgb(var(--p-rgb))" stop-opacity="0"/><stop offset="1" stop-color="rgb(var(--p-rgb))" stop-opacity=".35"/></linearGradient></defs>`;
    [0.2, 0.4, 0.6, 0.8, 1].forEach((k) => { s += `<polygon class="ring" points="${skills.map((_, i) => pt(i, R * k).join(",")).join(" ")}"/>`; });
    skills.forEach((_, i) => { const [x, y] = pt(i, R); s += `<line class="axis" x1="0" y1="0" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; });
    s += `<path class="sweep" d="M0 0 L${R} 0 A${R} ${R} 0 0 0 ${(Math.cos(-0.6) * R).toFixed(1)} ${(Math.sin(-0.6) * R).toFixed(1)} Z"/>`;
    s += `<polygon class="shape" points="${skills.map(() => "0,0").join(" ")}"/>`;
    skills.forEach((sk, i) => {
      const [lx, ly] = pt(i, R + 30), anchor = Math.abs(lx) < 8 ? "middle" : lx > 0 ? "start" : "end";
      s += `<circle class="pt" r="4" cx="0" cy="0"/>`;
      s += `<g class="lbl-g" data-i="${i}"><text class="lbl" x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${anchor}">${esc(sk.name)}</text><text class="val" x="${lx.toFixed(1)}" y="${(ly + 20).toFixed(1)}" text-anchor="${anchor}">${sk.level}%</text></g>`;
    });
    svg.innerHTML = s;
    $(".bars").innerHTML = skills.map((sk, i) => `<li class="bar-row" data-i="${i}"><b>${esc(sk.name)}</b><span class="pct">0%</span><span class="meter"></span>${sk.items?.length ? `<span class="items">${sk.items.map(esc).join(" / ")}</span>` : ""}</li>`).join("");
    const setMeter = (row, v) => { const on = Math.round(v / 5); $(".meter", row).innerHTML = "█".repeat(on) + `<span class="off">${"░".repeat(20 - on)}</span>`; $(".pct", row).textContent = Math.round(v) + "%"; };
    $$(".bar-row").forEach((r) => setMeter(r, 0));
    const shape = $(".shape", svg), dots = $$(".pt", svg);
    const render = (k) => {
      const ps = skills.map((sk, i) => pt(i, (R * sk.level * k) / 100));
      shape.setAttribute("points", ps.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" "));
      dots.forEach((d, i) => { d.setAttribute("cx", ps[i][0].toFixed(1)); d.setAttribute("cy", ps[i][1].toFixed(1)); });
      $$(".bar-row").forEach((r, i) => setMeter(r, skills[i].level * k));
    };
    let done = false;
    new IntersectionObserver(([en], ob) => {
      if (!en.isIntersecting || done) return; done = true; ob.disconnect();
      if (!fxOn()) return render(1);
      const t0 = performance.now();
      const step = (n) => { const k = Math.min(1, (n - t0) / 1400); render(1 - Math.pow(1 - k, 3)); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, { threshold: 0.35 }).observe($(".skills"));
    const hl = (i) => $$(".lbl-g", svg).forEach((g) => g.classList.toggle("on", g.dataset.i === String(i)));
    $(".bars").addEventListener("pointerover", (e) => { const r = e.target.closest(".bar-row"); hl(r ? r.dataset.i : -1); });
    $(".bars").addEventListener("pointerleave", () => hl(-1));
  }

  /* ==========================================================================
     项目
     ========================================================================== */
  function projectsInit() {
    const list = ITEMS.filter((x) => x.type === "project");
    $(".projects").innerHTML = list.map((x, i) => {
      const [big, small] = splitTitle(x.title);
      const target = x.links?.find((l) => /^https?:/.test(l.url))?.url.replace(/^https?:\/\//, "") || `~/projects/${x.slug}`;
      const st = (x.status || "").toUpperCase();
      return `<li class="proj"><a href="#/p/${x.slug}" data-open="${x.slug}">
        <div class="proj-top">${st ? `<span class="proj-status ${st === "LIVE" ? "live" : "wip"}">${st === "LIVE" ? "LIVE" : "WIP"}</span>` : ""}<span>TARGET: ${esc(target)}</span><span class="proj-idx">[${two(i + 1)}/${two(list.length)}]</span></div>
        <h3 class="proj-title"><span class="pt-big" data-text="${esc(big)}">${esc(big)}</span>${small ? `<span class="proj-zh">${esc(small)}</span>` : ""}</h3>
        <p class="proj-sum">${esc(x.summary)}</p>
        <span class="proj-open">[ 打开 ]</span>
        <div class="proj-tags">${[...(x.stack || []), ...x.tags].slice(0, 6).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
      </a></li>`;
    }).join("");
    $$(".proj a").forEach((a) => {
      const big = $(".pt-big", a); let busy = false;
      a.addEventListener("pointerenter", async () => { if (busy) return; busy = true; await scramble(big, big.dataset.text, 500); busy = false; });
    });
  }

  /* ==========================================================================
     内容日志
     ========================================================================== */
  let logFilter = "all", logStreamed = false;
  function logLine(x) {
    const meta = x.type === "video" ? (x.video ? `▶ ${x.duration || ""}` : "即将上线") : `${readMinutes(x.body)} min`;
    return `<li><a href="#/p/${x.slug}" data-open="${x.slug}"><time>${fmtDate(x.date)} ${fakeTime(x.slug)}</time><span class="lv ${x.type}">${TYPE[x.type].lv}</span><span class="log-title">${esc(x.title)}<small>${esc(x.summary)}</small></span><span class="log-meta">${esc(meta)}</span></a></li>`;
  }
  function logRender(stream) {
    const box = $(".log");
    const list = ITEMS.filter((x) => x.type !== "project" && (logFilter === "all" || x.type === logFilter)).slice().reverse();
    if (!stream || !fxOn()) { box.innerHTML = list.map(logLine).join("") + `<li class="tail">等待新内容</li>`; return; }
    box.innerHTML = `<li class="tail">等待新内容</li>`;
    let i = 0;
    const next = () => {
      if (i >= list.length) return;
      const tmp = document.createElement("ul"); tmp.innerHTML = logLine(list[i++]);
      const li = tmp.firstChild; li.classList.add("new");
      box.insertBefore(li, box.lastChild); sfx.key();
      setTimeout(next, 140 + Math.random() * 160);
    };
    next();
  }
  function logInit() {
    const types = ["all", "article", "video", "blog"];
    $(".log-filters").innerHTML = types.map((t) => `<button type="button" data-f="${t}" aria-pressed="${t === "all"}">${t === "all" ? "ALL" : TYPE[t].lv} ${t === "all" ? ITEMS.filter((x) => x.type !== "project").length : ITEMS.filter((x) => x.type === t).length}</button>`).join("");
    $(".log-filters").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      logFilter = b.dataset.f;
      $$(".log-filters button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      logRender(false);
    });
    logRender(false);
    new IntersectionObserver(([en], ob) => { if (en.isIntersecting && !logStreamed) { logStreamed = true; ob.disconnect(); logRender(true); } }, { threshold: 0.2 }).observe($(".log"));
  }

  /* ==========================================================================
     阅读窗口
     ========================================================================== */
  const reader = $(".reader");
  let readerReturn = null, current = null;
  function videoEmbed(url) {
    if (!url) return null; let m;
    if ((m = url.match(/bilibili\.com\/video\/(BV[\w]+)/i))) return { kind: "bili", src: `https://player.bilibili.com/player.html?bvid=${m[1]}&autoplay=0&high_quality=1&danmaku=0` };
    if ((m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/))) return { kind: "yt", src: `https://www.youtube-nocookie.com/embed/${m[1]}` };
    if (/\.(mp4|webm|ogg|mov|m4v)(\?|$)/i.test(url)) return { kind: "file", src: url };
    return { kind: "iframe", src: url };
  }
  function openReader(slug, push = true) {
    const x = BY_SLUG.get(slug); if (!x) return false;
    current = x;
    if (reader.hidden) readerReturn = document.activeElement;
    const T = TYPE[x.type];
    $(".reader-cmd").textContent = x.type === "video" ? `mpv ~/${T.dir}/${x.slug}.mp4` : x.type === "project" ? `cat ~/${T.dir}/${x.slug}/README.md` : `less ~/${T.dir}/${x.slug}.md`;
    const sib = ITEMS.filter((y) => y.type === x.type), i = sib.indexOf(x);
    const older = sib[i + 1], newer = sib[i - 1];
    let top = "";
    if (x.type === "project") {
      top = `<dl class="r-facts">${x.role ? `<div><dt>ROLE</dt><dd>${esc(x.role)}</dd></div>` : ""}${x.period ? `<div><dt>PERIOD</dt><dd>${esc(x.period)}</dd></div>` : ""}${x.stack?.length ? `<div><dt>STACK</dt><dd>${x.stack.map(esc).join(" / ")}</dd></div>` : ""}</dl>
        ${x.links?.length ? `<div class="r-links">${x.links.map((l) => { const m = l.url.match(/^#\/p\/(.+)$/); return m ? `<a class="btn" href="${esc(l.url)}" data-open="${esc(m[1])}">[ ${esc(l.label)} ]</a>` : `<a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener">[ ${esc(l.label)} ]</a>`; }).join("")}</div>` : ""}`;
    }
    if (x.type === "video") {
      const e = videoEmbed(x.video);
      top = `<div class="player">${!e ? `<div class="player-empty"><div><strong>SIGNAL LOST</strong>视频还没上传。在 content.js 里给这一条填上 video 地址就会出现播放器。</div></div>`
        : e.kind === "file" ? `<video src="${esc(e.src)}" controls playsinline preload="metadata"></video>`
        : `<iframe src="${esc(e.src)}" title="${esc(x.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`}</div>
        ${x.chapters?.length ? `<ul class="chapters">${x.chapters.map((c) => `<li><button type="button" data-sec="${toSec(c.t)}" ${x.video ? "" : "disabled"}><span class="t">${esc(c.t)}</span>${esc(c.label)}</button></li>`).join("")}</ul>` : ""}`;
    }
    $(".reader-body").innerHTML = `
      <div class="r-meta"><span class="lv ${x.type}">${T.lv}</span><span>${fmtDate(x.date)}</span>${x.type === "video" ? (x.duration ? `<span>${esc(x.duration)}</span>` : "") : `<span>约 ${readMinutes(x.body)} 分钟</span>`}${x.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}<button type="button" class="tag r-copy">复制链接</button></div>
      <h2 class="r-title" id="reader-title">${esc(x.title)}</h2>
      <p class="r-sum">${esc(x.summary)}</p>
      ${top}
      <div class="prose">${markdown(x.body)}</div>
      ${older || newer ? `<nav class="r-pager">${older ? `<button type="button" data-open="${older.slug}"><small>&lt; 更早</small>${esc(older.title)}</button>` : ""}${newer ? `<button type="button" data-open="${newer.slug}"><small>更新 &gt;</small>${esc(newer.title)}</button>` : ""}</nav>` : ""}`;
    $(".reader-body").scrollTop = 0;
    const vid = $(".reader video"), ifr = $(".reader iframe"), chs = $$(".reader .chapters button");
    chs.forEach((b) => b.addEventListener("click", () => {
      const s = Number(b.dataset.sec);
      if (vid) { vid.currentTime = s; vid.play().catch(() => {}); }
      else if (ifr) { const u = new URL(ifr.src); if (u.hostname.includes("bilibili")) u.searchParams.set("t", s); else { u.searchParams.set("start", s); u.searchParams.set("autoplay", "1"); } ifr.src = u.toString(); }
    }));
    if (vid && chs.length) { const secs = chs.map((b) => Number(b.dataset.sec)); vid.addEventListener("timeupdate", () => { let k = 0; secs.forEach((s, i) => { if (vid.currentTime >= s) k = i; }); chs.forEach((b, i) => b.classList.toggle("on", i === k)); }); }
    $(".r-copy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(location.href); toast("链接已复制"); } catch (e) { toast("复制失败，请手动复制地址栏"); } });
    const wasHidden = reader.hidden;
    reader.hidden = false; document.body.style.overflow = "hidden";
    if (push && location.hash !== `#/p/${slug}`) history.pushState({ reader: slug }, "", `#/p/${slug}`);
    if (wasHidden) $(".reader-x").focus(); else $(".reader-body").focus?.();
    document.title = `${x.title} // ${NAME}`;
    sfx.good();
    return true;
  }
  function closeReader(fromPop) {
    if (reader.hidden) return;
    reader.hidden = true; document.body.style.overflow = ""; current = null;
    const v = $(".reader video"); if (v) v.pause();
    $(".reader-body").innerHTML = "";
    if (!fromPop && /^#\/p\//.test(location.hash)) {
      if (history.state && history.state.reader) history.back();
      else history.replaceState(null, "", location.pathname + location.search);
    }
    document.title = `${NAME} // ${USER}@${HOST}`;
    readerReturn?.focus?.({ preventScroll: true });
  }
  reader.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeReader(); });
  addEventListener("popstate", () => { const m = location.hash.match(/^#\/p\/(.+)$/); if (m) openReader(decodeURIComponent(m[1]), false); else closeReader(true); });
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-open]");
    if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const slug = a.dataset.open;
    if (!reader.hidden) { history.replaceState({ reader: slug }, "", `#/p/${slug}`); openReader(slug, false); }
    else openReader(slug);
  });

  /* ==========================================================================
     交互终端
     ========================================================================== */
  const term = {
    out: $(".term-out"), input: $(".term-input"), body: $(".term-body"), hist: [], hi: 0, busy: false,
    print(html, cls = "") { const d = document.createElement("div"); if (cls) d.className = cls; d.innerHTML = html; this.out.appendChild(d); this.body.scrollTop = this.body.scrollHeight; return d; },
    echo(cmd) { this.print(`<span class="ps1">${esc(USER)}@${esc(HOST)}:~$</span> ${esc(cmd)}`, "in"); },
    async run(raw, typed = false) {
      const cmd = raw.trim();
      if (typed && fxOn()) { this.input.value = ""; for (const ch of cmd) { this.input.value += ch; sfx.key(); await sleep(35); } }
      this.input.value = "";
      this.echo(cmd);
      if (!cmd) return;
      this.hist.push(cmd); this.hi = this.hist.length;
      const [name, ...args] = cmd.split(/\s+/);
      const c = COMMANDS[name.toLowerCase()];
      if (!c) { this.print(`command not found: ${esc(name)}　输入 <button class="lnk" type="button" data-run="help">help</button> 查看可用命令`, "err"); sfx.bad(); return; }
      this.busy = true;
      try { await c.run(args, cmd); } finally { this.busy = false; this.body.scrollTop = this.body.scrollHeight; }
    },
    complete() {
      const v = this.input.value, parts = v.split(/\s+/);
      let pool, prefix = "";
      if (parts.length <= 1) pool = Object.keys(COMMANDS);
      else {
        const c = parts[0].toLowerCase(); prefix = parts.slice(0, -1).join(" ") + " ";
        pool = c === "open" || c === "cat" ? [...ITEMS.map((x) => x.slug), "about.txt", "contact.txt", "skills.json"]
          : c === "theme" ? ["green", "amber", "cyan"] : c === "ls" ? Object.values(TYPE).map((t) => t.dir)
          : c === "goto" || c === "cd" ? SECTIONS : c === "sfx" || c === "fx" ? ["on", "off"] : [];
      }
      const last = parts[parts.length - 1].toLowerCase();
      const m = pool.filter((p) => p.toLowerCase().startsWith(last));
      if (m.length === 1) this.input.value = prefix + m[0] + (parts.length <= 1 ? " " : "");
      else if (m.length > 1) { this.echo(v); this.print(m.map(esc).join("    "), "mute"); let k = 0; while (m.every((s) => s[k] && s[k].toLowerCase() === m[0][k].toLowerCase())) k++; this.input.value = prefix + m[0].slice(0, Math.max(k, last.length)); }
    },
    init() {
      const banner = [
        " _____ ___ _____ _    ____  ",
        "|  ___|_ _| ____| |  |  _ \\ ",
        "| |_   | ||  _| | |  | | | |",
        "|  _|  | || |___| |__| |_| |",
        "|_|   |___|_____|_____|____/ ",
      ].join("\n");
      this.print(esc(banner), "ascii");
      this.print(`${esc(HOST.toUpperCase())}_OS v5.0.26　已连接到 ${esc(USER)}@${esc(HOST)}`, "mute");
      this.print(`欢迎。输入 <button class="lnk" type="button" data-run="help">help</button> 查看可用命令，按 Tab 自动补全，↑ ↓ 翻历史。`, "ok");
      $(".term-line").addEventListener("submit", (e) => { e.preventDefault(); if (!this.busy) this.run(this.input.value); });
      this.input.addEventListener("keydown", (e) => {
        if (e.key === "Tab") { e.preventDefault(); this.complete(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); if (this.hi > 0) { this.hi--; this.input.value = this.hist[this.hi] || ""; } }
        else if (e.key === "ArrowDown") { e.preventDefault(); if (this.hi < this.hist.length) { this.hi++; this.input.value = this.hist[this.hi] || ""; } }
        else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); this.out.innerHTML = ""; }
        else if (e.key === "c" && e.ctrlKey) { e.preventDefault(); this.echo(this.input.value + "^C"); this.input.value = ""; }
        else if (e.key.length === 1) sfx.key();
      });
      this.body.addEventListener("click", (e) => { if (!e.target.closest("button, a") && !getSelection().toString()) this.input.focus({ preventScroll: true }); });
      document.addEventListener("click", (e) => {
        const b = e.target.closest("[data-run]"); if (!b) return;
        e.preventDefault();
        if (!b.closest(".term")) $("#terminal").scrollIntoView({ block: "center" });
        this.input.focus({ preventScroll: true });
        if (!this.busy) this.run(b.dataset.run, true);
      });
    },
  };
  const findItem = (q) => { q = (q || "").toLowerCase().replace(/\.(md|mp4)$/, ""); return BY_SLUG.get(q) || ITEMS.find((x) => x.slug.startsWith(q)) || ITEMS.find((x) => x.title.toLowerCase().includes(q)); };
  const lnk = (x) => `<button class="lnk" type="button" data-open="${x.slug}">${esc(x.slug)}</button>`;
  function setTheme(t, quiet) {
    if (!["green", "amber", "cyan"].includes(t)) return false;
    root.dataset.theme = t; store.set("term-theme", t);
    $$("[data-set-theme]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.setTheme === t));
    drawIdenticon(); statusTick();
    if (!quiet) { burst(); toast(`荧光色：${{ green: "绿", amber: "琥珀", cyan: "青" }[t]}`); }
    return true;
  }
  function setFx(on) {
    root.dataset.fx = on ? "on" : "off"; store.set("term-fx", on ? "on" : "off");
    $('[data-toggle="fx"]').setAttribute("aria-pressed", on);
    rain.loop(); globe.loop(); statusTick();
  }
  function setSfx(on) { sfx.on = on; store.set("term-sfx", on ? "on" : "off"); $('[data-toggle="sfx"]').setAttribute("aria-pressed", on); if (on) { sfx.ensure(); sfx.good(); } }
  function goto(id) { const el = document.getElementById(id); if (!el) return false; el.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); return true; }

  const COMMANDS = {
    help: { desc: "列出所有命令", run() {
      term.print(Object.entries(COMMANDS).filter(([, c]) => c.desc).map(([k, c]) => `<span class="hl">${k.padEnd(9)}</span>${esc(c.desc)}`).join("\n"));
    } },
    ls: { desc: "列出目录：ls / ls projects / ls articles …", run(a) {
      const dir = (a[0] || "").replace(/^~?\/?/, "").replace(/\/$/, "");
      if (!dir) { term.print(Object.entries(TYPE).map(([t, v]) => `<span class="hl">${v.dir}/</span>  ${ITEMS.filter((x) => x.type === t).length} 项`).join("\n") + "\nabout.txt   contact.txt   skills.json"); return; }
      const t = DIR_TO_TYPE[dir]; if (!t) { term.print(`ls: ${esc(dir)}: 没有这个目录`, "err"); return; }
      term.print(ITEMS.filter((x) => x.type === t).map((x) => `${fmtDate(x.date)}  ${lnk(x)}  <span class="mute">${esc(x.title)}</span>`).join("\n") || "（空）");
    } },
    open: { desc: "打开一篇内容：open accremind", run(a) {
      const x = findItem(a.join(" ")); if (!x) { term.print(`open: 找不到“${esc(a.join(" "))}”。用 ls 看看有哪些。`, "err"); sfx.bad(); return; }
      term.print(`正在打开 ${esc(x.title)} …`, "ok"); setTimeout(() => openReader(x.slug), 250);
    } },
    cat: { desc: "查看文件：cat about.txt / cat skills.json / cat <slug>", run(a) {
      const f = (a[0] || "").toLowerCase();
      if (!f) { term.print("cat: 需要一个文件名", "err"); return; }
      if (f === "about.txt") return COMMANDS.whoami.run();
      if (f === "contact.txt") return COMMANDS.contact.run();
      if (f === "skills.json") return COMMANDS.skills.run();
      const x = findItem(f); if (!x) { term.print(`cat: ${esc(f)}: 没有这个文件`, "err"); return; }
      term.print(`<span class="hl"># ${esc(x.title)}</span>\n${esc(x.summary)}\n\n${esc(plain(x.body).slice(0, 220))}…\n\n<span class="mute">阅读全文：</span>${lnk(x)}`);
    } },
    whoami: { desc: "我是谁", run() { term.print(`<span class="hl">${esc(NAME)}</span>  ${esc(SITE.role || "")}\n${esc(SITE.whoami || SITE.intro || "")}`); } },
    skills: { desc: "能力清单", run() { term.print(esc(JSON.stringify(skills.map((s) => ({ name: s.name, level: s.level, stack: s.items || [] })), null, 2))); } },
    contact: { desc: "联系方式", run() { term.print((SITE.contact || []).map((c) => `<span class="hl">${esc(c.label.padEnd(8))}</span><a href="${esc(c.url)}" ${/^https?:/.test(c.url) ? 'target="_blank" rel="noopener"' : ""}>${esc(c.text || c.url)}</a>`).join("\n")); } },
    goto: { desc: "跳到页面区块：goto projects", run(a) { if (!goto((a[0] || "").toLowerCase())) term.print(`可用区块：${SECTIONS.join(" ")}`, "mute"); } },
    cd: { desc: "", run(a) { if (!a[0] || a[0] === "~") return term.print("已经在家目录了。", "mute"); if (!goto(a[0].toLowerCase()) && !DIR_TO_TYPE[a[0]]) term.print(`cd: ${esc(a[0])}: 没有这个目录`, "err"); else if (DIR_TO_TYPE[a[0]]) COMMANDS.ls.run([a[0]]); } },
    theme: { desc: "切换荧光色：theme green / amber / cyan", run(a) { if (!setTheme((a[0] || "").toLowerCase())) term.print("用法：theme green | amber | cyan", "mute"); else term.print(`荧光色已切换为 ${esc(a[0])}`, "ok"); } },
    fx: { desc: "背景特效开关：fx on / off", run(a) { const on = (a[0] || (fxOn() ? "off" : "on")) === "on"; setFx(on); term.print(`特效已${on ? "开启" : "关闭"}`, "ok"); } },
    sfx: { desc: "音效开关：sfx on / off", run(a) { const on = (a[0] || (sfx.on ? "off" : "on")) === "on"; setSfx(on); term.print(`音效已${on ? "开启" : "关闭"}`, "ok"); } },
    matrix: { desc: "让数字雨暴雨 6 秒", run() { if (!fxOn()) { term.print("特效已关闭，先运行 fx on", "err"); return; } rain.intensify(6000); burst(); term.print("矩阵模式：6 秒", "ok"); } },
    hack: { desc: "入侵（无害的）", async run() {
      const steps = ["扫描端口 22, 80, 443 …", "绕过防火墙 …", "注入咖啡因 …", "解密拖延症 …"];
      for (const s of steps) {
        const line = term.print(`${esc(s)} [${"·".repeat(20)}]`, "mute");
        for (let k = 1; k <= 20; k++) { line.textContent = `${s} [${"█".repeat(k)}${"·".repeat(20 - k)}] ${k * 5}%`; if (k % 4 === 0) sfx.key(); await sleep(fxOn() ? 22 : 0); }
        line.className = "ok";
      }
      burst(); sfx.good();
      term.print("&gt;&gt;&gt; ACCESS GRANTED &lt;&lt;&lt;", "ascii");
      term.print("目标已攻破：唯一需要被说服的人，就是你自己。", "hl");
    } },
    sudo: { desc: "", async run() { term.print(`[sudo] password for ${esc(USER)}: ********`, "mute"); await sleep(600); term.print("Permission denied：这件事只能你自己来。", "err"); sfx.bad(); } },
    rm: { desc: "", run() { term.print("rm: 想得美。", "err"); sfx.bad(); } },
    echo: { desc: "", run(a) { term.print(esc(a.join(" "))); } },
    date: { desc: "当前时间", run() { term.print(esc(new Date().toString())); } },
    history: { desc: "命令历史", run() { term.print(term.hist.map((h, i) => `${String(i + 1).padStart(4)}  ${esc(h)}`).join("\n")); } },
    clear: { desc: "清屏（也可以按 Ctrl+L）", run() { term.out.innerHTML = ""; } },
    reboot: { desc: "重新播放开机动画", async run() { term.print("系统将在 1 秒后重启 …", "mute"); await sleep(900); scrollTo({ top: 0 }); boot(true); } },
    exit: { desc: "", run() { term.print("终端会一直在这里。", "mute"); goto("top"); } },
  };

  /* ==========================================================================
     联系：ping
     ========================================================================== */
  function contactInit() {
    $("#h-contact").dataset.cmd = `ping ${USER}`;
    $(".contact-list").innerHTML = (SITE.contact || []).map((c) => `<li><a href="${esc(c.url)}" ${/^https?:/.test(c.url) ? 'target="_blank" rel="noopener"' : ""}><span>${esc(c.label)}</span><strong>${esc(c.text || c.url)}</strong><em>[ 连接 ]</em></a></li>`).join("");
    $(".quote").textContent = SITE.quote ? `「${SITE.quote}」` : "";
    const pre = $(".ping"), first = SITE.contact?.[0]?.text || `${USER}@${HOST}`;
    const full = () => {
      const lines = [`PING ${USER} (${first}): 56 data bytes`];
      for (let i = 0; i < 5; i++) lines.push(`64 bytes from ${first}: icmp_seq=${i} ttl=64 time=${(8 + Math.random() * 10).toFixed(1)}ms`);
      lines.push("", `--- ${USER} ping statistics ---`, "5 packets transmitted, 5 received, 0.0% packet loss", "", "<span class=\"ok\">状态：在线。欢迎来信。</span>");
      return lines;
    };
    let ran = false;
    new IntersectionObserver(async ([en], ob) => {
      if (!en.isIntersecting || ran) return; ran = true; ob.disconnect();
      const lines = full();
      if (!fxOn()) { pre.innerHTML = lines.join("\n"); return; }
      pre.innerHTML = "";
      for (const l of lines) { pre.innerHTML += l + "\n"; if (/bytes from/.test(l)) sfx.tone(1200, 0.04, "sine", 0.02); await sleep(/bytes from/.test(l) ? 520 : 120); }
    }, { threshold: 0.3 }).observe(pre);
  }

  /* ==========================================================================
     区块标题打字、HUD、准星、导航高亮
     ========================================================================== */
  function cmdInit() {
    const io = new IntersectionObserver((ents) => ents.forEach(async (en) => {
      if (!en.isIntersecting) return; io.unobserve(en.target);
      const el = en.target, text = el.dataset.cmd || "";
      el.innerHTML = `<span class="ps">${esc(USER)}@${esc(HOST)}:~$ </span><span class="typed"></span>`;
      await typeInto($(".typed", el), text, 45);
      el.classList.add("done");
    }), { threshold: 0.6 });
    $$(".cmd").forEach((el) => { el.innerHTML = `<span class="ps">${esc(USER)}@${esc(HOST)}:~$ </span><span class="typed">${fxOn() ? "" : esc(el.dataset.cmd || "")}</span>`; if (fxOn()) io.observe(el); else el.classList.add("done"); });
  }
  function hudInit() {
    const bar = $(".bar"), fill = $(".hud-rail-fill"), sector = $(".hud-sector");
    const secEls = SECTIONS.map((id) => document.getElementById(id));
    const navs = $$(".nav a");
    const onScroll = () => {
      bar.classList.toggle("scrolled", scrollY > 20);
      const max = document.documentElement.scrollHeight - innerHeight;
      fill.style.height = (max > 0 ? (scrollY / max) * 100 : 0) + "%";
      let cur = 0; secEls.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = i; });
      sector.textContent = `SECTOR ${two(cur)} ${SEC_NAME[SECTIONS[cur]]}`;
      navs.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + SECTIONS[cur]));
    };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    // 准星
    const ret = $(".reticle"), xy = $(".reticle-xy"), pos = $(".hud-pos");
    let tx = -100, ty = -100, x = -100, y = -100;
    addEventListener("pointermove", (e) => {
      tx = e.clientX; ty = e.clientY;
      const s = `x=${String(Math.round(tx)).padStart(4, "0")} y=${String(Math.round(ty)).padStart(4, "0")}`;
      pos.textContent = s; xy.textContent = s;
      ret.classList.toggle("lock", !!e.target.closest?.("a, button, input, [data-sfx], .globe, .term-body"));
    }, { passive: true });
    addEventListener("pointerdown", () => ret.classList.add("down"));
    addEventListener("pointerup", () => ret.classList.remove("down"));
    if (fine) { const step = () => { x += (tx - x) * 0.35; y += (ty - y) * 0.35; ret.style.transform = `translate(${x}px, ${y}px)`; requestAnimationFrame(step); }; requestAnimationFrame(step); }
    // 偶发故障闪
    const loop = () => { setTimeout(() => { if (fxOn() && !document.hidden && reader.hidden) burst(); loop(); }, 9000 + Math.random() * 9000); };
    loop();
    // 反引号键：直达终端
    addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !reader.hidden) { e.preventDefault(); closeReader(); return; }
      const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
      if (e.key === "`" && !typing) { e.preventDefault(); goto("terminal"); setTimeout(() => term.input.focus({ preventScroll: true }), 500); }
    });
  }
  function burst() { if (!fxOn()) return; document.body.classList.remove("burst"); void document.body.offsetWidth; document.body.classList.add("burst"); setTimeout(() => document.body.classList.remove("burst"), 220); }

  /* ==========================================================================
     工具栏
     ========================================================================== */
  function toolsInit() {
    $$("[data-set-theme]").forEach((b) => b.addEventListener("click", () => setTheme(b.dataset.setTheme)));
    $('[data-toggle="fx"]').addEventListener("click", () => { const on = !fxOn(); setFx(on); toast(on ? "特效已开启" : "特效已关闭，更省电"); });
    $('[data-toggle="sfx"]').addEventListener("click", () => { setSfx(!sfx.on); toast(sfx.on ? "音效已开启" : "音效已关闭"); });
    $('[data-toggle="sfx"]').setAttribute("aria-pressed", sfx.on);
    $('[data-toggle="fx"]').setAttribute("aria-pressed", fxOn());
    setTheme(root.dataset.theme || "green", true);
  }

  /* ==========================================================================
     启动
     ========================================================================== */
  window.__TERM = { SITE, ITEMS, NAME, USER, HOST, TYPE, COMMANDS, term, rain, globe, sfx, openReader, closeReader, setTheme, setFx, setSfx, burst, boot, fxOn, toast, esc, sleep, goto, reader, statusTick, isReaderOpen: () => !reader.hidden };
  heroInit(); aboutInit(); radarInit(); projectsInit(); logInit(); contactInit(); term.init(); cmdInit(); hudInit(); toolsInit();
  rain.init(); globe.init();
  const deep = location.hash.match(/^#\/p\/(.+)$/);
  (async () => {
    if (!deep) await boot(false);
    heroIntro();
    if (deep) openReader(decodeURIComponent(deep[1]), false);
  })();
})();
