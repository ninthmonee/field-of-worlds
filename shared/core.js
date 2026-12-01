/* ==========================================================================
   核心程序（星图版、数字版共用）
   视觉特效由同目录下的 effect.js 通过 window.EFFECT 提供。
   不需要改动这个文件。内容请编辑 content.js。
   ========================================================================== */
(function () {
  "use strict";

  const SITE = window.SITE || {};
  const FX = window.EFFECT || {};
  const ITEMS = (window.CONTENT || [])
    .filter((x) => x && x.slug && x.type)
    .map((x) => ({ tags: [], body: "", summary: "", ...x }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const BY_SLUG = new Map(ITEMS.map((x) => [x.slug, x]));

  const TYPES = Object.assign({
    project: { name: "项目", route: "projects", desc: "做过的东西。有的还在长，有的已经完成。" },
    article: { name: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
    video: { name: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
    blog: { name: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
  }, FX.types || {});
  const ORDER = ["project", "article", "video", "blog"];
  const ROUTE_TO_TYPE = Object.fromEntries(ORDER.map((t) => [TYPES[t].route, t]));
  const NAME = SITE.name || "我的网站";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const main = $("#main");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 小工具 ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } },
  };
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = seed || 1; return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pd = (d) => { const [y, m, day] = String(d).split("-").map(Number); return { y, m, d: day }; };
  const two = (n) => String(n).padStart(2, "0");
  const shortDate = (d) => { const p = pd(d); return `${p.y}.${two(p.m)}.${two(p.d)}`; };
  const fmtDate = (d) => { const p = pd(d); return `${p.y} 年 ${p.m} 月 ${p.d} 日`; };
  function readMinutes(text) {
    const cjk = (String(text).match(/[一-鿿]/g) || []).length;
    const words = (String(text).replace(/[一-鿿]/g, " ").match(/[A-Za-z0-9]+/g) || []).length;
    return Math.max(1, Math.round(cjk / 400 + words / 220));
  }
  const toSec = (t) => String(t).split(":").reduce((a, b) => a * 60 + Number(b), 0);
  const kindTag = (t) => `<span class="kind" data-type="${t}">${TYPES[t]?.name || t}</span>`;
  const tagHref = (t) => `#/tag/${encodeURIComponent(t)}`;
  let toastTimer;
  function toast(msg) { const el = $(".toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 1800); }
  const cover = (x, ratio = 0.625) => x.cover ? `<img src="${esc(x.cover)}" alt="" loading="lazy" />` : (FX.cover ? FX.cover(x, ratio, { hash, rng }) : "");
  const metaLine = (x) => x.type === "project" ? (x.period || "") : x.type === "video" ? (x.video ? "可播放" : "即将上线") : `约 ${readMinutes(x.body)} 分钟`;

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
     列表
     ========================================================================== */
  function rowHTML(x) {
    return `<li class="row" data-type="${x.type}">
      <a class="row-link" href="#/p/${x.slug}">
        <div class="thumb">${cover(x)}${x.type === "video" && x.duration ? `<span class="play">${esc(x.duration)}</span>` : ""}</div>
        <div class="row-main">
          ${kindTag(x.type)}
          <h3 class="row-title">${esc(x.title)}</h3>
          <p class="row-sum">${esc(x.summary)}</p>
        </div>
        <div class="row-meta"><time datetime="${x.date}">${shortDate(x.date)}</time><span>${esc(metaLine(x))}</span></div>
      </a>
    </li>`;
  }
  function cardHTML(x) {
    return `<li class="card" data-type="${x.type}">
      <a href="#/p/${x.slug}">
        <div class="thumb">${cover(x, 0.6)}${x.type === "video" && x.duration ? `<span class="play">${esc(x.duration)}</span>` : ""}</div>
        <div class="card-body">
          <div class="card-meta">${kindTag(x.type)}<time datetime="${x.date}">${shortDate(x.date)}</time></div>
          <h3 class="row-title">${esc(x.title)}</h3>
          <p class="row-sum">${esc(x.summary)}</p>
        </div>
      </a>
    </li>`;
  }
  const countOf = (t) => (t === "all" ? ITEMS.length : ITEMS.filter((x) => x.type === t).length);

  function mountCollection(host, opts) {
    const state = { type: opts.type || "all", tag: opts.tag || null, view: store.get("core-view", "grid"), limit: 12 };
    const pool = () => ITEMS.filter((x) => state.type === "all" || x.type === state.type);
    function render() {
      const list = pool().filter((x) => !state.tag || x.tags.includes(state.tag));
      const tagMap = new Map(); pool().forEach((x) => x.tags.forEach((t) => tagMap.set(t, (tagMap.get(t) || 0) + 1)));
      const tags = [...tagMap.entries()].sort((a, b) => b[1] - a[1]);
      host.innerHTML = `
        <div class="filters">
          ${opts.showTypes ? `<div class="seg" role="group" aria-label="按类型筛选">${["all", ...ORDER].map((t) =>
            `<button class="chip" type="button" data-t="${t}" ${t !== "all" ? `data-type="${t}"` : ""} aria-pressed="${state.type === t}">${t === "all" ? "全部" : TYPES[t].name}<span class="n">${countOf(t)}</span></button>`).join("")}</div>` : ""}
          <div class="view-toggle" role="group" aria-label="显示方式">
            <button type="button" data-v="grid" aria-pressed="${state.view === "grid"}">网格</button>
            <button type="button" data-v="list" aria-pressed="${state.view === "list"}">列表</button>
          </div>
          ${tags.length ? `<div class="tags" role="group" aria-label="按标签筛选">${tags.map(([t, n]) => `<button class="chip tag" type="button" data-tag="${esc(t)}" aria-pressed="${state.tag === t}">#${esc(t)}<span class="n">${n}</span></button>`).join("")}</div>` : ""}
        </div>
        ${list.length
          ? (state.view === "grid" ? `<ul class="grid">${list.slice(0, state.limit).map(cardHTML).join("")}</ul>` : `<ul class="stream">${list.slice(0, state.limit).map(rowHTML).join("")}</ul>`)
          : `<div class="empty"><p>这里还没有内容${state.tag ? `带“${esc(state.tag)}”标签` : ""}。</p>${state.tag ? `<button class="btn" type="button" data-clear>清除标签筛选</button>` : `<p>在 content.js 里加一条，刷新就会出现。</p>`}</div>`}
        ${list.length > state.limit ? `<div class="empty"><button class="btn" type="button" data-more>再显示 ${Math.min(12, list.length - state.limit)} 条（共 ${list.length} 条）</button></div>` : ""}`;
      FX.enhance?.(host);
    }
    host.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.t) { state.type = b.dataset.t; state.tag = null; state.limit = 12; }
      else if (b.dataset.v) { state.view = b.dataset.v; store.set("core-view", state.view); }
      else if (b.dataset.tag != null) { state.tag = state.tag === b.dataset.tag ? null : b.dataset.tag; state.limit = 12; }
      else if (b.hasAttribute("data-clear")) state.tag = null;
      else if (b.hasAttribute("data-more")) state.limit += 12;
      else return;
      const key = b.dataset.t ? `[data-t="${b.dataset.t}"]` : b.dataset.v ? `[data-v="${b.dataset.v}"]` : b.dataset.tag != null ? `[data-tag="${CSS.escape(b.dataset.tag)}"]` : null;
      render(); if (key) $(key, host)?.focus();
    });
    render();
  }

  /* ==========================================================================
     视图
     ========================================================================== */
  function viewHome() {
    const feat = ITEMS.find((x) => x.featured) || ITEMS.find((x) => x.type === "project");
    main.innerHTML = `
      <section class="hero" aria-label="首页">
        <div class="hero-fx" aria-hidden="true"></div>
        <div class="hero-inner">
          <h1 class="hero-title" data-fx="title">${esc(SITE.headline || NAME)}</h1>
          <p class="hero-intro">${esc(SITE.intro || "")}</p>
          <div class="hero-actions">
            ${feat ? `<a class="btn btn-solid" href="#/p/${feat.slug}">看看我在做什么</a>` : ""}
            <a class="btn" href="#/about">关于我</a>
          </div>
          <nav class="hero-types" aria-label="按类型浏览">
            ${ORDER.map((t) => `<a class="ht" data-type="${t}" href="#/${TYPES[t].route}"><span class="ht-n">${countOf(t)}</span><span class="ht-name">${TYPES[t].name}</span></a>`).join("")}
          </nav>
        </div>
        ${FX.hint ? `<p class="hero-hint">${esc(FX.hint)}</p>` : ""}
        <div class="hero-tip" role="tooltip"></div>
      </section>

      ${feat ? `<section class="section wrap" aria-labelledby="h-feat">
        <div class="section-head"><h2 class="section-title" id="h-feat" data-fx="title">${esc(FX.labels?.featured || "正在做")}</h2><p class="section-note">最近投入最多时间的一件事</p></div>
        <article class="feature" data-type="${feat.type}">
          <a class="feature-cover" href="#/p/${feat.slug}" tabindex="-1" aria-hidden="true">${cover(feat, 0.7)}</a>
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
        <div class="section-head"><h2 class="section-title" id="h-all" data-fx="title">${esc(FX.labels?.all || "全部内容")}</h2><p class="section-note">共 ${ITEMS.length} 条，按时间排列</p></div>
        <div class="collection"></div>
      </section>`;
    FX.mountHero?.($(".hero", main), { items: ITEMS, types: TYPES, order: ORDER, hash, rng, esc, shortDate, go });
    mountCollection($(".collection", main), { showTypes: true });
    document.title = `${NAME}：项目、文章、视频与博客`;
    return "home";
  }

  function viewList(type, tag) {
    const meta = type ? TYPES[type] : null;
    main.innerHTML = `
      <div class="wrap">
        <header class="page-head" ${type ? `data-type="${type}"` : ""}>
          <h1 class="page-title" data-fx="title">${meta ? esc(meta.title || meta.name) : `#${esc(tag)}`}</h1>
          <p class="page-desc">${meta ? esc(meta.desc) : `所有带“${esc(tag)}”标签的内容。`}</p>
        </header>
        <div class="collection"></div>
      </div>`;
    mountCollection($(".collection", main), { type: type || "all", tag, showTypes: !type });
    document.title = `${meta ? meta.name : "#" + tag} · ${NAME}`;
    return "list";
  }

  function videoEmbed(url) {
    if (!url) return null; let m;
    if ((m = url.match(/bilibili\.com\/video\/(BV[\w]+)/i))) return { kind: "bili", src: `https://player.bilibili.com/player.html?bvid=${m[1]}&autoplay=0&high_quality=1&danmaku=0` };
    if ((m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/))) return { kind: "yt", src: `https://www.youtube-nocookie.com/embed/${m[1]}` };
    if (/\.(mp4|webm|ogg|mov|m4v)(\?|$)/i.test(url)) return { kind: "file", src: url };
    return { kind: "iframe", src: url };
  }

  let progressOn = false;
  function viewDetail(slug) {
    const x = BY_SLUG.get(slug);
    if (!x) return viewMissing();
    const meta = TYPES[x.type];
    const { html, heads } = markdown(x.body);
    const sib = ITEMS.filter((y) => y.type === x.type), idx = sib.indexOf(x);
    const newer = sib[idx - 1], older = sib[idx + 1];
    const related = ITEMS.filter((y) => y !== x && y.tags.some((t) => x.tags.includes(t))).slice(0, 3);
    const showToc = (x.type === "article" || x.type === "project") && heads.length >= 3;

    let top = "";
    if (x.type === "video") {
      const emb = videoEmbed(x.video);
      top = `<div class="player">${!emb
        ? `<div class="player-empty">${cover(x, 0.5625)}<div><strong>视频还没上传</strong>在 <code>content.js</code> 里给这一条填上 <code>video</code> 地址，这里就会出现播放器。支持 B 站、YouTube 和 mp4 直链。</div></div>`
        : emb.kind === "file" ? `<video src="${esc(emb.src)}" controls playsinline preload="metadata"></video>`
        : `<iframe src="${esc(emb.src)}" title="${esc(x.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`}</div>`;
    } else if (x.type !== "blog") top = `<div class="d-cover">${cover(x, 0.36)}</div>`;

    main.innerHTML = `
      <article class="detail wrap" data-type="${x.type}">
        <nav class="crumbs" aria-label="位置"><a href="#/">首页</a><span aria-hidden="true">/</span><a href="#/${meta.route}">${meta.name}</a></nav>
        <header class="d-head">
          ${kindTag(x.type)}
          <h1 class="d-title" data-fx="title">${esc(x.title)}</h1>
          <p class="d-sum">${esc(x.summary)}</p>
          <div class="d-meta">
            <time datetime="${x.date}">${fmtDate(x.date)}</time>
            ${x.type === "video" ? (x.duration ? `<span>时长 ${esc(x.duration)}</span>` : "") : `<span>约 ${readMinutes(x.body)} 分钟读完</span>`}
            ${x.tags.length ? `<span class="d-tags">${x.tags.map((t) => `<a class="chip tag" href="${tagHref(t)}">#${esc(t)}</a>`).join("")}</span>` : ""}
            <button class="copy-link" type="button">复制链接</button>
          </div>
        </header>
        ${top}
        <div class="d-layout ${showToc ? "" : "no-toc"}">
          ${showToc ? `<aside class="toc" aria-label="本文目录"><p class="toc-title">本文目录</p><ol>${heads.map((h) => `<li><a href="#${h.id}" data-id="${h.id}" class="${h.lvl === 3 ? "sub" : ""}">${esc(h.text)}</a></li>`).join("")}</ol></aside>` : ""}
          <div class="d-main">
            ${x.type === "project" ? `<dl class="facts">
              ${x.role ? `<div><dt>角色</dt><dd>${esc(x.role)}</dd></div>` : ""}
              ${x.period ? `<div><dt>时间</dt><dd>${esc(x.period)}</dd></div>` : ""}
              ${x.stack?.length ? `<div><dt>技术</dt><dd class="stack">${x.stack.map((s) => `<span>${esc(s)}</span>`).join("")}</dd></div>` : ""}
            </dl>${x.links?.length ? `<div class="links">${x.links.map((l, i) => `<a class="btn ${i ? "" : "btn-solid"}" href="${esc(l.url)}" ${/^https?:/.test(l.url) ? 'target="_blank" rel="noopener"' : ""}>${esc(l.label)}</a>`).join("")}</div>` : ""}` : ""}
            ${x.type === "video" && x.chapters?.length ? `<h2 class="ch-title">章节</h2><ul class="chapters">${x.chapters.map((c) => `<li><button type="button" data-sec="${toSec(c.t)}" ${x.video ? "" : "disabled"}><span class="t">${esc(c.t)}</span><span>${esc(c.label)}</span></button></li>`).join("")}</ul>` : ""}
            <div class="prose">${html}</div>
            ${newer || older ? `<nav class="pager" aria-label="同类内容">
              ${older ? `<a href="#/p/${older.slug}"><small>更早的${meta.name}</small><span>${esc(older.title)}</span></a>` : "<span></span>"}
              ${newer ? `<a class="next" href="#/p/${newer.slug}"><small>更新的${meta.name}</small><span>${esc(newer.title)}</span></a>` : ""}
            </nav>` : ""}
          </div>
        </div>
        ${related.length ? `<section class="related" aria-labelledby="h-rel"><h2 id="h-rel">${esc(FX.labels?.related || "相关内容")}</h2><ul class="grid">${related.map(cardHTML).join("")}</ul></section>` : ""}
      </article>`;

    if (showToc) {
      const links = $$(".toc a", main);
      links.forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); document.getElementById(a.dataset.id)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); }));
      const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) links.forEach((l) => l.classList.toggle("on", l.dataset.id === en.target.id)); }), { rootMargin: "-20% 0px -70% 0px" });
      heads.forEach((h) => { const el = document.getElementById(h.id); if (el) io.observe(el); });
      cleanup.push(() => io.disconnect());
    }
    const vid = $("video", main), ifr = $(".player iframe", main), chBtns = $$(".chapters button", main);
    chBtns.forEach((b) => b.addEventListener("click", () => {
      const s = Number(b.dataset.sec);
      if (vid) { vid.currentTime = s; vid.play().catch(() => {}); }
      else if (ifr) { const u = new URL(ifr.src); if (u.hostname.includes("bilibili")) u.searchParams.set("t", s); else { u.searchParams.set("start", s); u.searchParams.set("autoplay", "1"); } ifr.src = u.toString(); }
    }));
    if (vid && chBtns.length) {
      const secs = chBtns.map((b) => Number(b.dataset.sec));
      vid.addEventListener("timeupdate", () => { let k = 0; secs.forEach((s, i) => { if (vid.currentTime >= s) k = i; }); chBtns.forEach((b, i) => b.classList.toggle("on", i === k)); });
    }
    $(".copy-link", main).addEventListener("click", async () => { try { await navigator.clipboard.writeText(location.href); toast("链接已复制"); } catch (e) { toast("复制失败，请手动复制地址栏"); } });
    progressOn = x.type !== "video";
    document.title = `${x.title} · ${NAME}`;
    return "detail";
  }

  function viewAbout() {
    const { html } = markdown(SITE.about);
    main.innerHTML = `
      <div class="wrap"><section class="about">
        <div>
          <h1 class="about-big" data-fx="title">你好，<br />我是${esc(NAME)}。</h1>
          <div class="stats">${ORDER.map((t) => `<a href="#/${TYPES[t].route}" data-type="${t}"><b>${countOf(t)}</b><small>${TYPES[t].name}</small></a>`).join("")}</div>
        </div>
        <div>
          <div class="prose">${html}</div>
          <ul class="contact">${(SITE.contact || []).map((c) => `<li><span>${esc(c.label)}</span><a href="${esc(c.url)}" ${/^https?:/.test(c.url) ? 'target="_blank" rel="noopener"' : ""}>${esc(c.text || c.url)}</a></li>`).join("")}</ul>
        </div>
      </section></div>`;
    document.title = `关于 · ${NAME}`;
    return "about";
  }

  function viewMissing() {
    main.innerHTML = `<div class="wrap missing"><h1 class="page-title" data-fx="title">${esc(FX.labels?.missing || "这里什么也没有")}</h1><p>找不到这个页面，可能链接写错了，或者内容已经移走。</p><a class="btn btn-solid" href="#/">回到首页</a></div>`;
    document.title = `找不到页面 · ${NAME}`;
    return "missing";
  }

  /* ==========================================================================
     路由与转场
     ========================================================================== */
  let cleanup = [];
  function route() {
    const h = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (h && !h.startsWith("/")) { const el = document.getElementById(h); if (el) { el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); return; } }
    cleanup.forEach((f) => f()); cleanup = [];
    FX.unmountHero?.();
    progressOn = false;
    const parts = h.split("/").filter(Boolean);
    let nav = "", kind;
    if (!parts.length) kind = viewHome();
    else if (parts[0] === "p" && parts[1]) { kind = viewDetail(parts[1]); nav = TYPES[BY_SLUG.get(parts[1])?.type]?.route || ""; }
    else if (parts[0] === "tag" && parts[1]) kind = viewList(null, parts.slice(1).join("/"));
    else if (parts[0] === "about") { kind = viewAbout(); nav = "about"; }
    else if (ROUTE_TO_TYPE[parts[0]]) { kind = viewList(ROUTE_TO_TYPE[parts[0]]); nav = parts[0]; }
    else kind = viewMissing();
    $$(".bar-nav a").forEach((a) => (a.dataset.nav === nav ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    document.body.dataset.view = kind;
    scrollTo(0, 0);
    main.classList.remove("enter"); void main.offsetWidth; main.classList.add("enter");
    if (parts.length) main.focus({ preventScroll: true });
    FX.enhance?.(main);
    FX.onRoute?.(kind);
    onScroll();
  }
  let navigating = false;
  async function go(href, origin) {
    if (navigating) return;
    if (FX.transition && !reduceMotion && fxOn) {
      navigating = true;
      try { await FX.transition(origin); } finally { navigating = false; }
    }
    if (location.hash === href) route(); else location.hash = href;
  }
  // 站内链接交给特效做转场
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#/"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (!FX.transition || !a.closest(FX.transitionScope || "[data-warp]")) return;
    e.preventDefault(); go(a.getAttribute("href"), a);
  });

  /* ==========================================================================
     搜索
     ========================================================================== */
  const INDEX = ITEMS.map((x) => ({ x, t: x.title.toLowerCase(), s: x.summary.toLowerCase(), g: x.tags.join(" ").toLowerCase(), b: plain(x.body).toLowerCase() }));
  const JUMPS = [...ORDER.map((t) => ({ title: `浏览全部${TYPES[t].name}`, href: `#/${TYPES[t].route}`, type: t, sub: `${countOf(t)} 条` })), { title: "关于我", href: "#/about", sub: "简介与联系方式" }];
  const pal = $(".palette"), palInput = $(".palette input"), palList = $(".palette-results");
  let palSel = 0, palItems = [], palReturn = null;
  function highlight(text, terms) { let out = esc(text); terms.forEach((t) => { const re = new RegExp(esc(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"); out = out.replace(re, (m) => `<mark>${m}</mark>`); }); return out; }
  function search(q) {
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean); if (!terms.length) return null;
    return INDEX.map((r) => { let score = 0; for (const t of terms) { const s = (r.t.includes(t) ? 10 : 0) + (r.g.includes(t) ? 6 : 0) + (r.s.includes(t) ? 4 : 0) + (r.b.includes(t) ? 1 : 0); if (!s) return null; score += s; } return { r, score }; })
      .filter(Boolean).sort((a, b) => b.score - a.score).map((o) => o.r.x);
  }
  function renderPalette() {
    const q = palInput.value, terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean), res = search(q);
    palItems = []; let html = "";
    const item = (href, title, sub, type) => { const i = palItems.length; palItems.push(href); return `<li><a href="${href}" role="option" id="po-${i}" aria-selected="${i === palSel}" data-i="${i}"><span class="pt">${title}</span><span class="ps">${sub}</span>${type ? `<span class="pk">${kindTag(type)}</span>` : ""}</a></li>`; };
    if (!res) {
      html += `<li class="group">最近</li>` + ITEMS.slice(0, 5).map((x) => item(`#/p/${x.slug}`, esc(x.title), esc(x.summary), x.type)).join("");
      html += `<li class="group">跳转</li>` + JUMPS.map((j) => item(j.href, esc(j.title), esc(j.sub), j.type)).join("");
    } else if (!res.length) html = `<li class="none">没有找到“${esc(q)}”。换个关键词，或者试试标签名。</li>`;
    else html += `<li class="group">找到 ${res.length} 条</li>` + res.slice(0, 20).map((x) => item(`#/p/${x.slug}`, highlight(x.title, terms), highlight(x.summary, terms), x.type)).join("");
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

  /* ==========================================================================
     特效开关、滚动、页脚
     ========================================================================== */
  let fxOn = store.get("core-fx", reduceMotion ? "off" : "on") === "on";
  const fxBtn = $(".fx-toggle");
  function applyFx() {
    document.documentElement.dataset.fx = fxOn ? "on" : "off";
    fxBtn.setAttribute("aria-pressed", fxOn);
    fxBtn.querySelector("span").textContent = fxOn ? "特效开" : "特效关";
    FX.setEnabled?.(fxOn);
  }
  fxBtn.addEventListener("click", () => { fxOn = !fxOn; store.set("core-fx", fxOn ? "on" : "off"); applyFx(); toast(fxOn ? "特效已开启" : "特效已关闭，页面更省电"); });

  const bar = $(".bar"), prog = $(".progress span");
  function onScroll() {
    bar.classList.toggle("scrolled", scrollY > 8);
    if (progressOn) {
      const prose = $(".prose", main);
      if (prose) {
        const r = prose.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (-r.top + innerHeight * 0.3) / Math.max(1, r.height - innerHeight * 0.6)));
        prog.style.width = (p * 100).toFixed(2) + "%"; return;
      }
    }
    prog.style.width = "0";
  }
  addEventListener("scroll", onScroll, { passive: true });

  $(".brand-name").textContent = NAME;
  $(".foot-inner").innerHTML = `
    <span>© ${new Date().getFullYear()} ${esc(NAME)}${FX.footer ? `，${esc(FX.footer)}` : ""}</span>
    <nav aria-label="页脚">${ORDER.map((t) => `<a href="#/${TYPES[t].route}">${TYPES[t].name}</a>`).join("")}<a href="#/about">关于</a><a href="#" data-top>回到顶部</a></nav>`;
  $(".foot-inner [data-top]").addEventListener("click", (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }); });

  FX.init?.({ items: ITEMS, types: TYPES, order: ORDER, hash, rng, esc, shortDate, reduceMotion });
  applyFx();
  addEventListener("hashchange", route);
  route();
})();
