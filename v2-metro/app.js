/* ==========================================================================
   线路图版 · 程序
   不需要改动这个文件。内容请编辑 content.js。
   ========================================================================== */
(function () {
  "use strict";

  const SITE = window.SITE || {};
  const ITEMS = (window.CONTENT || [])
    .filter((x) => x && x.slug && x.type)
    .map((x) => ({ tags: [], body: "", summary: "", ...x }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const ASC = ITEMS.slice().reverse();
  const BY_SLUG = new Map(ITEMS.map((x) => [x.slug, x]));

  const LINES = {
    project: { no: 1, name: "项目", route: "projects", desc: "做过的东西。有的在运营，有的还在建设。" },
    article: { no: 2, name: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
    video: { no: 3, name: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
    blog: { no: 4, name: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
  };
  const ORDER = ["project", "article", "video", "blog"];
  const ROUTE_TO_TYPE = Object.fromEntries(ORDER.map((t) => [LINES[t].route, t]));

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const main = $("#main");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SITE_NAME = SITE.name || "线路图";

  /* ---------- 小工具 ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } },
  };
  const pd = (d) => { const [y, m, day] = String(d).split("-").map(Number); return { y, m, d: day }; };
  const two = (n) => String(n).padStart(2, "0");
  const shortDate = (d) => { const p = pd(d); return `${p.y}.${two(p.m)}.${two(p.d)}`; };
  const monthDay = (d) => { const p = pd(d); return `${two(p.m)}.${two(p.d)}`; };
  const fmtDate = (d) => { const p = pd(d); return `${p.y} 年 ${p.m} 月 ${p.d} 日`; };
  function readMinutes(text) {
    const cjk = (String(text).match(/[一-鿿]/g) || []).length;
    const words = (String(text).replace(/[一-鿿]/g, " ").match(/[A-Za-z0-9]+/g) || []).length;
    return Math.max(1, Math.round(cjk / 400 + words / 220));
  }
  const toSec = (t) => String(t).split(":").reduce((a, b) => a * 60 + Number(b), 0);
  const badge = (t) => `<span class="line-badge" data-type="${t}"><b>${LINES[t].no}</b>${LINES[t].name}</span>`;
  const tagHref = (t) => `#/tag/${encodeURIComponent(t)}`;
  const isSoon = (x) => x.type === "video" && !x.video;
  function status(x) {
    if (x.type === "project") return { text: x.period || "运营中", cls: "go" };
    if (x.type === "video") return x.video ? { text: "可播放", cls: "go" } : { text: "即将开通", cls: "soon" };
    return { text: `约 ${readMinutes(x.body)} 分钟`, cls: "" };
  }
  const shortName = (t) => { const s = String(t).split(/[：:]/)[0]; return s.length > 9 ? s.slice(0, 8) + "…" : s; };
  let toastTimer;
  function toast(msg) {
    const el = $(".toast"); el.textContent = msg; el.classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 1800);
  }

  /* ---------- Markdown（够用的子集） ---------- */
  function inline(s) {
    let out = esc(s); const codes = [];
    out = out.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
    out = out
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy" />')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ""}>${t}</a>`)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
    return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
  }
  function markdown(src) {
    const lines = String(src || "").replace(/\r/g, "").replace(/^\n+|\s+$/g, "").split("\n");
    const html = [], heads = []; let i = 0, para = [];
    const flush = () => { if (para.length) { html.push(`<p>${inline(para.join(""))}</p>`); para = []; } };
    while (i < lines.length) {
      const line = lines[i]; let m;
      if ((m = line.match(/^```\s*(\S*)/))) {
        flush(); const lang = m[1], buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++; html.push(`<pre>${lang ? `<span class="lang">${esc(lang)}</span>` : ""}<code>${esc(buf.join("\n"))}</code></pre>`); continue;
      }
      if ((m = line.match(/^(#{1,4})\s+(.*)/))) {
        flush(); const lvl = Math.min(Math.max(m[1].length, 2), 4); const id = "s-" + (heads.length + 1);
        if (lvl <= 3) heads.push({ id, text: m[2].replace(/[*`]/g, ""), lvl });
        html.push(`<h${lvl} id="${id}">${inline(m[2])}</h${lvl}>`); i++; continue;
      }
      if (/^(-{3,}|\*{3,})\s*$/.test(line)) { flush(); html.push("<hr />"); i++; continue; }
      if (/^>\s?/.test(line)) {
        flush(); const buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
        html.push(`<blockquote>${buf.join("\n").split(/\n\s*\n/).map((p) => `<p>${inline(p.replace(/\n/g, ""))}</p>`).join("")}</blockquote>`); continue;
      }
      if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
        flush(); const ordered = /^\s*\d+\./.test(line), buf = [];
        while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ""));
        const tag = ordered ? "ol" : "ul"; html.push(`<${tag}>${buf.map((b) => `<li>${inline(b)}</li>`).join("")}</${tag}>`); continue;
      }
      if (/^\|.*\|\s*$/.test(line) && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] || "")) {
        flush(); const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        const head = cells(line); i += 2; const rows = [];
        while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
        html.push(`<table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`); continue;
      }
      if (!line.trim()) { flush(); i++; continue; }
      para.push(line.trim()); i++;
    }
    flush(); return { html: html.join("\n"), heads };
  }
  const plain = (md) => String(md || "").replace(/```[\s\S]*?```/g, " ").replace(/[#>*`|\[\]()!-]/g, " ").replace(/\s+/g, " ");

  /* ==========================================================================
     线路图
     ========================================================================== */
  function buildMap() {
    const narrow = innerWidth < 760;
    const colW = narrow ? 96 : 120, gap = narrow ? 88 : 96, top = 118, bundle = 7, ox = 64;
    const oy = top + 1.5 * gap;
    const x0 = ox + 1.5 * gap + bundle * 2 + 80;
    const lastX = x0 + Math.max(0, ASC.length - 1) * colW;
    const endX = lastX + 70, dashEnd = endX + 90;
    const axisY = top + 3 * gap + 70;
    const W = dashEnd + 170, H = axisY + 44;
    const laneY = (i) => top + i * gap;

    let s = `<svg class="map ${reduceMotion ? "" : "draw"}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="作品线路图，从左到右按时间排列">`;

    // 竖向细网格：每月一条
    let lastMonth = "";
    const ticks = [];
    ASC.forEach((x, k) => {
      const p = pd(x.date), key = `${p.y}-${p.m}`;
      if (key !== lastMonth) { ticks.push({ x: x0 + k * colW, p, newYear: !lastMonth || pd(ASC[k - 1].date).y !== p.y }); lastMonth = key; }
    });
    ticks.forEach((t) => { s += `<line class="grid-line" x1="${t.x - colW / 2}" y1="${top - 96}" x2="${t.x - colW / 2}" y2="${axisY - 20}"/>`; });

    // 线路
    ORDER.forEach((t, i) => {
      const ty = oy + (i - 1.5) * bundle, ly = laneY(i);
      const bend = Math.abs(ly - ty);
      s += `<g class="lane" data-type="${t}" data-lane="${t}">
        <path class="ln" data-line="${t}" pathLength="1" style="--d:${(i * 0.12).toFixed(2)}s" d="M 20 ${ty} H ${ox} L ${ox + bend} ${ly} H ${endX}"/>
        <path class="ln-future" data-line="${t}" d="M ${endX + 14} ${ly} H ${dashEnd}"/>
        <path class="ln-cap" data-line="${t}" d="M ${dashEnd + 10} ${ly - 9} V ${ly + 9}"/>
      </g>`;
    });

    // 起点
    const capH = bundle * 3 + 26;
    s += `<g class="origin">
      <rect x="${32}" y="${oy - capH / 2}" width="22" height="${capH}" rx="11"/>
      <text class="label-md" x="43" y="${oy - capH / 2 - 14}" text-anchor="middle">起点</text>
      <text class="label-sm" x="20" y="${oy + capH / 2 + 24}">${esc(SITE.origin || "")}</text>
    </g>`;

    // 终点
    s += `<g class="terminus">
      <text class="label-sm" x="${dashEnd + 34}" y="${oy - 14}">下一站</text>
      <text class="label-lg" x="${dashEnd + 34}" y="${oy + 16}">还在规划</text>
    </g>`;

    // 时间轴
    s += `<g class="axis"><line x1="${x0 - colW / 2}" y1="${axisY - 20}" x2="${endX}" y2="${axisY - 20}"/>`;
    ticks.forEach((t) => {
      s += `<line x1="${t.x - colW / 2}" y1="${axisY - 26}" x2="${t.x - colW / 2}" y2="${axisY - 14}"/>`;
      s += `<text x="${t.x - colW / 2 + 6}" y="${axisY + 4}"${t.newYear ? ' class="yr"' : ""}>${t.newYear ? `${t.p.y}.` : ""}${two(t.p.m)}</text>`;
    });
    s += `</g>`;

    // 站点
    const latest = ASC[ASC.length - 1];
    ASC.forEach((x, k) => {
      const li = ORDER.indexOf(x.type), cx = x0 + k * colW, cy = laneY(li);
      const d = reduceMotion ? 0 : (0.35 + ((cx - ox) / (endX - ox)) * 1.25 + li * 0.12).toFixed(2);
      s += `<a class="st ${isSoon(x) ? "soon" : ""}" href="#/p/${x.slug}" data-slug="${x.slug}" data-type="${x.type}" data-x="${cx}" data-y="${cy}" style="--d:${d}s" aria-label="${esc(LINES[x.type].name)}：${esc(x.title)}，${fmtDate(x.date)}">
        <circle class="hit" cx="${cx}" cy="${cy}" r="22"/>
        <circle class="halo" cx="${cx}" cy="${cy}" r="18"/>
        <circle class="ring" cx="${cx}" cy="${cy}" r="15"/>
        <circle class="dot" cx="${cx}" cy="${cy}" r="8.5"/>
        <text class="name" x="${cx + 4}" y="${cy - 18}" transform="rotate(-38 ${cx + 4} ${cy - 18})">${esc(shortName(x.title))}</text>
      </a>`;
      if (x === latest) {
        s += `<g class="here" data-slug="${x.slug}" style="--d:${d}s" aria-hidden="true">
          <circle class="pulse" cx="${cx}" cy="${cy}" r="10"/>
          <path d="M ${cx - 6} ${cy + 22} L ${cx} ${cy + 15} L ${cx + 6} ${cy + 22} Z"/>
          <rect x="${cx - 36}" y="${cy + 22}" width="72" height="24" rx="4"/>
          <text x="${cx}" y="${cy + 38.5}" text-anchor="middle">最新一站</text>
        </g>`;
      }
    });
    s += `</svg>`;
    return { svg: s, W };
  }

  function mountMap(shell, filters) {
    shell.innerHTML = `
      <span class="map-hint">拖动或横向滚动查看全部站点</span>
      <div class="map-nav"><button type="button" data-go="start">回到起点</button><button type="button" data-go="end">最新一站</button></div>
      <div class="map-scroll" tabindex="0" aria-label="线路图，可横向滚动"></div>`;
    const scroller = $(".map-scroll", shell);
    const card = document.createElement("div");
    card.className = "card"; card.setAttribute("aria-hidden", "true");

    function draw() {
      const { svg } = buildMap();
      scroller.innerHTML = svg;
      scroller.appendChild(card);
      apply();
      const last = $(".here", scroller)?.previousElementSibling || $$(".st", scroller).pop();
      const lx = last ? Number(last.dataset.x) : scroller.scrollWidth;
      scroller.scrollLeft = Math.max(0, lx - scroller.clientWidth * 0.62);
    }
    function apply() {
      const { lines, tag } = filters.state;
      $$(".st", scroller).forEach((el) => {
        const x = BY_SLUG.get(el.dataset.slug);
        const off = !lines.has(x.type) || (tag && !x.tags.includes(tag));
        el.classList.toggle("dim", off);
        el.classList.toggle("hl", !!tag && !off);
        el.setAttribute("tabindex", off ? "-1" : "0");
      });
      const here = $(".here", scroller);
      if (here) here.classList.toggle("dim", !!$(`.st[data-slug="${here.dataset.slug}"].dim`, scroller));
      $$("[data-lane]", scroller).forEach((el) => el.classList.toggle("dim", !lines.has(el.dataset.lane)));
    }
    function showCard(el) {
      const x = BY_SLUG.get(el.dataset.slug); if (!x) return;
      const st = status(x);
      card.dataset.type = x.type;
      card.innerHTML = `<div class="card-band"></div><div class="card-body">
        <div class="card-top">${badge(x.type)}<span class="card-date">${shortDate(x.date)}</span></div>
        <h3>${esc(x.title)}</h3><p>${esc(x.summary)}</p>
        <div class="card-foot">${esc(st.text)}${x.tags.length ? `　#${x.tags.map(esc).join("　#")}` : ""}</div></div>`;
      const cx = Number(el.dataset.x), cy = Number(el.dataset.y);
      const w = 280; let left = cx + 24;
      if (left + w > scroller.scrollWidth - 8) left = cx - w - 24;
      card.style.left = left + "px";
      card.style.top = Math.max(8, cy - 40) + "px";
      card.classList.add("on");
    }
    const hide = () => card.classList.remove("on");
    scroller.addEventListener("pointerover", (e) => { const st = e.target.closest(".st"); if (st) showCard(st); });
    scroller.addEventListener("pointerout", (e) => { if (e.target.closest(".st") && !e.relatedTarget?.closest?.(".st")) hide(); });
    scroller.addEventListener("focusin", (e) => { const st = e.target.closest(".st"); if (st) showCard(st); });
    scroller.addEventListener("focusout", hide);

    // 拖动滚动
    let drag = null;
    scroller.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      drag = { x: e.clientX, left: scroller.scrollLeft, moved: false };
    });
    addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 4) { drag.moved = true; scroller.classList.add("dragging"); hide(); }
      scroller.scrollLeft = drag.left - dx;
    });
    addEventListener("pointerup", () => {
      if (drag?.moved) { const stop = (ev) => { ev.preventDefault(); ev.stopPropagation(); }; scroller.addEventListener("click", stop, { capture: true, once: true }); setTimeout(() => scroller.removeEventListener("click", stop, { capture: true }), 0); }
      drag = null; scroller.classList.remove("dragging");
    });
    // 竖向滚轮在图上时转为横向（只在还能横向滚动时）
    scroller.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = scroller.scrollWidth - scroller.clientWidth;
      const next = scroller.scrollLeft + e.deltaY;
      if ((e.deltaY < 0 && scroller.scrollLeft > 0) || (e.deltaY > 0 && scroller.scrollLeft < max)) {
        e.preventDefault(); scroller.scrollLeft = Math.max(0, Math.min(max, next));
      }
    }, { passive: false });
    $(".map-nav", shell).addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const lastSt = $$(".st", scroller).pop();
      scroller.scrollTo({ left: b.dataset.go === "start" ? 0 : Math.max(0, Number(lastSt?.dataset.x || 0) - scroller.clientWidth * 0.62), behavior: reduceMotion ? "auto" : "smooth" });
    });

    let lastNarrow = innerWidth < 760;
    const onResize = () => { const n = innerWidth < 760; if (n !== lastNarrow) { lastNarrow = n; draw(); } };
    addEventListener("resize", onResize);
    cleanup.push(() => removeEventListener("resize", onResize));
    draw();
    return { apply };
  }

  /* ==========================================================================
     时刻表
     ========================================================================== */
  function boardRow(x) {
    const st = status(x);
    return `<li><a class="board-row" href="#/p/${x.slug}" data-type="${x.type}">
      <span class="board-row-top"><span class="board-date">${shortDate(x.date)}</span>${badge(x.type)}</span>
      <span><span class="board-title">${esc(x.title)}</span><span class="board-sum">${esc(x.summary)}</span></span>
      <span class="board-status ${st.cls}">${esc(st.text)}</span>
    </a></li>`;
  }
  function mountBoard(host, filters) {
    let limit = 10;
    function render() {
      const { lines, tag } = filters.state;
      const list = ITEMS.filter((x) => lines.has(x.type) && (!tag || x.tags.includes(tag)));
      const now = new Date();
      host.innerHTML = `
        <div class="board">
          <div class="board-head"><h2 id="h-board">时刻表</h2><span class="board-clock">${two(now.getHours())}:${two(now.getMinutes())}</span></div>
          <div class="board-cols" aria-hidden="true"><span>日期</span><span>线路</span><span>站名</span><span style="text-align:right">状态</span></div>
          ${list.length
            ? `<ul class="board-list">${list.slice(0, limit).map(boardRow).join("")}</ul>
               ${list.length > limit ? `<button class="board-more" type="button" data-more>再显示 ${Math.min(10, list.length - limit)} 班（共 ${list.length} 班）</button>` : ""}`
            : `<div class="board-empty">当前筛选下没有站点。<br /><button type="button" data-reset>恢复全部线路</button></div>`}
        </div>`;
    }
    host.addEventListener("click", (e) => {
      if (e.target.closest("[data-more]")) { limit += 10; render(); }
      if (e.target.closest("[data-reset]")) filters.reset();
    });
    const clock = setInterval(() => { const c = $(".board-clock", host); if (c) { const n = new Date(); c.textContent = `${two(n.getHours())}:${two(n.getMinutes())}`; } }, 15000);
    cleanup.push(() => clearInterval(clock));
    render();
    return { render };
  }

  /* ==========================================================================
     视图
     ========================================================================== */
  function viewHome() {
    const tags = new Map();
    ITEMS.forEach((x) => x.tags.forEach((t) => tags.set(t, (tags.get(t) || 0) + 1)));
    const topTags = [...tags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    main.innerHTML = `
      <section class="wrap intro">
        <h1>${esc(SITE.headline || "每一件作品，都是一站。")}</h1>
        <p>${esc(SITE.subline || "")}</p>
        <div class="controls">
          <div class="controls-group" role="group" aria-label="显示线路">
            ${ORDER.map((t) => `<button class="toggle" type="button" data-type="${t}" data-line="${t}" aria-pressed="true"><b>${LINES[t].no}</b>${LINES[t].name}<span class="n">${ITEMS.filter((x) => x.type === t).length}</span></button>`).join("")}
          </div>
          ${topTags.length ? `<div class="controls-group" role="group" aria-label="按标签换乘">
            <span class="controls-label">换乘</span>
            ${topTags.map(([t, n]) => `<button class="chip" type="button" data-tag="${esc(t)}" aria-pressed="false">#${esc(t)}<span class="n">${n}</span></button>`).join("")}
          </div>` : ""}
        </div>
      </section>
      <section class="map-shell" aria-label="线路图"></section>
      <section class="wrap board-section board-host" aria-labelledby="h-board"></section>
    `;
    const filters = {
      state: { lines: new Set(ORDER), tag: null },
      sync() {
        $$(".toggle", main).forEach((b) => b.setAttribute("aria-pressed", this.state.lines.has(b.dataset.line)));
        $$(".chip", main).forEach((b) => b.setAttribute("aria-pressed", this.state.tag === b.dataset.tag));
        map.apply(); board.render();
      },
      reset() { this.state.lines = new Set(ORDER); this.state.tag = null; this.sync(); },
    };
    const map = mountMap($(".map-shell", main), filters);
    const board = mountBoard($(".board-host", main), filters);
    $(".controls", main).addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const st = filters.state;
      if (b.dataset.line) {
        if (st.lines.has(b.dataset.line)) { if (st.lines.size > 1) st.lines.delete(b.dataset.line); else return toast("至少保留一条线路"); }
        else st.lines.add(b.dataset.line);
      } else if (b.dataset.tag != null) st.tag = st.tag === b.dataset.tag ? null : b.dataset.tag;
      filters.sync();
    });
    document.title = `${SITE_NAME}：项目、文章、视频与博客`;
  }

  function stripItem(x) {
    const st = status(x);
    return `<li data-type="${x.type}">
      <span class="strip-date">${shortDate(x.date)}</span>
      <span class="strip-dot ${isSoon(x) ? "soon" : ""}" aria-hidden="true"></span>
      <a class="strip-body" href="#/p/${x.slug}">
        ${badge(x.type)}
        <h2>${esc(x.title)}</h2>
        <p>${esc(x.summary)}</p>
        <div class="meta"><span class="d">${shortDate(x.date)}</span><span>${esc(st.text)}</span>${x.tags.length ? `<span>#${x.tags.map(esc).join("　#")}</span>` : ""}</div>
      </a>
    </li>`;
  }

  function viewLine(type) {
    const L = LINES[type];
    const list = ITEMS.filter((x) => x.type === type);
    main.innerHTML = `
      <div class="wrap">
        <header class="line-head" data-type="${type}">
          <span class="line-roundel" aria-hidden="true">${L.no}</span>
          <div>
            <h1>${L.no} 号线：${L.name}</h1>
            <p>${L.desc}</p>
            <div class="line-meta">共 ${list.length} 站${list.length ? `，最新一站在 ${shortDate(list[0].date)}` : ""}</div>
          </div>
        </header>
        ${list.length ? `<ol class="strip" data-type="${type}">${list.map(stripItem).join("")}</ol>`
          : `<div class="missing" style="padding:48px 0"><p>这条线路还没有站点。在 content.js 里加一条 type 为 "${type}" 的内容就会出现。</p></div>`}
      </div>`;
    document.title = `${L.no} 号线 ${L.name} · ${SITE_NAME}`;
  }

  function viewTag(tag) {
    const list = ITEMS.filter((x) => x.tags.includes(tag));
    main.innerHTML = `
      <div class="wrap">
        <header class="line-head">
          <span class="line-roundel tag" aria-hidden="true">换乘</span>
          <div>
            <h1>#${esc(tag)}</h1>
            <p>在这个标签上换乘，可以到达这些站。</p>
            <div class="line-meta">共 ${list.length} 站，跨 ${new Set(list.map((x) => x.type)).size} 条线路</div>
          </div>
        </header>
        ${list.length ? `<ol class="strip mixed">${list.map(stripItem).join("")}</ol>` : `<div class="missing" style="padding:48px 0"><p>没有带这个标签的内容。</p><a class="btn btn-solid" href="#/">回到线路图</a></div>`}
      </div>`;
    document.title = `#${tag} · ${SITE_NAME}`;
  }

  function videoEmbed(url) {
    if (!url) return null; let m;
    if ((m = url.match(/bilibili\.com\/video\/(BV[\w]+)/i))) return { kind: "bili", src: `https://player.bilibili.com/player.html?bvid=${m[1]}&autoplay=0&high_quality=1&danmaku=0` };
    if ((m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/))) return { kind: "yt", src: `https://www.youtube-nocookie.com/embed/${m[1]}` };
    if (/\.(mp4|webm|ogg|mov|m4v)(\?|$)/i.test(url)) return { kind: "file", src: url };
    return { kind: "iframe", src: url };
  }

  function viewDetail(slug) {
    const x = BY_SLUG.get(slug);
    if (!x) return viewMissing();
    const L = LINES[x.type];
    const { html, heads } = markdown(x.body);
    const line = ASC.filter((y) => y.type === x.type);
    const idx = line.indexOf(x);
    const next = line[idx + 1];

    // 车门显示屏：前两站、本站、后两站
    const win = [];
    for (let k = idx - 2; k <= idx + 2; k++) win.push({ k, item: line[k] });
    const cells = win.map(({ k, item }) => {
      const far = Math.abs(k - idx) === 2 ? " far" : "";
      if (!item) return k < 0
        ? `<span class="door-st end${far}"><i></i><span>${k === -1 ? "起点" : ""}</span></span>`
        : `<span class="door-st end${far}"><i></i><span>${k === line.length ? "还在规划" : ""}</span></span>`;
      if (k === idx) return `<span class="door-st now"><i></i><span>本站：${esc(shortName(item.title))}</span></span>`;
      return `<a class="door-st${k < idx ? " passed" : ""}${far}" href="#/p/${item.slug}"><i></i><span>${esc(shortName(item.title))}</span></a>`;
    }).join("");

    const related = ITEMS.filter((y) => y !== x && y.tags.some((t) => x.tags.includes(t))).slice(0, 3);
    const showToc = (x.type === "article" || x.type === "project") && heads.length >= 3;

    let top = "";
    if (x.type === "video") {
      const emb = videoEmbed(x.video);
      top = `<div class="player">${!emb
        ? `<div class="player-empty"><div><strong>即将开通</strong>在 <code>content.js</code> 里给这一条填上 <code>video</code> 地址，这里就会出现播放器。<br />支持 B 站、YouTube 和 mp4 直链。</div></div>`
        : emb.kind === "file" ? `<video src="${esc(emb.src)}" controls playsinline preload="metadata"></video>`
        : `<iframe src="${esc(emb.src)}" title="${esc(x.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`}</div>
        ${x.chapters?.length ? `<ul class="chapters" aria-label="章节">${x.chapters.map((c) => `<li><button type="button" data-sec="${toSec(c.t)}" ${x.video ? "" : "disabled"}><span class="t">${esc(c.t)}</span>${esc(c.label)}</button></li>`).join("")}</ul>` : ""}`;
    }
    if (x.type === "project") {
      top = `<dl class="facts">
        ${x.role ? `<div><dt>角色</dt><dd>${esc(x.role)}</dd></div>` : ""}
        ${x.period ? `<div><dt>时间</dt><dd>${esc(x.period)}</dd></div>` : ""}
        ${x.stack?.length ? `<div><dt>技术</dt><dd class="stack">${x.stack.map((s) => `<span>${esc(s)}</span>`).join("")}</dd></div>` : ""}
      </dl>
      ${x.links?.length ? `<div class="links">${x.links.map((l, i) => `<a class="btn ${i ? "btn-ghost" : "btn-solid"}" href="${esc(l.url)}" ${/^https?:/.test(l.url) ? 'target="_blank" rel="noopener"' : ""}>${esc(l.label)}</a>`).join("")}</div>` : ""}`;
    }

    main.innerHTML = `
      <article data-type="${x.type}">
        <div class="door">
          <div class="wrap">
            <div class="door-top">${badge(x.type)}<span class="door-next">${next ? `下一站 <strong>${esc(shortName(next.title))}</strong>` : "这是本线最新一站"}</span></div>
            <div class="door-track" style="--passed:${((2.5 / 5) * 100).toFixed(1)}%">${cells}</div>
          </div>
        </div>
        <div class="wrap">
          <header class="d-head">
            <nav class="crumbs" aria-label="位置"><a href="#/">线路图</a><span aria-hidden="true">/</span><a href="#/${L.route}">${L.no} 号线 ${L.name}</a></nav>
            <h1 class="d-title">${esc(x.title)}</h1>
            <p class="d-sum">${esc(x.summary)}</p>
            <div class="d-meta">
              <time datetime="${x.date}">${fmtDate(x.date)}</time>
              ${x.type === "video" ? (x.duration ? `<span>时长 ${esc(x.duration)}</span>` : "") : `<span>约 ${readMinutes(x.body)} 分钟读完</span>`}
              ${x.tags.length ? `<span class="tags">${x.tags.map((t) => `<a class="chip" href="${tagHref(t)}">#${esc(t)}</a>`).join("")}</span>` : ""}
              <button class="copy-link" type="button">复制链接</button>
            </div>
          </header>
          <div class="d-layout ${showToc ? "" : "no-toc"}">
            <div>
              ${top}
              <div class="prose">${html}</div>
              ${related.length ? `<section class="transfer" aria-labelledby="h-tr">
                <h2 id="h-tr">可换乘</h2>
                <p>和本站共享标签的其他站点。</p>
                <ul>${related.map((y) => `<li><a href="#/p/${y.slug}" data-type="${y.type}">${badge(y.type)}<h3>${esc(y.title)}</h3></a></li>`).join("")}</ul>
              </section>` : ""}
            </div>
            ${showToc ? `<aside class="toc" aria-label="本文目录"><p>本文经停</p><ol>${heads.map((h) => `<li><a href="#${h.id}" data-id="${h.id}" class="${h.lvl === 3 ? "sub" : ""}">${esc(h.text)}</a></li>`).join("")}</ol></aside>` : ""}
          </div>
        </div>
      </article>`;

    if (showToc) {
      const links = $$(".toc a", main);
      links.forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); document.getElementById(a.dataset.id)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); }));
      const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) links.forEach((l) => l.classList.toggle("on", l.dataset.id === en.target.id)); }), { rootMargin: "-20% 0px -70% 0px" });
      heads.forEach((h) => { const el = document.getElementById(h.id); if (el) io.observe(el); });
      cleanup.push(() => io.disconnect());
    }
    const vid = $("video", main), ifr = $(".player iframe", main);
    const chBtns = $$(".chapters button", main);
    chBtns.forEach((b) => b.addEventListener("click", () => {
      const s = Number(b.dataset.sec);
      if (vid) { vid.currentTime = s; vid.play().catch(() => {}); }
      else if (ifr) { const u = new URL(ifr.src); if (u.hostname.includes("bilibili")) u.searchParams.set("t", s); else { u.searchParams.set("start", s); u.searchParams.set("autoplay", "1"); } ifr.src = u.toString(); }
    }));
    if (vid && chBtns.length) {
      const secs = chBtns.map((b) => Number(b.dataset.sec));
      vid.addEventListener("timeupdate", () => { let k = 0; secs.forEach((s, i) => { if (vid.currentTime >= s) k = i; }); chBtns.forEach((b, i) => b.classList.toggle("on", i === k)); });
    }
    $(".copy-link", main).addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(location.href); toast("链接已复制"); } catch (e) { toast("复制失败，请手动复制地址栏"); }
    });
    document.title = `${x.title} · ${SITE_NAME}`;
  }

  function viewAbout() {
    const { html } = markdown(SITE.about);
    main.innerHTML = `
      <div class="wrap"><section class="about">
        <div>
          <h1>关于这张线路图</h1>
          <ul class="about-lines">${ORDER.map((t) => `<li><a href="#/${LINES[t].route}" data-type="${t}"><b>${LINES[t].no}</b><span>${LINES[t].name}</span><em>${ITEMS.filter((x) => x.type === t).length} 站</em></a></li>`).join("")}</ul>
        </div>
        <div>
          <div class="prose" data-type="article">${html}</div>
          <ul class="contact">${(SITE.contact || []).map((c) => `<li><span>${esc(c.label)}</span><a href="${esc(c.url)}" ${/^https?:/.test(c.url) ? 'target="_blank" rel="noopener"' : ""}>${esc(c.text || c.url)}</a></li>`).join("")}</ul>
        </div>
      </section></div>`;
    document.title = `关于 · ${SITE_NAME}`;
  }

  function viewMissing() {
    main.innerHTML = `<div class="wrap missing"><h1>此站不存在</h1><p>找不到这个页面，可能链接写错了，或者这一站已经撤销。</p><a class="btn btn-solid" href="#/">回到线路图</a></div>`;
    document.title = `找不到页面 · ${SITE_NAME}`;
  }

  /* ==========================================================================
     路由
     ========================================================================== */
  let cleanup = [];
  function route() {
    const h = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (h && !h.startsWith("/")) { const el = document.getElementById(h); if (el) { el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); return; } }
    cleanup.forEach((f) => f()); cleanup = [];
    const parts = h.split("/").filter(Boolean);
    let nav = "";
    if (!parts.length) viewHome();
    else if (parts[0] === "p" && parts[1]) { viewDetail(parts[1]); nav = LINES[BY_SLUG.get(parts[1])?.type]?.route || ""; }
    else if (parts[0] === "tag" && parts[1]) viewTag(parts.slice(1).join("/"));
    else if (parts[0] === "about") { viewAbout(); nav = "about"; }
    else if (ROUTE_TO_TYPE[parts[0]]) { viewLine(ROUTE_TO_TYPE[parts[0]]); nav = parts[0]; }
    else viewMissing();
    $$(".sign-nav a").forEach((a) => (a.dataset.nav === nav ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    scrollTo(0, 0);
    main.classList.remove("enter"); void main.offsetWidth; main.classList.add("enter");
    if (parts.length) main.focus({ preventScroll: true });
  }

  /* ==========================================================================
     搜索
     ========================================================================== */
  const INDEX = ITEMS.map((x) => ({ x, t: x.title.toLowerCase(), s: x.summary.toLowerCase(), g: x.tags.join(" ").toLowerCase(), b: plain(x.body).toLowerCase() }));
  const JUMPS = [...ORDER.map((t) => ({ title: `${LINES[t].no} 号线：${LINES[t].name}`, href: `#/${LINES[t].route}`, type: t, sub: `${ITEMS.filter((x) => x.type === t).length} 站` })), { title: "关于", href: "#/about", sub: "简介与联系方式" }];
  const pal = $(".palette"), palInput = $(".palette input"), palList = $(".palette-results");
  let palSel = 0, palItems = [], palReturn = null;
  function highlight(text, terms) {
    let out = esc(text);
    terms.forEach((t) => { const re = new RegExp(esc(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"); out = out.replace(re, (m) => `<mark>${m}</mark>`); });
    return out;
  }
  function search(q) {
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return null;
    return INDEX.map((r) => {
      let score = 0;
      for (const t of terms) { const s = (r.t.includes(t) ? 10 : 0) + (r.g.includes(t) ? 6 : 0) + (r.s.includes(t) ? 4 : 0) + (r.b.includes(t) ? 1 : 0); if (!s) return null; score += s; }
      return { r, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).map((o) => o.r.x);
  }
  function renderPalette() {
    const q = palInput.value, terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean), res = search(q);
    palItems = []; let html = "";
    const item = (href, title, sub, type) => { const i = palItems.length; palItems.push(href); return `<li><a href="${href}" role="option" id="po-${i}" aria-selected="${i === palSel}" data-i="${i}" ${type ? `data-type="${type}"` : ""}><span class="pd"></span><span class="pt">${title}</span><span class="ps">${sub}</span></a></li>`; };
    if (!res) {
      html += `<li class="group">最近到站</li>` + ITEMS.slice(0, 5).map((x) => item(`#/p/${x.slug}`, esc(x.title), `${LINES[x.type].no} 号线　${shortDate(x.date)}`, x.type)).join("");
      html += `<li class="group">线路</li>` + JUMPS.map((j) => item(j.href, esc(j.title), esc(j.sub), j.type)).join("");
    } else if (!res.length) html = `<li class="none">没有找到“${esc(q)}”。换个关键词，或者试试标签名。</li>`;
    else html += `<li class="group">找到 ${res.length} 站</li>` + res.slice(0, 20).map((x) => item(`#/p/${x.slug}`, highlight(x.title, terms), highlight(x.summary, terms), x.type)).join("");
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
  function openPalette() { palReturn = document.activeElement; pal.hidden = false; palInput.value = ""; palSel = 0; renderPalette(); requestAnimationFrame(() => palInput.focus()); document.body.style.overflow = "hidden"; }
  function closePalette() { pal.hidden = true; document.body.style.overflow = ""; palReturn?.focus?.(); }
  palInput.addEventListener("input", () => { palSel = 0; renderPalette(); });
  palInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); moveSel(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveSel(-1); }
    else if (e.key === "Enter") { e.preventDefault(); if (palItems[palSel]) { location.hash = palItems[palSel]; closePalette(); } }
    else if (e.key === "Tab") { e.preventDefault(); moveSel(e.shiftKey ? -1 : 1); }
  });
  pal.addEventListener("click", (e) => { if (e.target.closest("[data-close]") || e.target.closest("a[role=option]")) closePalette(); });
  palList.addEventListener("mousemove", (e) => { const a = e.target.closest("a[role=option]"); if (a && Number(a.dataset.i) !== palSel) { palSel = Number(a.dataset.i); moveSel(0); } });
  $(".search-trigger").addEventListener("click", openPalette);
  addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); pal.hidden ? openPalette() : closePalette(); }
    else if (e.key === "/" && !typing && pal.hidden) { e.preventDefault(); openPalette(); }
    else if (e.key === "Escape" && !pal.hidden) { e.preventDefault(); closePalette(); }
  });

  /* ---------- 主题与页脚 ---------- */
  $(".theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "night" ? "day" : "night";
    document.documentElement.dataset.theme = next;
    store.set("metro-theme", next);
    $('meta[name="theme-color"]').setAttribute("content", next === "night" ? "#0C1220" : "#F1F3F6");
    toast(next === "night" ? "已切换到夜间运营" : "已切换到白天运营");
  });
  $(".logo-name").textContent = SITE_NAME;
  $(".foot-inner").innerHTML = `
    <span>© ${new Date().getFullYear()} ${esc(SITE_NAME)}，线路仍在延伸。</span>
    <nav aria-label="页脚">${ORDER.map((t) => `<a href="#/${LINES[t].route}">${LINES[t].no} 号线 ${LINES[t].name}</a>`).join("")}<a href="#/about">关于</a></nav>`;

  addEventListener("hashchange", route);
  route();
})();
