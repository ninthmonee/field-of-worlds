/* ==========================================================================
   永恒轮回 · 特效
   一座日晷，影子每转一圈就是一次轮回
   这一圈里你的鼠标怎么动，下一圈就会被"过去的你"原样重演一遍
   ========================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  const SITE = window.SITE || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const TC = { project: "#C77D0A", article: "#5B4BC4", video: "#2E8B8B", blog: "#B5476B" };
  let ITEMS = [];
  const RC = { god: false, loops: 0, yes: false };
  window.RECURRENCE = RC;
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } } };
  RC.total = +store.get("rc-total", 0);
  RC.yes = store.get("rc-yes", "") === "1";
  const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  const period = () => (RC.god ? 3 : 12);

  /* ==========================================================================
     日晷
     ========================================================================== */
  function dial(g, cx, cy, R, k, o = {}) {
    const dark = o.dark;
    // 盘面
    const gr = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
    gr.addColorStop(0, dark ? "#2A2C36" : "#F7F8FA"); gr.addColorStop(1, dark ? "#1A1B22" : "#D7DEE5");
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
    g.strokeStyle = dark ? "rgba(233,238,242,.3)" : "rgba(20,22,27,.55)"; g.lineWidth = 1.5; g.stroke();
    g.beginPath(); g.arc(cx, cy, R * 0.86, 0, TAU); g.lineWidth = 0.8; g.stroke();
    // 刻度与罗马数字
    g.fillStyle = dark ? "rgba(233,238,242,.75)" : "#14161B"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `300 ${Math.max(10, R * 0.075)}px "Noto Serif SC", serif`;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU - Math.PI / 2, l = i % 5 ? 0.03 : 0.07;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86); g.lineTo(cx + Math.cos(a) * R * (0.86 - l), cy + Math.sin(a) * R * (0.86 - l)); g.lineWidth = i % 5 ? 0.6 : 1.4; g.stroke();
      if (i % 5 === 0) g.fillText(ROMAN[i / 5], cx + Math.cos(a) * R * 0.93, cy + Math.sin(a) * R * 0.93);
    }
    // 走过的这一圈：一道淡淡的扇形
    const a0 = -Math.PI / 2, a1 = a0 + k * TAU;
    g.fillStyle = dark ? "rgba(227,162,26,.08)" : "rgba(227,162,26,.14)"; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R * 0.78, a0, a1); g.closePath(); g.fill();
    // 晷针的影子
    const sa = a1, L = R * 0.78;
    g.save(); g.shadowColor = "rgba(91,75,196,.35)"; g.shadowBlur = 12;
    g.fillStyle = dark ? "rgba(140,130,230,.85)" : "rgba(40,36,80,.78)";
    g.beginPath(); g.moveTo(cx + Math.cos(sa + Math.PI / 2) * R * 0.03, cy + Math.sin(sa + Math.PI / 2) * R * 0.03); g.lineTo(cx + Math.cos(sa) * L, cy + Math.sin(sa) * L); g.lineTo(cx + Math.cos(sa - Math.PI / 2) * R * 0.03, cy + Math.sin(sa - Math.PI / 2) * R * 0.03); g.closePath(); g.fill();
    g.restore();
    // 晷针
    g.fillStyle = "#E3A21A"; g.beginPath(); g.arc(cx, cy, R * 0.045, 0, TAU); g.fill();
    g.strokeStyle = "#14161B"; g.lineWidth = 1; g.stroke();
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
    const ask = document.createElement("div"); ask.className = "rc-ask";
    ask.innerHTML = `<p>如果这一刻要重复无数次，你愿意吗？</p><div><button type="button" data-a="1">愿意</button><button type="button" data-a="0">不愿意</button></div><output></output>`;
    el.appendChild(ask);
    const out = ask.querySelector("output");
    const setAnswer = (yes, quiet) => {
      RC.yes = yes; store.set("rc-yes", yes ? "1" : "0"); ask.dataset.ans = yes ? "1" : "0";
      out.textContent = yes ? "那就爱你的命运。往后每一圈，过去的你都会发光。" : "可它还是会再来一次。";
      if (!yes && !quiet) st.t0 = performance.now();
    };
    ask.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { setAnswer(b.dataset.a === "1"); window.FXKIT?.audio?.play?.("click", b.dataset.a === "1" ? 0.8 : 0.2); }));
    const cnt = document.createElement("div"); cnt.className = "rc-count"; ask.appendChild(cnt);
    const st = { el, c, g, t0: performance.now(), running: false, visible: true, raf: 0, cur: [], ghosts: [], loop: 0, mx: null, my: null };
    hero = st;
    if (store.get("rc-yes", "")) setAnswer(RC.yes, true);
    function size() {
      const d = Math.min(devicePixelRatio || 1, 2), r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.narrow = st.w < 760;
      c.width = st.w * d; c.height = st.h * d; g.setTransform(d, 0, 0, d, 0, 0);
      st.cx = st.narrow ? st.w * 0.5 : st.w * 0.71; st.cy = st.narrow ? st.h * 0.27 : st.h * 0.6;
      st.R = st.narrow ? Math.min(st.w * 0.38, st.h * 0.2) : Math.min(st.w * 0.15, st.h * 0.28);
      if (!st.running) draw(performance.now());
    }
    function draw(now) {
      const P = period(), live = enabled && !reduce;
      let el2 = (now - st.t0) / 1000;
      if (live && el2 >= P) {
        // 一圈结束：这一圈的轨迹变成一个"过去的你"
        if (st.cur.length > 6) { st.ghosts.push({ path: st.cur, born: st.loop }); if (st.ghosts.length > (RC.god ? 40 : 14)) st.ghosts.shift(); }
        st.cur = []; st.loop++; RC.loops = st.loop; RC.total++; store.set("rc-total", RC.total);
        st.t0 = now; el2 = 0; window.FXKIT?.audio?.play?.("tick");
      }
      const k = live ? el2 / P : 0.3;
      if (live && st.mx != null) st.cur.push([k, (st.mx - st.cx) / st.R, (st.my - st.cy) / st.R]);
      g.clearRect(0, 0, st.w, st.h);
      dial(g, st.cx, st.cy, st.R, k);
      // 过去的你们
      st.ghosts.forEach((gh, gi) => {
        const age = st.loop - gh.born, a = Math.max(0.15, 1 - age * 0.06), col = RC.yes ? "227,162,26" : "91,75,196";
        const pts = gh.path.filter((p) => p[0] <= k && p[0] > k - 0.06);
        if (pts.length < 2) return;
        g.strokeStyle = `rgba(${col},${a * 0.6})`; g.lineWidth = 1.6; g.beginPath();
        pts.forEach((p, i) => { const x = st.cx + p[1] * st.R, y = st.cy + p[2] * st.R; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
        const p = pts[pts.length - 1], x = st.cx + p[1] * st.R, y = st.cy + p[2] * st.R;
        g.fillStyle = `rgba(${col},${a})`; g.shadowColor = `rgba(${col},1)`; g.shadowBlur = RC.yes ? 14 : 6;
        // 一个小小的箭头光标
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 12); g.lineTo(x + 6, y + 8); g.lineTo(x + 11, y + 9); g.closePath(); g.fill(); g.shadowBlur = 0;
      });
      cnt.innerHTML = `<span>第</span><b>${st.loop + 1}</b><span>次轮回</span><small>你在这里一共经历了 ${RC.total.toLocaleString("en-US")} 次</small>`;
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; const f = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(f); }; st.raf = requestAnimationFrame(f); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); }
    }
    st.loop = 0; st.loopFn = loop;
    st.onMove = (e) => { const r = box.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top; if (y < 0 || y > r.height) { st.mx = null; return; } st.mx = x; st.my = y; };
    addEventListener("pointermove", st.onMove, { passive: true });
    st.onResize = size; addEventListener("resize", size);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); }); st.io.observe(el);
    size(); loop();
  }
  function unmountHero() { if (!hero) return; hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect(); removeEventListener("resize", hero.onResize); removeEventListener("pointermove", hero.onMove); hero = null; }

  /* ==========================================================================
     全站：记住你来过几次；回到看过的页面时提醒你"又一次"
     ========================================================================== */
  function initVisits() {
    const n = +store.get("rc-visits", 0) + 1; store.set("rc-visits", n); RC.visits = n;
    const f = document.querySelector(".foot-inner");
    if (f) { const s = document.createElement("p"); s.className = "rc-foot"; s.textContent = n === 1 ? "这是你第一次来到这里。下一次，一切都会一样。" : `这是你第 ${n} 次来到这里。一切都和上次一样。`; f.appendChild(s); }
  }
  const seen = {};
  function onRoute() {
    const k = location.hash || "#/"; seen[k] = (seen[k] || 0) + 1;
    if (seen[k] > 1) setTimeout(() => window.FXKIT?.toast?.(`第 ${seen[k]} 次回到这一页`), 400);
  }

  /* ==========================================================================
     封面：日晷与一圈圈的轨迹
     ========================================================================== */
  let seq = 0;
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "recur")), id = "rc" + (seq++).toString(36), col = TC[x.type] || "#C77D0A";
    const W = 400, H = Math.round(400 * ratio), cx = W * (0.38 + r() * 0.24), cy = H / 2, R = H * 0.36, sa = -Math.PI / 2 + r() * TAU;
    let ticks = ""; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ticks += `<line x1="${(cx + Math.cos(a) * R * 0.82).toFixed(1)}" y1="${(cy + Math.sin(a) * R * 0.82).toFixed(1)}" x2="${(cx + Math.cos(a) * R * 0.92).toFixed(1)}" y2="${(cy + Math.sin(a) * R * 0.92).toFixed(1)}" stroke="#14161B" stroke-width="1.2"/>`; }
    let loops = ""; const n = 3 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) { let d = ""; const ph = r() * TAU, rr = R * (0.25 + r() * 0.4); for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU; const px = cx + Math.cos(a + ph) * rr + Math.sin(a * 3 + ph) * 10, py = cy + Math.sin(a + ph) * rr * 0.8 + Math.cos(a * 2) * 8; d += (i ? "L" : "M") + px.toFixed(1) + " " + py.toFixed(1); } loops += `<path d="${d}" fill="none" stroke="${col}" stroke-opacity="${(0.25 + k * 0.12).toFixed(2)}" stroke-width="1.2"/>`; }
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><radialGradient id="${id}" cx="40%" cy="40%" r="80%"><stop offset="0" stop-color="#F7F8FA"/><stop offset="1" stop-color="#D7DEE5"/></radialGradient></defs>
      <rect width="${W}" height="${H}" fill="#E9EEF2"/><circle cx="${cx.toFixed(1)}" cy="${cy}" r="${R.toFixed(1)}" fill="url(#${id})" stroke="#14161B" stroke-opacity=".5"/>${ticks}${loops}
      <path d="M${cx.toFixed(1)} ${cy} L${(cx + Math.cos(sa) * R * 0.78).toFixed(1)} ${(cy + Math.sin(sa) * R * 0.78).toFixed(1)}" stroke="#28244F" stroke-width="4" stroke-linecap="round" opacity=".75"/>
      <circle cx="${cx.toFixed(1)}" cy="${cy}" r="6" fill="#E3A21A" stroke="#14161B"/>
    </svg>`;
  }

  /* ==========================================================================
     fxkit 扩展：一段钢琴乐句，每一轮原样重复，每一轮多叠一层
     ========================================================================== */
  // 32 个八分音符 = 一圈（80 bpm 时正好 12 秒，与日晷同步）
  const PHRASE = [4, null, 7, 6, 4, null, 2, null, 3, null, 4, 2, 0, null, null, null, 4, null, 7, 9, 8, null, 7, null, 6, 4, 5, null, 4, null, null, null];
  const PROG = [0, 5, 3, 4];
  const piano = (a, f, o = {}) => { a.note(f, { type: "triangle", dur: 0.04, attack: 0.004, release: o.len || 1.6, sustain: 0.5, vol: (o.vol ?? 0.06) * 1.4, cutoff: Math.min(4000, f * 5), rev: o.rev ?? 0.4, t: o.t, pan: o.pan }); a.note(f * 2, { type: "sine", dur: 0.02, attack: 0.003, release: 0.5, vol: (o.vol ?? 0.06) * 0.2, rev: 0.3, t: o.t, pan: o.pan }); };
  window.FXKIT_EXT = window.FXKIT_EXT || {};
  window.FXKIT_EXT.recurrence = {
    label: "永恒轮回",
    ui: { bg: "rgba(247,248,250,.97)", fg: "#14161B", accent: "#E3A21A", line: "rgba(20,22,27,.14)", radius: "12px" },
    tilt: ".feature, .card a",
    magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .ht, .view-toggle button, .rc-ask button",
    reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head",
    hoverSel: "a, button",
    colors: () => ["#E3A21A", "#5B4BC4", "#14161B"],
    css: `
      html[data-kit=recurrence] .kit-cursor .a{width:30px;height:30px;margin:-15px;border-radius:50%;border:1px solid rgba(20,22,27,.5)}
      html[data-kit=recurrence] .kit-cursor .a::after{content:"";position:absolute;left:50%;top:3px;width:1.5px;height:12px;margin-left:-.75px;background:#5B4BC4;transform-origin:50% 12px;animation:rc-hand 3s linear infinite}
      @keyframes rc-hand{to{transform:rotate(360deg)}}
      html[data-kit=recurrence] .kit-cursor .b{width:6px;height:6px;margin:-3px;border-radius:50%;background:#E3A21A}
      html[data-kit=recurrence] .kit-cursor.lock .a{width:46px;height:46px;margin:-23px;border-color:#E3A21A}
      html[data-kit=recurrence] .kit-in{animation:kin-rc 1s cubic-bezier(.2,.7,.2,1) both}
      @keyframes kin-rc{from{opacity:0;transform:translateY(16px)}}
      .rc-intro{position:absolute;inset:0;display:grid;place-content:center;text-align:center;color:#14161B}
      .rc-intro b{font:300 clamp(60px,10vw,140px)/1 "Noto Serif SC",serif;font-variant-numeric:tabular-nums}
      .rc-intro span{margin-top:12px;font:500 16px "Noto Serif SC",serif;letter-spacing:.5em}`,
    sound: {
      hover: (a) => piano(a, a.hz(440, a.MODES.minor, 7 + Math.floor(Math.random() * 5)), { vol: 0.022, len: 0.9 }),
      click: (a, x = 0.5) => { const d = Math.floor(x * 7); piano(a, a.hz(220, a.MODES.minor, d + 7), { vol: 0.06 }); piano(a, a.hz(220, a.MODES.minor, d + 9), { vol: 0.04, t: 0.04 }); },
      route: (a) => PHRASE.slice(0, 8).forEach((k, i) => k != null && piano(a, a.hz(220, a.MODES.minor, k + 7), { vol: 0.04, t: i * 0.09 })),
      tick: (a) => a.bell(1760, { ratio: 3.5, index: 0.4, dur: 1.2, vol: 0.012, rev: 0.6 }),
      open: (a) => { [0, 4, 7, 9].forEach((k, i) => piano(a, a.hz(110, a.MODES.minor, k + 7), { vol: 0.05, t: i * 0.12, len: 2.4 })); },
    },
    ambient(a) {
      return a.music({
        bpm: 80, root: 220, mode: a.MODES.minor, beats: 4, prog: [[0, 2, 4]],
        each: (i) => {
          const k = i.i % 32, lap = Math.floor(i.i / 32), layer = Math.min(3, lap), m = PHRASE[k];
          if (m != null) piano(a, i.hz(m, 0), { vol: 0.05, pan: -0.15 });
          if (layer >= 1 && k % 8 === 0) { const b = PROG[k / 8]; piano(a, i.hz(b, -2), { vol: 0.06, len: 2.6 }); piano(a, i.hz(b + 4, -1), { vol: 0.03, len: 2, t: i.step * 2 }); }
          if (layer >= 2) { const e = PHRASE[(k + 29) % 32]; if (e != null) piano(a, i.hz(e, -1), { vol: 0.025, pan: 0.4, len: 1.2 }); }
          if (layer >= 3 && k % 8 === 0) { const b = PROG[k / 8]; a.padChord([i.hz(b, 0), i.hz(b + 2, 0), i.hz(b + 4, 0)], { dur: i.step * 8, vol: 0.012, type: "sine", cutoff: 1600 }); }
          if (k === 0) a.bell(1760, { ratio: 3.5, index: 0.3, dur: 1.6, vol: 0.01, rev: 0.7 });
        },
      });
    },
    trail(api, x, y) { if (Math.random() < 0.5) api.add({ k: "rcg", x, y, life: 1, decay: 0.012 }); },
    burst(api, x, y) { for (let i = 0; i < 24; i++) api.add({ k: "rcr", x, y, i, life: 1, decay: 0.012 }); },
    draw(api, p, a) {
      const g = api.g;
      if (p.k === "rcg") { g.globalAlpha = a * 0.5; g.fillStyle = RC.yes ? "#E3A21A" : "#5B4BC4"; g.beginPath(); g.arc(p.x, p.y, 1.8, 0, TAU); g.fill(); }
      if (p.k === "rcr") { const prog = 1 - a, an = (p.i / 24) * TAU + prog * 3, R = 14 + prog * 46; g.globalAlpha = a; g.fillStyle = p.i % 6 ? "#14161B" : "#E3A21A"; g.fillRect(p.x + Math.cos(an) * R - 1.5, p.y + Math.sin(an) * R - 1.5, 3, 3); }
    },
    async intro(api, { wait, label }) {
      const S = api.stage("#E9EEF2");
      S.el.insertAdjacentHTML("beforeend", `<div class="rc-intro"><b>1</b><span>再来一次</span></div>${label}`);
      const { x, w, h } = S, t0 = performance.now(), dur = 2800, num = S.el.querySelector(".rc-intro b"), R = Math.min(w, h) * 0.36;
      api.A.play("open");
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / dur), sp = k * k * 14;
        x.fillStyle = "#E9EEF2"; x.fillRect(0, 0, w, h);
        x.globalAlpha = 0.5; dial(x, w / 2, h / 2, R, sp % 1); x.globalAlpha = 1;
        const n = Math.floor(sp) + 1; num.textContent = k > 0.92 ? "∞" : n.toLocaleString("en-US");
        if (k < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(dur + 300);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    },
    saverBg: "#14161B",
    clockStyle: `font:300 clamp(56px,10vw,130px) "Noto Serif SC",serif;color:#E9EEF2;letter-spacing:.05em`,
    clockBottom: true,
    saverInit() {},
    saverFrame(api, x, w, h, t) {
      x.fillStyle = "#14161B"; x.fillRect(0, 0, w, h);
      const P = period(), k = (t % P) / P;
      dial(x, w / 2, h * 0.36, Math.min(w, h) * 0.26, k, { dark: true });
    },
    godName: "永劫回归",
    sig(api, SIG) { SIG.god = (on) => { RC.god = on; }; },
  };

  /* ==========================================================================
     对外接口
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "项目", route: "projects", desc: "做过的东西。如果重来一次，还会这样做。" },
      article: { name: "文章", title: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "愿意再做一次的", all: "全部", related: "同一圈里的", missing: "这一页在这次轮回里不存在" },
    hint: SITE.question || "",
    footer: "一切都会回来，一模一样。",
    init(ctx) { ITEMS = ctx.items; initVisits(); },
    mountHero, unmountHero, cover, onRoute,
    setEnabled(on) { enabled = on; if (hero) hero.loopFn(); },
  };
})();
