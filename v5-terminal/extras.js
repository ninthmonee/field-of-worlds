/* ==========================================================================
   终端版 · 增强包
   区块解密 / 全息倾斜 / 数据尾迹 / 磁吸按钮 / 右键菜单 / 屏保 / 秘籍 /
   终端新命令（snake、neofetch、top、tree、fortune、saver）/ 状态面板曲线
   不需要改动这个文件。
   ========================================================================== */
(function () {
  "use strict";
  const T = window.__TERM;
  if (!T) return;
  const { SITE, ITEMS, NAME, USER, HOST, TYPE, COMMANDS, term, rain, globe, sfx, esc, sleep } = T;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const root = document.documentElement;
  const fine = matchMedia("(pointer: fine)").matches;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fx = () => T.fxOn();
  const rgb = () => getComputedStyle(root).getPropertyValue("--p-rgb").trim() || "51,255,153";
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } } };
  let gameActive = false;

  /* ==========================================================================
     1. 首屏跟随滚动淡出（配合网络球的跃迁放大）
     ========================================================================== */
  const hero = $(".hero");
  const onScroll = () => { const k = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.9))); hero.style.setProperty("--k", k.toFixed(3)); };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* ==========================================================================
     2. 区块解密显现
     ========================================================================== */
  const secs = $$(".sec");
  if (fx()) {
    secs.forEach((s) => s.classList.add("locked"));
    const io = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      en.target.classList.remove("locked"); en.target.classList.add("rev");
      sfx.tone(140, 0.5, "sawtooth", 0.012, 900);
      setTimeout(() => en.target.classList.remove("rev"), 1200);
    }), { threshold: 0.08, rootMargin: "0px 0px -10% 0px" });
    secs.forEach((s) => io.observe(s));
    // 深链接直接打开时，别让内容一直处于锁定状态
    setTimeout(() => secs.forEach((s) => { const r = s.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) { s.classList.remove("locked"); } }), 3000);
  }

  /* ==========================================================================
     3. 全息倾斜 + 反光
     ========================================================================== */
  function tilt(el, maxX = 5, maxY = 7) {
    if (!fine) return;
    el.setAttribute("data-tilt", "");
    const glare = document.createElement("span"); glare.className = "glare"; glare.setAttribute("aria-hidden", "true"); el.appendChild(glare);
    el.addEventListener("pointermove", (e) => {
      if (!fx()) return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      el.classList.add("tilting");
      el.style.transform = `perspective(1000px) rotateX(${(-py * maxX).toFixed(2)}deg) rotateY(${(px * maxY).toFixed(2)}deg) translateZ(0)`;
      el.style.setProperty("--gx", `${(px + 0.5) * 100}%`); el.style.setProperty("--gy", `${(py + 0.5) * 100}%`);
    });
    el.addEventListener("pointerleave", () => { el.classList.remove("tilting"); el.style.transform = ""; });
  }
  $$(".proj a").forEach((el) => tilt(el, 4, 4));
  const aboutWin = $("#about .win"); if (aboutWin) tilt(aboutWin, 3, 4);
  const radar = $(".radar-wrap"); if (radar) tilt(radar, 10, 10);

  /* ==========================================================================
     4. 鼠标数据尾迹
     ========================================================================== */
  if (fine) {
    const c = document.createElement("canvas"); c.className = "trail"; c.setAttribute("aria-hidden", "true"); document.body.appendChild(c);
    const g = c.getContext("2d"); let parts = [], raf = 0, lx = null, ly = null;
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); c.width = innerWidth * d; c.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener("resize", size);
    const GL = "01<>/{}[]#*+=";
    addEventListener("pointermove", (e) => {
      if (!fx() || e.pointerType !== "mouse") return;
      const dist = lx == null ? 0 : Math.hypot(e.clientX - lx, e.clientY - ly);
      lx = e.clientX; ly = e.clientY;
      const n = Math.min(3, Math.floor(dist / 14));
      for (let i = 0; i < n; i++) parts.push({ x: e.clientX + (Math.random() - 0.5) * 8, y: e.clientY + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 0.6, vy: 0.4 + Math.random() * 0.9, life: 1, ch: GL[Math.floor(Math.random() * GL.length)] });
      if (parts.length > 160) parts.splice(0, parts.length - 160);
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
    function step() {
      g.clearRect(0, 0, innerWidth, innerHeight);
      const P = rgb();
      g.font = `600 11px "JetBrains Mono", monospace`;
      parts = parts.filter((p) => (p.life -= 0.022) > 0);
      parts.forEach((p) => { p.x += p.vx; p.y += p.vy; g.fillStyle = `rgba(${P},${(p.life * 0.75).toFixed(2)})`; g.fillText(p.ch, p.x, p.y); });
      raf = parts.length ? requestAnimationFrame(step) : 0;
    }
  }

  /* ==========================================================================
     5. 磁吸按钮
     ========================================================================== */
  if (fine) {
    $$(".btn, .tog, .proj-open, .log-filters button, .term-tip button").forEach((el) => {
      el.classList.add("magnet");
      el.addEventListener("pointermove", (e) => {
        if (!fx()) return;
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        el.style.translate = `${(dx * 0.22).toFixed(1)}px ${(dy * 0.32).toFixed(1)}px`;
      });
      el.addEventListener("pointerleave", () => { el.style.translate = ""; });
    });
  }

  /* ==========================================================================
     6. 状态面板：CPU / 网络曲线
     ========================================================================== */
  const BL = "▁▂▃▄▅▆▇█";
  const cpu = Array.from({ length: 12 }, () => 0.3), net = Array.from({ length: 12 }, () => 0.2);
  window.__statusExtra = () => {
    const c = Math.max(0.05, Math.min(1, cpu[cpu.length - 1] + (Math.random() - 0.48) * 0.35 + (fx() ? 0.05 : -0.1)));
    const n = Math.max(0.02, Math.min(1, Math.random() < 0.2 ? 0.6 + Math.random() * 0.4 : net[net.length - 1] * 0.6 + Math.random() * 0.2));
    cpu.push(c); cpu.shift(); net.push(n); net.shift();
    const bar = (a) => a.map((v) => BL[Math.min(7, Math.floor(v * 8))]).join("");
    return [`cpu  ${bar(cpu)} ${String(Math.round(c * 100)).padStart(3)}%`, `net  ${bar(net)} ${(n * 2.4).toFixed(1)}MB/s`];
  };
  T.statusTick();

  /* ==========================================================================
     7. 右键菜单
     ========================================================================== */
  const menu = document.createElement("div");
  menu.className = "ctx"; menu.setAttribute("role", "menu"); menu.hidden = true;
  const THEMES = ["green", "amber", "cyan"];
  const MENU = [
    { label: "复制本页链接", key: "C", run: async () => { try { await navigator.clipboard.writeText(location.href); T.toast("链接已复制"); } catch (e) { T.toast("复制失败"); } } },
    { label: "切换荧光色", key: "T", run: () => { const i = THEMES.indexOf(root.dataset.theme); T.setTheme(THEMES[(i + 1) % THEMES.length]); } },
    { label: "打开终端", key: "`", run: () => { T.goto("terminal"); setTimeout(() => term.input.focus({ preventScroll: true }), 500); } },
    { sep: true },
    { label: () => (fx() ? "关闭特效" : "开启特效"), key: "F", run: () => { T.setFx(!fx()); } },
    { label: () => (sfx.on ? "关闭音效" : "开启音效"), key: "S", run: () => { T.setSfx(!sfx.on); } },
    { label: "启动屏保", key: "Z", run: () => startSaver() },
    { label: "重新开机", key: "R", run: () => { scrollTo({ top: 0 }); T.boot(true); } },
    { sep: true },
    { label: "回到顶部", key: "↑", run: () => T.goto("top") },
  ];
  document.body.appendChild(menu);
  function openMenu(x, y) {
    menu.innerHTML = `<p class="ctx-head">${esc(USER)}@${esc(HOST)}</p>` + MENU.map((m, i) => m.sep ? `<hr />` : `<button type="button" role="menuitem" data-i="${i}"><span>${esc(typeof m.label === "function" ? m.label() : m.label)}</span><kbd>${esc(m.key)}</kbd></button>`).join("") + `<p class="ctx-foot">按住 Shift 右键可打开浏览器菜单</p>`;
    menu.hidden = false;
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.min(x, innerWidth - r.width - 8) + "px";
    menu.style.top = Math.min(y, innerHeight - r.height - 8) + "px";
    $("button", menu).focus({ preventScroll: true });
    sfx.click();
  }
  const closeMenu = () => { menu.hidden = true; };
  document.addEventListener("contextmenu", (e) => {
    if (e.shiftKey || e.target.closest("input, textarea, .term-body, .reader-body") || String(getSelection())) return;
    e.preventDefault(); openMenu(e.clientX, e.clientY);
  });
  menu.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (!b) return; closeMenu(); MENU[Number(b.dataset.i)].run(); });
  menu.addEventListener("keydown", (e) => {
    const items = $$("button", menu), i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); closeMenu(); }
  });
  addEventListener("pointerdown", (e) => { if (!menu.hidden && !e.target.closest(".ctx")) closeMenu(); });
  addEventListener("scroll", () => { if (!menu.hidden) closeMenu(); }, { passive: true });
  addEventListener("blur", closeMenu);

  /* ==========================================================================
     8. 屏保：字符隧道
     ========================================================================== */
  let saver = null, idleT = 0;
  const IDLE = 90000;
  function resetIdle() {
    clearTimeout(idleT);
    if (saver) stopSaver();
    idleT = setTimeout(() => { if (fx() && !T.isReaderOpen() && !gameActive && !document.hidden && $(".boot").hidden) startSaver(); }, IDLE);
  }
  ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"].forEach((ev) => addEventListener(ev, resetIdle, { passive: true }));
  resetIdle();
  function startSaver() {
    if (saver) return;
    const el = document.createElement("div"); el.className = "saver"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<canvas></canvas><div class="saver-core"><p class="saver-clock">00:00:00</p><p class="saver-name">${esc(NAME)}</p><p class="saver-tip">移动鼠标或按任意键返回</p></div>`;
    document.body.appendChild(el);
    const c = $("canvas", el), g = c.getContext("2d");
    const d = Math.min(devicePixelRatio || 1, 2);
    c.width = innerWidth * d; c.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0);
    const W = innerWidth, H = innerHeight, GL = "0123456789ABCDEF" + NAME;
    const stars = Array.from({ length: 420 }, () => ({ x: (Math.random() - 0.5) * W * 2, y: (Math.random() - 0.5) * H * 2, z: Math.random() * 1000 + 1, ch: GL[Math.floor(Math.random() * GL.length)] }));
    const s = { el, raf: 0, t0: performance.now(), armed: false };
    saver = s;
    setTimeout(() => { s.armed = true; }, 600);
    const clock = $(".saver-clock", el);
    const step = () => {
      if (saver !== s) return;
      const P = rgb(), t = (performance.now() - s.t0) / 1000;
      g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(0, 0, W, H);
      const cx = W / 2 + Math.sin(t * 0.3) * W * 0.06, cy = H / 2 + Math.cos(t * 0.23) * H * 0.06;
      stars.forEach((p) => {
        p.z -= 7;
        if (p.z < 1) { p.z = 1000; p.x = (Math.random() - 0.5) * W * 2; p.y = (Math.random() - 0.5) * H * 2; }
        const k = 300 / p.z, X = cx + p.x * k, Y = cy + p.y * k;
        if (X < -20 || X > W + 20 || Y < -20 || Y > H + 20) return;
        const a = Math.min(1, (1000 - p.z) / 700);
        g.font = `700 ${Math.max(6, 26 * k).toFixed(0)}px "JetBrains Mono", "Noto Sans SC", monospace`;
        g.fillStyle = p.z < 160 ? `rgba(235,255,245,${a})` : `rgba(${P},${a})`;
        g.fillText(p.ch, X, Y);
      });
      const n = new Date(); clock.textContent = `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}:${String(n.getSeconds()).padStart(2, "0")}`;
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
    requestAnimationFrame(() => el.classList.add("on"));
  }
  function stopSaver() {
    if (!saver || !saver.armed) return;
    const s = saver; saver = null;
    cancelAnimationFrame(s.raf);
    s.el.classList.remove("on");
    setTimeout(() => s.el.remove(), 400);
  }

  /* ==========================================================================
     9. 秘籍：↑↑↓↓←→←→BA
     ========================================================================== */
  const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let kpos = 0, god = false;
  addEventListener("keydown", (e) => {
    if (gameActive || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    kpos = k === KONAMI[kpos] ? kpos + 1 : k === KONAMI[0] ? 1 : 0;
    if (kpos === KONAMI.length) { kpos = 0; godMode(); }
  });
  async function godMode() {
    if (god) return; god = true;
    const prev = root.dataset.theme;
    root.dataset.theme = "red"; root.classList.add("godmode");
    rain.intensify(10000); globe.spin = 0.06; globe.vy = 0.08;
    T.toast("GOD MODE 已激活"); sfx.good();
    term.print("&gt;&gt;&gt; GOD MODE 已激活：10 秒内你无所不能。", "err");
    for (let i = 0; i < 6; i++) { T.burst(); await sleep(260); }
    await sleep(8400);
    root.classList.remove("godmode"); globe.spin = 0.0022;
    T.setTheme(prev, true); god = false;
    T.toast("GOD MODE 已结束");
  }

  /* ==========================================================================
     10. 终端新命令
     ========================================================================== */
  // 捕获按键直到 handler 返回 true
  function captureKeys(handler) {
    return new Promise((resolve) => {
      gameActive = true; term.input.disabled = true;
      const onKey = (e) => {
        if (e.metaKey || e.ctrlKey && e.key !== "c") return;
        const done = handler(e);
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Escape"].includes(e.key) || done) e.preventDefault();
        if (done) finish();
      };
      const finish = () => { removeEventListener("keydown", onKey, true); gameActive = false; term.input.disabled = false; term.input.focus({ preventScroll: true }); resolve(); };
      addEventListener("keydown", onKey, true);
      captureKeys.finish = finish;
    });
  }

  COMMANDS.neofetch = { desc: "系统信息", run() {
    const n = (t) => ITEMS.filter((x) => x.type === t).length;
    const logo = [
      "  ██████████████  ",
      "  ██    ██    ██  ",
      "  ██    ██    ██  ",
      "  ██████████████  ",
      "  ██    ██    ██  ",
      "  ██    ██    ██  ",
      "  ██████████████  ",
      "                  ",
    ];
    const ua = navigator.userAgent.match(/(Edg|Chrome|Firefox|Safari)\/[\d.]+/)?.[0] || "Browser";
    const info = [
      `<span class="hl">${esc(USER)}</span>@<span class="hl">${esc(HOST)}</span>`,
      "─".repeat(USER.length + HOST.length + 1),
      `<span class="hl">OS</span>: ${esc(HOST.toUpperCase())}_OS 5.0.26 x86_64`,
      `<span class="hl">Host</span>: ${esc(NAME)}`,
      `<span class="hl">Shell</span>: field-sh 1.0`,
      `<span class="hl">Resolution</span>: ${innerWidth}x${innerHeight}`,
      `<span class="hl">Theme</span>: ${esc(root.dataset.theme)}-phosphor`,
      `<span class="hl">Content</span>: ${n("project")} 项目, ${n("article")} 文章, ${n("video")} 视频, ${n("blog")} 博客`,
      `<span class="hl">Browser</span>: ${esc(ua)}`,
      `<span style="color:var(--p)">███</span><span style="color:var(--s)">███</span><span style="color:var(--t)">███</span><span style="color:#D7E7DE">███</span>`,
    ];
    const rows = Math.max(logo.length, info.length);
    term.print(Array.from({ length: rows }, (_, i) => `<span class="ok">${esc(logo[i] || " ".repeat(18))}</span>  ${info[i] || ""}`).join("\n"));
  } };

  COMMANDS.tree = { desc: "以树状列出全部内容", run() {
    const types = Object.keys(TYPE);
    const lines = ["~"];
    types.forEach((t, ti) => {
      const last = ti === types.length - 1, list = ITEMS.filter((x) => x.type === t);
      lines.push(`${last ? "└──" : "├──"} <span class="hl">${TYPE[t].dir}/</span>`);
      list.forEach((x, i) => lines.push(`${last ? "    " : "│   "}${i === list.length - 1 ? "└──" : "├──"} <button class="lnk" type="button" data-open="${x.slug}">${esc(x.slug)}</button> <span class="mute">${esc(x.title)}</span>`));
    });
    lines.push(`\n${types.length} directories, ${ITEMS.length} files`);
    term.print(lines.join("\n"));
  } };

  const FORTUNES = [SITE.quote, SITE.slogan, "先跑起来，再变好。", "写下来的经验，才算经验。", "生成变得廉价，选择就变得昂贵。", "离真实的问题越近，越不容易被替代。", "今天不想写代码？那就写下为什么。", "没有完美的工具，只有用熟的工具。", "慢一点没关系，方向对就行。"].filter(Boolean);
  COMMANDS.fortune = { desc: "随机一句话", run() {
    const f = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
    const w = Math.min(40, [...f].length * 2 + 2);
    term.print(` ${"_".repeat(w)}\n&lt; ${esc(f)} &gt;\n ${"‾".repeat(w)}\n        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||`, "ok");
  } };

  COMMANDS.top = { desc: "实时进程表（按 q 退出）", async run() {
    const box = term.print("", "");
    const procs = ITEMS.slice(0, 9).map((x, i) => ({ pid: 1000 + i * 37 + (x.slug.length * 7), cmd: `${TYPE[x.type].dir}/${x.slug}`, cpu: Math.random() * 30, mem: 0.5 + Math.random() * 6 }));
    let stop = false, frames = 0;
    const draw = () => {
      procs.forEach((p) => { p.cpu = Math.max(0, Math.min(99, p.cpu + (Math.random() - 0.5) * 14)); p.mem = Math.max(0.1, p.mem + (Math.random() - 0.5) * 0.4); });
      procs.sort((a, b) => b.cpu - a.cpu);
      const total = procs.reduce((s, p) => s + p.cpu, 0) / procs.length;
      box.innerHTML = `top - ${new Date().toLocaleTimeString()}  up ${Math.floor(performance.now() / 60000)} min,  load average: ${(total / 30).toFixed(2)}, ${(total / 34).toFixed(2)}, ${(total / 40).toFixed(2)}\n<span class="mute">按 q 退出</span>\n\n<span class="hl">  PID USER      %CPU  %MEM  COMMAND</span>\n` +
        procs.map((p) => `${String(p.pid).padStart(5)} ${USER.padEnd(9).slice(0, 9)} ${p.cpu.toFixed(1).padStart(5)} ${p.mem.toFixed(1).padStart(5)}  ${p.cpu > 50 ? `<span class="err">${esc(p.cmd)}</span>` : esc(p.cmd)}`).join("\n");
      term.body.scrollTop = term.body.scrollHeight;
    };
    draw();
    const timer = setInterval(() => { draw(); if (++frames > 40) { stop = true; captureKeys.finish?.(); } }, 500);
    await captureKeys((e) => stop || e.key === "q" || e.key === "Q" || e.key === "Escape" || (e.ctrlKey && e.key === "c"));
    clearInterval(timer);
    term.print("top 已退出", "mute");
  } };

  COMMANDS.snake = { desc: "贪吃蛇（方向键或 WASD，q 退出）", async run() {
    const W = 30, H = 14;
    const box = term.print("", "game");
    let snake = [[8, 7], [7, 7], [6, 7]], dir = [1, 0], next = [1, 0], food = null, score = 0, dead = false, quit = false;
    const best = Number(store.get("term-snake-best", "0"));
    const place = () => { do { food = [Math.floor(Math.random() * W), Math.floor(Math.random() * H)]; } while (snake.some((s) => s[0] === food[0] && s[1] === food[1])); };
    place();
    const render = () => {
      const grid = Array.from({ length: H }, () => Array(W).fill(" "));
      grid[food[1]][food[0]] = '<span class="err">◆</span>';
      snake.forEach(([x, y], i) => { grid[y][x] = i ? '<span class="ok">█</span>' : '<span class="hl">█</span>'; });
      box.innerHTML = `<span class="mute">SNAKE  分数 ${score}  最高 ${Math.max(best, score)}  （方向键 / WASD，q 退出）</span>\n┌${"─".repeat(W)}┐\n` + grid.map((r) => "│" + r.join("") + "│").join("\n") + `\n└${"─".repeat(W)}┘`;
      term.body.scrollTop = term.body.scrollHeight;
    };
    render();
    // 触屏滑动
    let ts = null;
    const onTs = (e) => { ts = [e.touches[0].clientX, e.touches[0].clientY]; };
    const onTe = (e) => { if (!ts) return; const dx = e.changedTouches[0].clientX - ts[0], dy = e.changedTouches[0].clientY - ts[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) setDir(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]); ts = null; };
    box.addEventListener("touchstart", onTs, { passive: true }); box.addEventListener("touchend", onTe);
    const setDir = (d) => { if (d[0] !== -dir[0] || d[1] !== -dir[1]) next = d; };
    const timer = setInterval(() => {
      dir = next;
      const head = [snake[0][0] + dir[0], snake[0][1] + dir[1]];
      if (head[0] < 0 || head[1] < 0 || head[0] >= W || head[1] >= H || snake.some((s) => s[0] === head[0] && s[1] === head[1])) { dead = true; captureKeys.finish?.(); return; }
      snake.unshift(head);
      if (head[0] === food[0] && head[1] === food[1]) { score += 10; sfx.good(); place(); } else snake.pop();
      render();
    }, 110);
    await captureKeys((e) => {
      const k = e.key.toLowerCase();
      if (k === "q" || k === "escape" || (e.ctrlKey && k === "c")) { quit = true; return true; }
      if (k === "arrowup" || k === "w") setDir([0, -1]);
      else if (k === "arrowdown" || k === "s") setDir([0, 1]);
      else if (k === "arrowleft" || k === "a") setDir([-1, 0]);
      else if (k === "arrowright" || k === "d") setDir([1, 0]);
      return dead;
    });
    clearInterval(timer);
    if (score > best) store.set("term-snake-best", String(score));
    if (dead) { sfx.bad(); T.burst(); }
    term.print(quit ? `已退出。分数 ${score}` : `GAME OVER　分数 ${score}${score > best ? "　新纪录！" : `　最高 ${best}`}　再来一局：<button class="lnk" type="button" data-run="snake">snake</button>`, dead ? "err" : "mute");
  } };

  COMMANDS.saver = { desc: "立即启动屏保", run() { term.print("屏保启动中 …", "mute"); setTimeout(startSaver, 400); } };

  // 欢迎语里提示新玩法
  term.print(`新玩法：<button class="lnk" type="button" data-run="snake">snake</button> <button class="lnk" type="button" data-run="neofetch">neofetch</button> <button class="lnk" type="button" data-run="top">top</button> <button class="lnk" type="button" data-run="tree">tree</button> <button class="lnk" type="button" data-run="fortune">fortune</button>`, "mute");
  const tip = $(".term-tip");
  if (tip) tip.insertAdjacentHTML("beforeend", ` <button type="button" data-run="snake">snake</button> <button type="button" data-run="neofetch">neofetch</button>`);
})();
