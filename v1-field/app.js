/* ==========================================================================
   田野 · 程序
   不需要改动这个文件。内容请编辑 content.js。
   ========================================================================== */
(function () {
  "use strict";

  const SITE = window.SITE || {};
  const ITEMS = (window.CONTENT || [])
    .filter((x) => x && x.slug && x.type)
    .map((x) => ({ tags: [], body: "", summary: "", ...x }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const BY_SLUG = new Map(ITEMS.map((x) => [x.slug, x]));

  const TYPES = {
    project: { name: "项目", route: "projects", q: 0, desc: "做过的东西。有的还在长，有的已经收割。" },
    article: { name: "文章", route: "articles", q: 1, desc: "想清楚之后写下来的长文。" },
    video: { name: "视频", route: "videos", q: 2, desc: "演示、记录，和路上拍下的片段。" },
    blog: { name: "博客", route: "blog", q: 3, desc: "短一点的近况、周记和随手记。" },
  };
  const ROUTE_TO_TYPE = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [v.route, k]));
  const ORDER = ["project", "article", "video", "blog"];

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const main = $("#main");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 小工具 ---------- */
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } },
  };
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    let s = seed || 1;
    return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function parseDate(d) { const [y, m, day] = String(d).split("-").map(Number); return { y, m, d: day }; }
  function fmtDate(d) { const p = parseDate(d); return `${p.y} 年 ${p.m} 月 ${p.d} 日`; }
  function shortDate(d) { const p = parseDate(d); return `${p.y}.${String(p.m).padStart(2, "0")}.${String(p.d).padStart(2, "0")}`; }
  function readMinutes(text) {
    const cjk = (text.match(/[一-鿿]/g) || []).length;
    const words = (text.replace(/[一-鿿]/g, " ").match(/[A-Za-z0-9]+/g) || []).length;
    return Math.max(1, Math.round(cjk / 400 + words / 220));
  }
  function toSec(t) { return String(t).split(":").reduce((a, b) => a * 60 + Number(b), 0); }
  const kindTag = (type) => `<span class="kind" data-type="${type}">${TYPES[type]?.name || type}</span>`;
  const tagHref = (t) => `#/tag/${encodeURIComponent(t)}`;
  let toastTimer;
  function toast(msg) {
    const el = $(".toast"); el.textContent = msg; el.classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 1800);
  }

  /* ==========================================================================
     自动封面：每条内容一块独特的田
     ========================================================================== */
  let coverSeq = 0;
  const COLOR = { project: "--paddy", article: "--soil", video: "--rape", blog: "--water" };
  function cover(item, ratio = 0.625) {
    if (item.cover) return `<img src="${esc(item.cover)}" alt="" loading="lazy" />`;
    const r = rng(hash(item.slug + item.title));
    const W = 400, H = Math.round(400 * ratio);
    const id = "c" + (coverSeq++).toString(36);
    const main = `var(${COLOR[item.type] || "--paddy"})`;
    const pool = [main, main, "var(--paddy)", "var(--soil)", "var(--rape)", "var(--water)", "var(--ink-3)"];
    const pick = () => pool[Math.floor(r() * pool.length)];

    // 先切成几条倾斜的田垄带，再把其中一条竖着切一刀
    const bands = 3 + Math.floor(r() * 3);
    const cuts = [];
    for (let i = 1; i < bands; i++) {
      const base = (H / bands) * i;
      cuts.push([base + (r() - 0.5) * H * 0.22, base + (r() - 0.5) * H * 0.22]);
    }
    const lines = [[-4, -4], ...cuts, [H + 4, H + 4]];
    const polys = [];
    for (let i = 0; i < lines.length - 1; i++) {
      const [a1, a2] = lines[i], [b1, b2] = lines[i + 1];
      if (r() < 0.55) {
        const sx = W * (0.25 + r() * 0.5), tilt = (r() - 0.5) * 60;
        const ty = (y1, y2, x) => y1 + ((y2 - y1) * x) / W;
        polys.push(`0,${a1} ${sx + tilt},${ty(a1, a2, sx + tilt)} ${sx - tilt},${ty(b1, b2, sx - tilt)} 0,${b1}`);
        polys.push(`${sx + tilt},${ty(a1, a2, sx + tilt)} ${W},${a2} ${W},${b2} ${sx - tilt},${ty(b1, b2, sx - tilt)}`);
      } else {
        polys.push(`0,${a1} ${W},${a2} ${W},${b2} 0,${b1}`);
      }
    }
    const accent = Math.floor(r() * polys.length);
    let defs = "", body = "";
    polys.forEach((pts, i) => {
      const col = i === accent ? main : pick();
      const ang = [0, 18, 35, 60, 90, 115, 145, 160][Math.floor(r() * 8)];
      const gap = 6 + Math.floor(r() * 9);
      const pid = `${id}p${i}`;
      const solid = i === accent;
      defs += `<pattern id="${pid}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(${ang})"><line x1="0" y1="0" x2="0" y2="${gap}" style="stroke:${col};stroke-width:${(1 + r() * 1.6).toFixed(2)};stroke-opacity:.75"/></pattern>`;
      body += `<polygon points="${pts}" style="fill:${col};fill-opacity:${solid ? 0.92 : (0.08 + r() * 0.22).toFixed(2)}"/>`;
      if (!solid) body += `<polygon points="${pts}" fill="url(#${pid})"/>`;
      body += `<polygon points="${pts}" style="fill:none;stroke:var(--paper);stroke-width:3"/>`;
    });
    // 偶尔一个太阳 / 水塘
    if (r() < 0.45) {
      const cx = 40 + r() * (W - 80), cy = 30 + r() * (H - 60), rr = 10 + r() * 22;
      body += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rr.toFixed(1)}" style="fill:var(--paper)"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rr * 0.62).toFixed(1)}" style="fill:${pick()}"/>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="${W}" height="${H}" style="fill:var(--paper)"/><defs>${defs}</defs>${body}</svg>`;
  }

  /* ==========================================================================
     Markdown（够用的子集）
     ========================================================================== */
  function inline(s) {
    let out = esc(s);
    const codes = [];
    out = out.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
    out = out
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy" />')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
        const ext = /^https?:/.test(u) ? ' target="_blank" rel="noopener"' : "";
        return `<a href="${u}"${ext}>${t}</a>`;
      })
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
    return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
  }
  function markdown(src) {
    const lines = String(src || "").replace(/\r/g, "").replace(/^\n+|\s+$/g, "").split("\n");
    const html = [], heads = [];
    let i = 0, para = [];
    const flush = () => { if (para.length) { html.push(`<p>${inline(para.join(""))}</p>`); para = []; } };
    while (i < lines.length) {
      const line = lines[i];
      let m;
      if ((m = line.match(/^```\s*(\S*)/))) {
        flush(); const lang = m[1]; const buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        html.push(`<pre>${lang ? `<span class="lang">${esc(lang)}</span>` : ""}<code>${esc(buf.join("\n"))}</code></pre>`);
        continue;
      }
      if ((m = line.match(/^(#{1,4})\s+(.*)/))) {
        flush();
        const lvl = Math.min(Math.max(m[1].length, 2), 4);
        const id = "s-" + (heads.length + 1);
        if (lvl <= 3) heads.push({ id, text: m[2].replace(/[*`]/g, ""), lvl });
        html.push(`<h${lvl} id="${id}">${inline(m[2])}</h${lvl}>`);
        i++; continue;
      }
      if (/^(-{3,}|\*{3,})\s*$/.test(line)) { flush(); html.push("<hr />"); i++; continue; }
      if (/^>\s?/.test(line)) {
        flush(); const buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
        html.push(`<blockquote>${buf.join("\n").split(/\n\s*\n/).map((p) => `<p>${inline(p.replace(/\n/g, ""))}</p>`).join("")}</blockquote>`);
        continue;
      }
      if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
        flush(); const ordered = /^\s*\d+\./.test(line); const buf = [];
        while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ""));
        const tag = ordered ? "ol" : "ul";
        html.push(`<${tag}>${buf.map((b) => `<li>${inline(b)}</li>`).join("")}</${tag}>`);
        continue;
      }
      if (/^\|.*\|\s*$/.test(line) && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] || "")) {
        flush();
        const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        const head = cells(line); i += 2; const rows = [];
        while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
        html.push(`<table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
        continue;
      }
      if (!line.trim()) { flush(); i++; continue; }
      para.push(line.trim()); i++;
    }
    flush();
    return { html: html.join("\n"), heads };
  }
  const plain = (md) => String(md || "").replace(/```[\s\S]*?```/g, " ").replace(/[#>*`|\[\]()!-]/g, " ").replace(/\s+/g, " ");

  /* ==========================================================================
     田野：首屏的麦田
     ========================================================================== */
  class Field {
    constructor(canvas, host) {
      this.c = canvas; this.ctx = canvas.getContext("2d"); this.host = host;
      this.wind = 0; this.windTarget = 0; this.px = -9999; this.py = -9999; this.lastPx = null;
      this.t0 = performance.now(); this.running = false; this.visible = true;
      this.readColors(); this.resize();
      this.onMove = (e) => {
        const r = this.c.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        if (this.lastPx != null) this.windTarget += Math.max(-0.6, Math.min(0.6, (x - this.lastPx) * 0.004));
        this.lastPx = x; this.px = x; this.py = y;
      };
      this.onLeave = () => { this.px = -9999; this.lastPx = null; };
      this.onResize = () => { this.resize(); if (!this.running) this.draw(performance.now()); };
      host.addEventListener("pointermove", this.onMove);
      host.addEventListener("pointerleave", this.onLeave);
      addEventListener("resize", this.onResize);
      this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.loop(); });
      this.io.observe(canvas);
      this.onVis = () => this.loop();
      document.addEventListener("visibilitychange", this.onVis);
      if (reduceMotion) this.draw(this.t0 + 5000); else this.loop();
    }
    readColors() {
      const cs = getComputedStyle(document.documentElement);
      this.colA = cs.getPropertyValue("--stalk-a").trim();
      this.colB = cs.getPropertyValue("--stalk-b").trim();
      this.colHead = cs.getPropertyValue("--stalk-head").trim();
      this.colWater = cs.getPropertyValue("--water").trim();
      if (!this.running && this.w) this.draw(performance.now() + (reduceMotion ? 5000 : 0));
    }
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const r = this.c.getBoundingClientRect();
      this.w = r.width; this.h = r.height;
      this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rand = rng(20261126);
      const n = Math.round(this.w / 3.2);
      this.stalks = [];
      for (let layer = 0; layer < 3; layer++) {
        const count = Math.round(n * [0.42, 0.33, 0.25][layer]);
        for (let i = 0; i < count; i++) {
          const x = rand() * (this.w + 40) - 20;
          // 中间低、两边高，让文字区域更透气
          const edge = 0.55 + 0.45 * Math.abs((x / this.w) * 2 - 1);
          this.stalks.push({
            x, layer,
            h: this.h * (0.28 + rand() * 0.42) * [0.62, 0.82, 1][layer] * (0.75 + edge * 0.35),
            ph: rand() * Math.PI * 2,
            amp: 0.6 + rand() * 0.8,
            wdt: [0.9, 1.2, 1.7][layer] * (0.8 + rand() * 0.5),
            head: rand() < [0.03, 0.06, 0.1][layer] ? (rand() < 0.65 ? "flower" : "grain") : null,
            mix: rand(),
          });
        }
      }
      this.stalks.sort((a, b) => a.layer - b.layer);
    }
    gust(dir) { this.windTarget = dir * 1.6; }
    loop() {
      if (reduceMotion) return;
      const should = this.visible && !document.hidden;
      if (should && !this.running) {
        this.running = true;
        const step = (now) => { if (!this.running) return; this.draw(now); this.raf = requestAnimationFrame(step); };
        this.raf = requestAnimationFrame(step);
      } else if (!should && this.running) { this.running = false; cancelAnimationFrame(this.raf); }
    }
    draw(now) {
      const { ctx, w, h } = this;
      const t = (now - this.t0) / 1000;
      this.windTarget *= 0.965;
      this.wind += (this.windTarget - this.wind) * 0.05;
      ctx.clearRect(0, 0, w, h);
      const near = this.py > -200;
      for (const s of this.stalks) {
        // 入场：从左到右依次长出来
        const g = reduceMotion ? 1 : Math.min(1, Math.max(0, (t - 0.15 - (s.x / w) * 0.7 - s.layer * 0.08) / 0.9));
        if (g <= 0) continue;
        const grow = 1 - Math.pow(1 - g, 3);
        const hh = s.h * grow;
        let bend = Math.sin(t * 1.3 + s.x * 0.012 + s.ph) * s.amp * hh * 0.05
                 + Math.sin(t * 0.47 + s.x * 0.004) * hh * 0.04
                 + this.wind * hh * 0.28;
        if (near) {
          const dx = s.x - this.px, dist = Math.abs(dx);
          if (dist < 140) {
            const tipY = h - hh;
            const vy = Math.max(0, 1 - Math.max(0, tipY - this.py) / 200);
            bend += Math.sign(dx || 1) * Math.pow(1 - dist / 140, 2) * 46 * vy * (0.6 + s.layer * 0.25);
          }
        }
        const tx = s.x + bend, ty = h - hh + Math.abs(bend) * 0.18;
        ctx.beginPath();
        ctx.moveTo(s.x, h + 2);
        ctx.quadraticCurveTo(s.x + bend * 0.15, h - hh * 0.55, tx, ty);
        ctx.strokeStyle = s.mix < 0.5 ? this.colA : this.colB;
        ctx.globalAlpha = [0.38, 0.62, 0.95][s.layer];
        ctx.lineWidth = s.wdt;
        ctx.lineCap = "round";
        ctx.stroke();
        if (s.head && grow > 0.85) {
          ctx.globalAlpha = [0.55, 0.8, 1][s.layer];
          if (s.head === "flower") {
            ctx.fillStyle = this.colHead;
            const rr = [1.6, 2.1, 2.8][s.layer];
            for (let k = 0; k < 4; k++) {
              ctx.beginPath();
              ctx.arc(tx + Math.cos(k * 1.57 + s.ph) * rr, ty + Math.sin(k * 1.57 + s.ph) * rr, rr, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            ctx.fillStyle = ctx.strokeStyle;
            const ang = Math.atan2(ty - (h - hh * 0.55), tx - (s.x + bend * 0.15));
            ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
            ctx.beginPath(); ctx.ellipse(4, 0, 6 + s.layer * 1.5, 1.6 + s.layer * 0.5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        }
      }
      ctx.globalAlpha = 1;
    }
    destroy() {
      this.running = false; cancelAnimationFrame(this.raf); this.io.disconnect();
      this.host.removeEventListener("pointermove", this.onMove);
      this.host.removeEventListener("pointerleave", this.onLeave);
      removeEventListener("resize", this.onResize);
      document.removeEventListener("visibilitychange", this.onVis);
    }
  }
  let field = null;

  /* ==========================================================================
     列表组件
     ========================================================================== */
  const byType = (t) => ITEMS.filter((x) => x.type === t);
  function countOf(t) { return t === "all" ? ITEMS.length : byType(t).length; }

  function rowHTML(x) {
    const isBlog = x.type === "blog";
    const p = parseDate(x.date);
    const thumb = isBlog
      ? `<div class="thumb"><span class="day">${p.d}<span class="mon">${p.y}.${String(p.m).padStart(2, "0")}</span></span></div>`
      : `<div class="thumb">${cover(x)}${x.type === "video" && x.duration ? `<span class="play">${esc(x.duration)}</span>` : ""}</div>`;
    const extra = x.type === "project" && x.period ? esc(x.period)
      : x.type === "video" ? (x.video ? "可播放" : "即将上线")
      : `约 ${readMinutes(x.body)} 分钟`;
    return `<li class="row ${isBlog ? "is-blog" : ""}" data-type="${x.type}">
      <a class="row-link" href="#/p/${x.slug}">
        ${thumb}
        <div>
          ${kindTag(x.type)}
          <h3 class="row-title">${esc(x.title)}</h3>
          <p class="row-sum">${esc(x.summary)}</p>
        </div>
        <div class="row-meta"><time datetime="${x.date}">${shortDate(x.date)}</time><span>${extra}</span></div>
      </a>
    </li>`;
  }
  function cardHTML(x) {
    return `<li class="card ${x.type === "video" ? "is-video" : ""}" data-type="${x.type}">
      <a href="#/p/${x.slug}">
        <div class="thumb">${cover(x, x.type === "video" ? 0.5625 : 0.75)}${x.type === "video" && x.duration ? `<span class="play">${esc(x.duration)}</span>` : ""}</div>
        <div class="card-meta">${kindTag(x.type)}<time datetime="${x.date}">${shortDate(x.date)}</time></div>
        <h3 class="row-title">${esc(x.title)}</h3>
        <p class="row-sum">${esc(x.summary)}</p>
      </a>
    </li>`;
  }

  function mountCollection(host, opts) {
    const state = {
      type: opts.type || "all",
      tag: opts.tag || null,
      view: store.get("field-view", "list"),
      limit: 12,
    };
    const pool = () => ITEMS.filter((x) => (state.type === "all" || x.type === state.type));
    function tagsFor() {
      const m = new Map();
      pool().forEach((x) => x.tags.forEach((t) => m.set(t, (m.get(t) || 0) + 1)));
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    }
    function render() {
      const list = pool().filter((x) => !state.tag || x.tags.includes(state.tag));
      const shown = list.slice(0, state.limit);
      const typeChips = opts.showTypes
        ? `<div class="seg" role="group" aria-label="按类型筛选">${["all", ...ORDER].map((t) =>
            `<button class="chip" type="button" data-t="${t}" aria-pressed="${state.type === t}">${t === "all" ? "全部" : TYPES[t].name}<span class="n">${countOf(t)}</span></button>`).join("")}</div>`
        : "";
      const tags = tagsFor();
      host.innerHTML = `
        <div class="filters">
          ${typeChips}
          <div class="spacer"></div>
          <div class="view-toggle" role="group" aria-label="显示方式">
            <button type="button" data-v="list" aria-pressed="${state.view === "list"}">列表</button>
            <button type="button" data-v="grid" aria-pressed="${state.view === "grid"}">网格</button>
          </div>
          ${tags.length ? `<div class="tagline-row" role="group" aria-label="按标签筛选">${tags.map(([t, n]) =>
            `<button class="chip tag" type="button" data-tag="${esc(t)}" aria-pressed="${state.tag === t}">${esc(t)}<span class="n">${n}</span></button>`).join("")}</div>` : ""}
        </div>
        ${list.length
          ? (state.view === "grid" ? `<ul class="grid">${shown.map(cardHTML).join("")}</ul>` : `<ul class="stream">${shown.map(rowHTML).join("")}</ul>`)
          : `<div class="empty"><p>这里还没有内容${state.tag ? `带“${esc(state.tag)}”标签` : ""}。</p>${state.tag ? `<button class="btn btn-ghost" type="button" data-clear>清除标签筛选</button>` : `<p>在 content.js 里加一条，刷新就会出现。</p>`}</div>`}
        ${list.length > state.limit ? `<div class="empty"><button class="btn btn-ghost" type="button" data-more>再显示 ${Math.min(12, list.length - state.limit)} 条（共 ${list.length} 条）</button></div>` : ""}
      `;
    }
    host.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.t) { state.type = b.dataset.t; state.tag = null; state.limit = 12; }
      else if (b.dataset.v) { state.view = b.dataset.v; store.set("field-view", state.view); }
      else if (b.dataset.tag != null) { state.tag = state.tag === b.dataset.tag ? null : b.dataset.tag; state.limit = 12; }
      else if (b.hasAttribute("data-clear")) state.tag = null;
      else if (b.hasAttribute("data-more")) state.limit += 12;
      else return;
      const focusKey = b.dataset.t ? `[data-t="${b.dataset.t}"]` : b.dataset.v ? `[data-v="${b.dataset.v}"]` : b.dataset.tag != null ? `[data-tag="${CSS.escape(b.dataset.tag)}"]` : null;
      render();
      if (focusKey) $(focusKey, host)?.focus();
    });
    render();
    return { setType(t) { state.type = t; state.tag = null; render(); } };
  }

  /* ==========================================================================
     视图
     ========================================================================== */
  function viewHome() {
    const feat = ITEMS.find((x) => x.featured) || ITEMS.find((x) => x.type === "project");
    const latest = (t) => byType(t)[0]?.title || "还没有内容";
    main.innerHTML = `
      <section class="hero" aria-label="首页">
        <canvas class="field" aria-hidden="true"></canvas>
        <div class="hero-inner">
          <div>
            <h1 class="hero-name">${esc(SITE.name || "CARLOS")}<span class="latin">${esc(SITE.latin || "")}</span></h1>
            <p class="hero-line">${(SITE.tagline || []).map((l) => `<span>${esc(l)}</span>`).join("")}</p>
            <p class="hero-intro">${esc(SITE.intro || "")}</p>
            <div class="hero-actions">
              ${feat ? `<a class="btn btn-solid" href="#/p/${feat.slug}">看看我在做什么</a>` : ""}
              <a class="btn btn-ghost" href="#/about">关于我</a>
            </div>
          </div>
          <nav class="tian" aria-label="四块田：按类型浏览">
            ${ORDER.map((t, i) => `
              <a class="plot" data-type="${t}" data-dir="${i % 2 ? -1 : 1}" href="#/${TYPES[t].route}">
                <span class="plot-rows"></span>
                <span class="plot-label">${TYPES[t].name}</span>
                <span class="plot-count">${countOf(t)}</span>
                <span class="plot-latest">最近：${esc(latest(t))}</span>
              </a>`).join("")}
          </nav>
        </div>
        <span class="hero-cue">把鼠标放进田里试试</span>
      </section>

      ${feat ? `
      <section class="section wrap" aria-labelledby="h-feat">
        <div class="section-head"><h2 class="section-title" id="h-feat">正在耕种</h2><p class="section-note">最近投入最多时间的一件事</p></div>
        <article class="feature" data-type="${feat.type}">
          <a class="feature-cover" href="#/p/${feat.slug}" tabindex="-1" aria-hidden="true">${cover(feat, 0.75)}</a>
          <div class="feature-body">
            ${kindTag(feat.type)}
            <h3 class="feature-title"><a href="#/p/${feat.slug}">${esc(feat.title)}</a></h3>
            <p class="feature-sum">${esc(feat.summary)}</p>
            ${feat.type === "project" ? `<dl class="feature-facts">
              ${feat.role ? `<dt>角色</dt><dd>${esc(feat.role)}</dd>` : ""}
              ${feat.period ? `<dt>时间</dt><dd>${esc(feat.period)}</dd>` : ""}
              ${feat.stack?.length ? `<dt>技术</dt><dd>${feat.stack.map(esc).join("、")}</dd>` : ""}
            </dl>` : ""}
            <a class="btn btn-solid" href="#/p/${feat.slug}">阅读详情</a>
          </div>
        </article>
      </section>` : ""}

      <section class="section wrap" aria-labelledby="h-all">
        <div class="section-head"><h2 class="section-title" id="h-all">全部收成</h2><p class="section-note">共 ${ITEMS.length} 条，按时间排列</p></div>
        <div class="collection"></div>
      </section>
    `;
    const hero = $(".hero", main);
    field = new Field($(".field", main), hero);
    $$(".plot", main).forEach((p) => {
      const g = () => field && field.gust(Number(p.dataset.dir));
      p.addEventListener("pointerenter", g);
      p.addEventListener("focus", g);
    });
    mountCollection($(".collection", main), { showTypes: true });
    document.title = `${SITE.name || "CARLOS"}：项目、文章、视频与博客`;
  }

  function viewList(type, tag) {
    const meta = type ? TYPES[type] : null;
    main.innerHTML = `
      <div class="wrap">
        <header class="page-head" ${type ? `data-type="${type}"` : ""}>
          <div class="page-mark" data-q="${meta ? meta.q : 0}" aria-hidden="true" style="${type ? "" : "--c:var(--ink-3)"}"><i></i></div>
          <div>
            <h1 class="page-title">${meta ? meta.name : `#${esc(tag)}`}</h1>
            <p class="page-desc">${meta ? meta.desc : `所有带“${esc(tag)}”标签的内容。`}</p>
          </div>
        </header>
        <div class="collection"></div>
      </div>`;
    mountCollection($(".collection", main), { type: type || "all", tag, showTypes: !type });
    document.title = `${meta ? meta.name : "#" + tag} · ${SITE.name || "CARLOS"}`;
  }

  function videoEmbed(url) {
    if (!url) return null;
    let m;
    if ((m = url.match(/bilibili\.com\/video\/(BV[\w]+)/i)))
      return { kind: "bili", src: `https://player.bilibili.com/player.html?bvid=${m[1]}&autoplay=0&high_quality=1&danmaku=0` };
    if ((m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/)))
      return { kind: "yt", src: `https://www.youtube-nocookie.com/embed/${m[1]}` };
    if (/\.(mp4|webm|ogg|mov|m4v)(\?|$)/i.test(url)) return { kind: "file", src: url };
    return { kind: "iframe", src: url };
  }

  function viewDetail(slug) {
    const x = BY_SLUG.get(slug);
    if (!x) return viewMissing();
    const { html, heads } = markdown(x.body);
    const sib = byType(x.type);
    const idx = sib.indexOf(x);
    const newer = sib[idx - 1], older = sib[idx + 1];
    const related = ITEMS.filter((y) => y !== x && y.tags.some((t) => x.tags.includes(t))).slice(0, 3);
    const showToc = (x.type === "article" || x.type === "project") && heads.length >= 3;
    const meta = TYPES[x.type];

    let top = "";
    if (x.type === "video") {
      const emb = videoEmbed(x.video);
      top = `<div class="player">${
        !emb ? `<div class="player-empty">${cover(x, 0.5625)}<div><strong>视频还没上传</strong>在 <code>content.js</code> 里给这一条填上 <code>video</code> 地址，这里就会出现播放器。支持 B 站、YouTube 和 mp4 直链。</div></div>`
        : emb.kind === "file" ? `<video src="${esc(emb.src)}" controls playsinline preload="metadata"></video>`
        : `<iframe src="${esc(emb.src)}" title="${esc(x.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`
      }</div>`;
    } else if (x.type !== "blog") {
      top = `<div class="d-cover">${cover(x, 0.38)}</div>`;
    }

    const projectFacts = x.type === "project" ? `
      <dl class="facts">
        ${x.role ? `<div><dt>角色</dt><dd>${esc(x.role)}</dd></div>` : ""}
        ${x.period ? `<div><dt>时间</dt><dd>${esc(x.period)}</dd></div>` : ""}
        ${x.stack?.length ? `<div><dt>技术</dt><dd class="stack">${x.stack.map((s) => `<span>${esc(s)}</span>`).join("")}</dd></div>` : ""}
      </dl>
      ${x.links?.length ? `<div class="links">${x.links.map((l, i) => `<a class="btn ${i ? "btn-ghost" : "btn-solid"}" href="${esc(l.url)}" ${/^https?:/.test(l.url) ? 'target="_blank" rel="noopener"' : ""}>${esc(l.label)}</a>`).join("")}</div>` : ""}
      <div style="height:40px"></div>` : "";

    const chapters = x.type === "video" && x.chapters?.length ? `
      <h2 id="s-ch" style="font-family:var(--serif);font-size:var(--t-xl);margin:0 0 8px">章节</h2>
      <ul class="chapters">${x.chapters.map((c) => `<li><button type="button" data-sec="${toSec(c.t)}" ${x.video ? "" : "disabled"}><span class="t">${esc(c.t)}</span><span>${esc(c.label)}</span></button></li>`).join("")}</ul>
      <div style="height:40px"></div>` : "";

    main.innerHTML = `
      <article class="detail wrap" data-type="${x.type}">
        <nav class="crumbs" aria-label="位置"><a href="#/">首页</a><span aria-hidden="true">/</span><a href="#/${meta.route}">${meta.name}</a></nav>
        <header class="d-head">
          ${kindTag(x.type)}
          <h1 class="d-title">${esc(x.title)}</h1>
          <p class="d-sum">${esc(x.summary)}</p>
          <div class="d-meta">
            <time datetime="${x.date}">${fmtDate(x.date)}</time>
            ${x.type === "video" ? (x.duration ? `<span>时长 ${esc(x.duration)}</span>` : "") : `<span>约 ${readMinutes(x.body)} 分钟读完</span>`}
            ${x.tags.length ? `<span class="tags">${x.tags.map((t) => `<a class="chip tag" href="${tagHref(t)}">${esc(t)}</a>`).join("")}</span>` : ""}
            <button class="copy-link" type="button">复制链接</button>
          </div>
        </header>
        ${top}
        <div class="d-layout ${showToc ? "" : "no-toc"}">
          ${showToc ? `<aside class="toc" aria-label="本文目录"><p class="toc-title">本文目录</p><ol>${heads.map((h) => `<li><a href="#${h.id}" data-id="${h.id}" class="${h.lvl === 3 ? "sub" : ""}">${esc(h.text)}</a></li>`).join("")}</ol></aside>` : ""}
          <div>
            ${projectFacts}
            ${chapters}
            <div class="prose">${html}</div>
            ${newer || older ? `<nav class="pager" aria-label="同类内容">
              ${older ? `<a href="#/p/${older.slug}"><small>更早的${meta.name}</small><span>${esc(older.title)}</span></a>` : "<span></span>"}
              ${newer ? `<a href="#/p/${newer.slug}"><small>更新的${meta.name}</small><span>${esc(newer.title)}</span></a>` : ""}
            </nav>` : ""}
          </div>
        </div>
        ${related.length ? `<section class="related" aria-labelledby="h-rel"><h2 id="h-rel">同一块地里的</h2><ul class="grid">${related.map(cardHTML).join("")}</ul></section>` : ""}
      </article>`;

    // 目录：点击平滑滚动 + 跟随高亮
    if (showToc) {
      const links = $$(".toc a", main);
      links.forEach((a) => a.addEventListener("click", (e) => {
        e.preventDefault();
        document.getElementById(a.dataset.id)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
      }));
      const io = new IntersectionObserver((ents) => {
        ents.forEach((en) => { if (en.isIntersecting) links.forEach((l) => l.classList.toggle("on", l.dataset.id === en.target.id)); });
      }, { rootMargin: "-20% 0px -70% 0px" });
      heads.forEach((h) => { const el = document.getElementById(h.id); if (el) io.observe(el); });
      cleanup.push(() => io.disconnect());
    }
    // 视频章节
    const vid = $("video", main);
    const ifr = $(".player iframe", main);
    $$(".chapters button", main).forEach((b) => b.addEventListener("click", () => {
      const s = Number(b.dataset.sec);
      if (vid) { vid.currentTime = s; vid.play().catch(() => {}); }
      else if (ifr) {
        const u = new URL(ifr.src);
        if (u.hostname.includes("bilibili")) u.searchParams.set("t", s); else { u.searchParams.set("start", s); u.searchParams.set("autoplay", "1"); }
        ifr.src = u.toString();
      }
    }));
    if (vid && x.chapters?.length) {
      const secs = x.chapters.map((c) => toSec(c.t));
      const btns = $$(".chapters button", main);
      vid.addEventListener("timeupdate", () => {
        let k = 0; secs.forEach((s, i) => { if (vid.currentTime >= s) k = i; });
        btns.forEach((b, i) => b.classList.toggle("on", i === k));
      });
    }
    $(".copy-link", main).addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(location.href); toast("链接已复制"); }
      catch (e) { toast("复制失败，请手动复制地址栏"); }
    });
    progressOn = x.type === "article" || x.type === "blog" || x.type === "project";
    document.title = `${x.title} · ${SITE.name || "CARLOS"}`;
  }

  function viewAbout() {
    const { html } = markdown(SITE.about);
    main.innerHTML = `
      <div class="wrap">
        <section class="about">
          <div>
            <h1 class="about-big">你好，<br />我是${esc(SITE.name || "")}。</h1>
            <div class="stats">${ORDER.map((t) => `<a href="#/${TYPES[t].route}" data-type="${t}"><b>${countOf(t)}</b><small>${TYPES[t].name}</small></a>`).join("")}</div>
          </div>
          <div>
            <div class="prose">${html}</div>
            <ul class="contact">${(SITE.contact || []).map((c) => `<li><span>${esc(c.label)}</span><a href="${esc(c.url)}" ${/^https?:/.test(c.url) ? 'target="_blank" rel="noopener"' : ""}>${esc(c.text || c.url)}</a></li>`).join("")}</ul>
          </div>
        </section>
      </div>`;
    document.title = `关于 · ${SITE.name || "CARLOS"}`;
  }

  function viewMissing() {
    main.innerHTML = `<div class="wrap"><div class="empty" style="padding:120px 0"><h1 class="page-title" style="margin-bottom:16px">这块地还空着</h1><p>找不到这个页面，可能链接写错了，或者内容已经移走。</p><a class="btn btn-solid" href="#/">回到首页</a></div></div>`;
    document.title = `找不到页面 · ${SITE.name || "CARLOS"}`;
  }

  /* ==========================================================================
     路由
     ========================================================================== */
  let cleanup = [];
  let progressOn = false;
  function route() {
    const h = decodeURIComponent(location.hash.replace(/^#/, ""));
    // 正文里的锚点（#s-1 之类）不当作路由
    if (h && !h.startsWith("/")) {
      const el = document.getElementById(h);
      if (el) { el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); return; }
    }
    cleanup.forEach((f) => f()); cleanup = [];
    if (field) { field.destroy(); field = null; }
    progressOn = false;
    coverSeq = 0;
    const parts = h.split("/").filter(Boolean);
    let nav = "";
    if (!parts.length) viewHome();
    else if (parts[0] === "p" && parts[1]) { viewDetail(parts[1]); nav = TYPES[BY_SLUG.get(parts[1])?.type]?.route || ""; }
    else if (parts[0] === "tag" && parts[1]) viewList(null, parts.slice(1).join("/"));
    else if (parts[0] === "about") { viewAbout(); nav = "about"; }
    else if (ROUTE_TO_TYPE[parts[0]]) { viewList(ROUTE_TO_TYPE[parts[0]]); nav = parts[0]; }
    else viewMissing();

    $$(".bar-nav a").forEach((a) => (a.dataset.nav === nav ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    scrollTo(0, 0);
    main.classList.remove("enter"); void main.offsetWidth; main.classList.add("enter");
    if (parts.length) main.focus({ preventScroll: true });
    onScroll();
  }

  /* ==========================================================================
     搜索面板
     ========================================================================== */
  const INDEX = ITEMS.map((x) => ({ x, t: x.title.toLowerCase(), s: x.summary.toLowerCase(), g: x.tags.join(" ").toLowerCase(), b: plain(x.body).toLowerCase() }));
  const JUMPS = [
    ...ORDER.map((t) => ({ title: `浏览全部${TYPES[t].name}`, href: `#/${TYPES[t].route}`, type: t, sub: `${countOf(t)} 条` })),
    { title: "关于我", href: "#/about", sub: "简介与联系方式" },
  ];
  const pal = $(".palette"), palInput = $(".palette input"), palList = $(".palette-results");
  let palSel = 0, palItems = [], palReturn = null;

  function highlight(text, terms) {
    let out = esc(text);
    terms.forEach((t) => { if (!t) return; const re = new RegExp(esc(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"); out = out.replace(re, (m) => `<mark>${m}</mark>`); });
    return out;
  }
  function search(q) {
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return null;
    return INDEX.map((r) => {
      let score = 0;
      for (const t of terms) {
        const s = (r.t.includes(t) ? 10 : 0) + (r.g.includes(t) ? 6 : 0) + (r.s.includes(t) ? 4 : 0) + (r.b.includes(t) ? 1 : 0);
        if (!s) return null;
        score += s;
      }
      return { r, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).map((o) => o.r.x);
  }
  function renderPalette() {
    const q = palInput.value;
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const res = search(q);
    let html = "";
    palItems = [];
    const item = (href, title, sub, type) => {
      const i = palItems.length; palItems.push(href);
      return `<li><a href="${href}" role="option" id="po-${i}" aria-selected="${i === palSel}" data-i="${i}"><span class="pt">${title}</span><span class="ps">${sub}</span>${type ? `<span class="pk">${kindTag(type)}</span>` : ""}</a></li>`;
    };
    if (!res) {
      html += `<li class="group">最近</li>` + ITEMS.slice(0, 5).map((x) => item(`#/p/${x.slug}`, esc(x.title), esc(x.summary), x.type)).join("");
      html += `<li class="group">跳转</li>` + JUMPS.map((j) => item(j.href, esc(j.title), esc(j.sub), j.type)).join("");
    } else if (!res.length) {
      html = `<li class="none">没有找到“${esc(q)}”。换个关键词，或者试试标签名。</li>`;
    } else {
      html += `<li class="group">找到 ${res.length} 条</li>` + res.slice(0, 20).map((x) => item(`#/p/${x.slug}`, highlight(x.title, terms), highlight(x.summary, terms), x.type)).join("");
    }
    palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
    palList.innerHTML = html;
    palInput.setAttribute("aria-activedescendant", palItems.length ? `po-${palSel}` : "");
  }
  function moveSel(d) {
    if (!palItems.length) return;
    palSel = (palSel + d + palItems.length) % palItems.length;
    $$("a[role=option]", palList).forEach((a) => a.setAttribute("aria-selected", Number(a.dataset.i) === palSel));
    $(`#po-${palSel}`)?.scrollIntoView({ block: "nearest" });
    palInput.setAttribute("aria-activedescendant", `po-${palSel}`);
  }
  function openPalette() {
    palReturn = document.activeElement;
    pal.hidden = false; palInput.value = ""; palSel = 0; renderPalette();
    requestAnimationFrame(() => palInput.focus());
    document.body.style.overflow = "hidden";
  }
  function closePalette() {
    pal.hidden = true; document.body.style.overflow = "";
    if (palReturn && palReturn.focus) palReturn.focus();
  }
  palInput.addEventListener("input", () => { palSel = 0; renderPalette(); });
  palInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); moveSel(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveSel(-1); }
    else if (e.key === "Enter") { e.preventDefault(); if (palItems[palSel]) { location.hash = palItems[palSel]; closePalette(); } }
    else if (e.key === "Tab") { e.preventDefault(); moveSel(e.shiftKey ? -1 : 1); }
  });
  pal.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) closePalette();
    if (e.target.closest("a[role=option]")) closePalette();
  });
  palList.addEventListener("mousemove", (e) => {
    const a = e.target.closest("a[role=option]");
    if (a && Number(a.dataset.i) !== palSel) { palSel = Number(a.dataset.i); moveSel(0); }
  });
  $(".search-trigger").addEventListener("click", openPalette);
  addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); pal.hidden ? openPalette() : closePalette(); }
    else if (e.key === "/" && !typing && pal.hidden) { e.preventDefault(); openPalette(); }
    else if (e.key === "Escape" && !pal.hidden) { e.preventDefault(); closePalette(); }
  });

  /* ==========================================================================
     主题、滚动、页脚
     ========================================================================== */
  $(".theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "night" ? "day" : "night";
    document.documentElement.dataset.theme = next;
    store.set("field-theme", next);
    $('meta[name="theme-color"]').setAttribute("content", next === "night" ? "#121D17" : "#EEF1EA");
    toast(next === "night" ? "夜晚的田野" : "白天的田野");
    if (field) requestAnimationFrame(() => field.readColors());
  });

  const bar = $(".bar"), prog = $(".progress span");
  function onScroll() {
    bar.classList.toggle("scrolled", scrollY > 8);
    if (progressOn) {
      const prose = $(".prose", main);
      if (prose) {
        const r = prose.getBoundingClientRect();
        const total = r.height - innerHeight * 0.6;
        const p = Math.min(1, Math.max(0, (-r.top + innerHeight * 0.3) / Math.max(1, total)));
        prog.style.width = (p * 100).toFixed(2) + "%";
        return;
      }
    }
    prog.style.width = "0";
  }
  addEventListener("scroll", onScroll, { passive: true });

  $(".brand-name").textContent = SITE.name || "CARLOS";
  $(".foot-inner").innerHTML = `
    <span>© ${new Date().getFullYear()} ${esc(SITE.name || "")}，在自己的田里慢慢种。</span>
    <nav aria-label="页脚">
      ${ORDER.map((t) => `<a href="#/${TYPES[t].route}">${TYPES[t].name}</a>`).join("")}
      <a href="#/about">关于</a>
      <a href="#" data-top>回到顶部</a>
    </nav>`;
  $(".foot-inner [data-top]").addEventListener("click", (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }); });

  addEventListener("hashchange", route);
  route();
})();
