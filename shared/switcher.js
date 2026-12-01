/* ==========================================================================
   风格切换器（十五种风格 + 入口页共用）
   · 每个风格右下角一个"切换风格"按钮，Alt+S 也能打开
   · 切换时保持正在看的内容（文章、列表、关于页）
   · 目标风格的底色从点击处铺满屏幕，到达后再收回
   不需要改动这个文件。
   ========================================================================== */
(function () {
  "use strict";

  const STYLES = [
    { id: "field", folder: "v1-field", name: "麦田", en: "FIELD", desc: "雾绿底色，首屏是一片会随鼠标起风的麦田，田字格就是导航。", bg: "#EEF1EA", fg: "#1D2A23", accent: "#E3B12C", font: '"Noto Serif SC", "Songti SC", serif', weight: 900 },
    { id: "metro", folder: "v2-metro", name: "线路图", en: "METRO", desc: "每件作品是一站，四条线路按时间延伸，标签就是换乘站。", bg: "#F1F3F6", fg: "#10182B", accent: "#E5432D", font: '"Noto Sans SC", "PingFang SC", sans-serif', weight: 900 },
    { id: "stars", folder: "v3-stars", name: "星图", en: "STARS", desc: "作品连成星座，星光按恒星光谱着色，点一颗星跃迁进入。", bg: "#060914", fg: "#F1EBDD", accent: "#FFD27D", font: '"Noto Serif SC", "Songti SC", serif', weight: 900 },
    { id: "digital", folder: "v4-digital", name: "数字", en: "DIGITAL", desc: "几千个字符粒子拼成大字并不断重组，标题先乱码再解码。", bg: "#070B14", fg: "#DCE6F7", accent: "#4DA3FF", font: '"JetBrains Mono", "Noto Sans SC", monospace', weight: 700 },
    { id: "klein", group: "philo", folder: "v6-klein", name: "克莱因瓶", en: "KLEIN", desc: "一只在第四维旋转的玻璃瓶，没有里外之分。", bg: "#EEF2F3", fg: "#0E1A1F", accent: "#0796A6", font: '"Noto Sans SC", "PingFang SC", sans-serif', weight: 300 },
    { id: "taiji", group: "philo", folder: "v7-taiji", name: "太极", en: "TAIJI", desc: "墨在阴阳里流动，六十四卦就是 0 到 63。", bg: "#ECEAE3", fg: "#141414", accent: "#B23A2B", font: '"Ma Shan Zheng", "Noto Serif SC", serif', weight: 400 },
    { id: "abyss", group: "philo", folder: "v8-abyss", name: "无尽深渊", en: "ABYSS", desc: "舷窗套舷窗，无限下坠，深处有一只眼睛在看你。", bg: "#02090D", fg: "#D8F3F5", accent: "#3CF2E2", font: '"Noto Serif SC", "Songti SC", serif', weight: 200 },
    { id: "mobius", group: "philo", folder: "v9-mobius", name: "莫比乌斯环", en: "MÖBIUS", desc: "作品印在只有一面的纸带上，小蚂蚁永远翻不过边。", bg: "#D9DCE3", fg: "#0E1116", accent: "#1F2BD8", font: '"Noto Sans SC", "PingFang SC", sans-serif', weight: 900 },
    { id: "penrose", group: "philo", folder: "v10-penrose", name: "彭罗斯阶梯", en: "PENROSE", desc: "一直往上爬，回到原地；背景是永远升高的音阶。", bg: "#C9D1D3", fg: "#1C2A30", accent: "#2346B8", font: '"Noto Serif SC", "Songti SC", serif', weight: 900 },
    { id: "dream", group: "philo", folder: "v11-dream", name: "庄周梦蝶", en: "DREAM", desc: "醒着和梦里两个样子，进来时随机，你分不清。", bg: "#ECEBEF", fg: "#1D1B26", accent: "#6E4BF2", font: '"ZCOOL XiaoWei", "Noto Serif SC", serif', weight: 400 },
    { id: "kunpeng", group: "philo", folder: "v12-kunpeng", name: "鲲鹏", en: "KUNPENG", desc: "白天大鹏扶摇九万里，夜里大鲲潜在北冥。", bg: "#CFE0EC", fg: "#12202E", accent: "#C8902E", font: '"Liu Jian Mao Cao", "Noto Serif SC", cursive', weight: 400 },
    { id: "ouroboros", group: "philo", folder: "v13-ouroboros", name: "衔尾蛇", en: "OUROBOROS", desc: "蛇身上流过的是这一页自己的源代码，它一直在吃自己的尾巴。", bg: "#D9CCAE", fg: "#2A1E14", accent: "#A3271B", font: '"Noto Serif SC", "Songti SC", serif', weight: 900 },
    { id: "recurrence", group: "philo", folder: "v14-recurrence", name: "永恒轮回", en: "RECURRENCE", desc: "日晷每转一圈，过去的你就把刚才的动作重演一遍。", bg: "#E9EEF2", fg: "#14161B", accent: "#5B4BC4", font: '"Noto Serif SC", "Songti SC", serif', weight: 300 },
    { id: "infinity", group: "philo", folder: "v15-infinity", name: "无限符号", en: "INFINITY", desc: "黑板上的粉笔 ∞，列表页是住满了也能再住人的无穷旅馆。", bg: "#1E2B26", fg: "#F1EFE6", accent: "#F2E394", font: '"Long Cang", "Noto Serif SC", cursive', weight: 400 },
    { id: "terminal", folder: "v5-terminal", name: "终端", en: "TERMINAL", desc: "开机自检、3D 网络球、能玩贪吃蛇的终端和三种荧光色。", bg: "#020604", fg: "#33FF99", accent: "#33FF99", font: '"JetBrains Mono", "Noto Sans SC", monospace', weight: 800 },
  ];
  // 先放前五种风格，再放哲学世界
  STYLES.sort((a, b) => (a.group === "philo") - (b.group === "philo"));
  const BY_ID = Object.fromEntries(STYLES.map((s) => [s.id, s]));
  const CUR = window.STYLE_ID || "hub";
  const IS_HUB = CUR === "hub";
  const BASE = IS_HUB ? "" : "../";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } },
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  if (!IS_HUB) store.set("site-style", CUR);

  /* ---------- 页面位置在不同风格之间的映射 ---------- */
  function logical(hash) {
    let m;
    if ((m = hash.match(/^#\/p\/([^/?#]+)/))) return { k: "item", v: m[1] };
    if (CUR === "terminal") {
      const h = hash.slice(1);
      if (h === "projects") return { k: "list", v: "projects" };
      if (h === "about" || h === "skills" || h === "contact") return { k: "about" };
      return { k: "home" };
    }
    if ((m = hash.match(/^#\/(projects|articles|videos|blog)$/))) return { k: "list", v: m[1] };
    if (hash === "#/about") return { k: "about" };
    if ((m = hash.match(/^#\/tag\/(.+)$/))) return { k: "tag", v: m[1] };
    return { k: "home" };
  }
  function toHash(id, L) {
    if (L.k === "item") return `#/p/${L.v}`;
    if (id === "terminal") return L.k === "list" ? (L.v === "projects" ? "#projects" : "#content") : L.k === "about" ? "#about" : L.k === "tag" ? "#content" : "";
    if (L.k === "list") return `#/${L.v}`;
    if (L.k === "about") return "#/about";
    if (L.k === "tag") return `#/tag/${L.v}`;
    return "";
  }
  function urlFor(id) {
    const s = BY_ID[id];
    return `${BASE}${s.folder}/index.html${IS_HUB ? "" : toHash(id, logical(location.hash))}`;
  }

  /* ---------- 缩略图（纯 SVG，各风格的"签名"画面） ---------- */
  function art(id) {
    let seed = 7 + id.length * 13;
    const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const W = 200, H = 260;
    let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`;
    if (id === "field") {
      s += `<rect width="${W}" height="${H}" fill="#EEF1EA"/>`;
      s += `<g transform="translate(112 46)"><rect width="64" height="64" fill="#F8F9F5" stroke="#1D2A23" stroke-width="5"/><path d="M32 0v64M0 32h64" stroke="#1D2A23" stroke-width="5"/><rect x="35" y="3" width="26" height="26" fill="#E3B12C" opacity=".85"/></g>`;
      s += `<text x="18" y="92" font-family="Noto Serif SC, serif" font-weight="900" font-size="46" fill="#1D2A23">田</text>`;
      for (let i = 0; i < 90; i++) { const x = r() * W, h = 50 + r() * 90, b = (r() - 0.5) * 26; s += `<path d="M${x.toFixed(1)} ${H} Q${(x + b * 0.2).toFixed(1)} ${(H - h * 0.5).toFixed(1)} ${(x + b).toFixed(1)} ${(H - h).toFixed(1)}" stroke="${r() < 0.5 ? "#5E8A5F" : "#2F5539"}" stroke-opacity="${(0.4 + r() * 0.6).toFixed(2)}" stroke-width="${(0.8 + r()).toFixed(1)}" fill="none"/>`; if (r() < 0.08) s += `<circle cx="${(x + b).toFixed(1)}" cy="${(H - h).toFixed(1)}" r="2.6" fill="#E3B12C"/>`; }
    } else if (id === "metro") {
      s += `<rect width="${W}" height="${H}" fill="#FFFFFF"/>`;
      const cols = ["#E5432D", "#2C5BE8", "#9B3CC4", "#0E9F86"];
      cols.forEach((c, i) => {
        const y = 70 + i * 42, ty = 130 + (i - 1.5) * 7;
        s += `<path d="M-5 ${ty} H22 L${22 + Math.abs(y - ty)} ${y} H${W + 5}" stroke="${c}" stroke-width="7" fill="none" stroke-linejoin="round"/>`;
        for (let k = 0; k < 3; k++) { const x = 95 + k * 38 + (i % 2) * 18; s += `<circle cx="${x}" cy="${y}" r="5.5" fill="#fff" stroke="${c}" stroke-width="3.5"/>`; }
      });
      s += `<rect x="12" y="20" width="10" height="${H - 40}" fill="none"/><rect x="146" y="214" width="46" height="16" rx="3" fill="#FFC629"/><text x="169" y="225.5" text-anchor="middle" font-size="8" font-weight="700" fill="#10182B" font-family="sans-serif">最新一站</text>`;
    } else if (id === "stars") {
      s += `<defs><radialGradient id="sg" cx="70%" cy="20%" r="90%"><stop offset="0" stop-color="#1A1F4A"/><stop offset="1" stop-color="#060914"/></radialGradient><radialGradient id="sgl"><stop offset="0" stop-color="#FFD27D"/><stop offset=".3" stop-color="#FFD27D" stop-opacity=".35"/><stop offset="1" stop-color="#FFD27D" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#sg)"/>`;
      for (let i = 0; i < 120; i++) s += `<circle cx="${(r() * W).toFixed(1)}" cy="${(r() * H).toFixed(1)}" r="${(0.3 + r() * 0.9).toFixed(2)}" fill="#fff" opacity="${(0.3 + r() * 0.7).toFixed(2)}"/>`;
      const pts = [[40, 70], [78, 52], [120, 84], [150, 60], [168, 110]];
      s += `<polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="#FFD27D" stroke-opacity=".55" stroke-dasharray="3 3"/>`;
      pts.forEach((p, i) => { s += `<circle cx="${p[0]}" cy="${p[1]}" r="${i === 2 ? 16 : 9}" fill="url(#sgl)"/><circle cx="${p[0]}" cy="${p[1]}" r="${i === 2 ? 2.4 : 1.6}" fill="#fff"/>`; });
      s += `<path d="M108 84h24M120 72v24" stroke="#FFD27D" stroke-opacity=".8"/>`;
      const p2 = [[50, 170], [86, 196], [70, 226]];
      s += `<polyline points="${p2.map((p) => p.join(",")).join(" ")}" fill="none" stroke="#8FA8FF" stroke-opacity=".5" stroke-dasharray="3 3"/>`;
      p2.forEach((p) => { s += `<circle cx="${p[0]}" cy="${p[1]}" r="1.8" fill="#C9D4FF"/>`; });
      s += `<line x1="170" y1="150" x2="120" y2="176" stroke="#fff" stroke-opacity=".7"/>`;
    } else if (id === "digital") {
      s += `<rect width="${W}" height="${H}" fill="#070B14"/>`;
      const G = "0123456789ABCDEF";
      for (let y = 14; y < H; y += 13) for (let x = 6; x < W; x += 11) { if (r() < 0.35) s += `<text x="${x}" y="${y}" font-family="monospace" font-size="9" fill="#82B9FF" fill-opacity="${(0.08 + r() * 0.18).toFixed(2)}">${G[Math.floor(r() * 16)]}</text>`; }
      // 由点阵组成的"01"
      const glyph = ["0111001100", "1001010100", "1001000100", "1001000100", "0111001110"];
      glyph.forEach((row, yy) => [...row].forEach((c, xx) => { if (c === "1") for (let k = 0; k < 3; k++) s += `<text x="${(40 + xx * 13 + r() * 6).toFixed(1)}" y="${(96 + yy * 16 + r() * 8).toFixed(1)}" font-family="monospace" font-weight="700" font-size="9" fill="${r() < 0.12 ? "#FF7A45" : "#4DA3FF"}">${G[Math.floor(r() * 16)]}</text>`; }));
      s += `<rect x="18" y="200" width="164" height="2" fill="#4DA3FF" opacity=".6"/><rect x="18" y="210" width="${(60 + r() * 80).toFixed(0)}" height="6" fill="#FF7A45" opacity=".8"/>`;
    } else if (id === "klein") {
      s += `<defs><linearGradient id="kgA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7FE7F0"/><stop offset=".5" stop-color="#0796A6"/><stop offset="1" stop-color="#FFB38F"/></linearGradient></defs><rect width="${W}" height="${H}" fill="#EEF2F3"/>`;
      for (let gx = 0; gx <= W; gx += 20) s += `<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="#0E1A1F" stroke-opacity=".06"/>`;
      for (let gy = 0; gy <= H; gy += 20) s += `<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="#0E1A1F" stroke-opacity=".06"/>`;
      s += `<path d="M100 214c-40 0-58-26-58-60 0-34 18-50 34-66 10-10 14-20 14-34 0-18 12-30 28-30s28 12 28 32c0 26-18 34-18 62 0 22 24 26 24 50" fill="none" stroke="url(#kgA)" stroke-width="14" stroke-linecap="round" opacity=".55"/><path d="M100 214c-40 0-58-26-58-60 0-34 18-50 34-66 10-10 14-20 14-34 0-18 12-30 28-30s28 12 28 32c0 26-18 34-18 62 0 22 24 26 24 50" fill="none" stroke="#0E1A1F" stroke-opacity=".35" stroke-width="1"/><ellipse cx="100" cy="236" rx="60" ry="7" fill="#0E1A1F" opacity=".08"/>`;
    } else if (id === "taiji") {
      s += `<rect width="${W}" height="${H}" fill="#ECEAE3"/><g transform="translate(100 118)"><circle r="56" fill="#ECEAE3" stroke="#141414" stroke-width="1.5"/><path d="M0-56a56 56 0 0 1 0 112 28 28 0 0 1 0-56 28 28 0 0 0 0-56z" fill="#141414" transform="rotate(-30)"/><g transform="rotate(-30)"><circle cy="-28" r="7" fill="#141414"/><circle cy="28" r="7" fill="#ECEAE3"/></g>`;
      ["111", "011", "010", "001", "000", "100", "101", "110"].forEach((b, i) => { s += `<g transform="rotate(${i * 45})">`; for (let k = 0; k < 3; k++) { const y = -66 - k * 6; s += b[k] === "1" ? `<rect x="-9" y="${y}" width="18" height="3.4" fill="#141414"/>` : `<rect x="-9" y="${y}" width="7" height="3.4" fill="#141414"/><rect x="2" y="${y}" width="7" height="3.4" fill="#141414"/>`; } s += `</g>`; });
      s += `</g><rect x="150" y="206" width="30" height="30" rx="2" fill="#B23A2B"/><text x="165" y="228" text-anchor="middle" font-family="Ma Shan Zheng, serif" font-size="20" fill="#ECEAE3">易</text>`;
    } else if (id === "abyss") {
      s += `<rect width="${W}" height="${H}" fill="#02090D"/>`;
      let rr = 150, ang = 0;
      for (let k = 0; k < 10; k++) { s += `<circle cx="${(100 + Math.cos(ang) * k * 2).toFixed(1)}" cy="${(130 + Math.sin(ang) * k * 2).toFixed(1)}" r="${rr.toFixed(1)}" fill="none" stroke="${k % 2 ? "#3CF2E2" : "#E94BFF"}" stroke-opacity="${(0.6 - k * 0.04).toFixed(2)}" stroke-width="${k ? 1 : 2}"/>`; rr *= 0.72; ang += 0.8; }
      s += `<path d="M86 130q14-10 28 0q-14 10-28 0z" fill="#061A20" stroke="#3CF2E2"/><circle cx="100" cy="130" r="4" fill="#E94BFF"/>`;
      for (let i = 0; i < 50; i++) s += `<rect x="${(r() * W).toFixed(1)}" y="${(r() * H).toFixed(1)}" width="1.2" height="1.2" fill="#BFEFF0" opacity="${(0.2 + r() * 0.5).toFixed(2)}"/>`;
    } else if (id === "mobius") {
      s += `<rect width="${W}" height="${H}" fill="#D9DCE3"/><g transform="translate(100 125)">`;
      const pts = []; for (let i = 0; i < 80; i++) { const u = (i / 80) * Math.PI * 2, u2 = ((i + 1) / 80) * Math.PI * 2; const P = (uu, v) => { const rr = 1 + v * 0.42 * Math.cos(uu / 2); return [rr * Math.cos(uu) * 62, rr * Math.sin(uu) * 24 + v * 0.42 * Math.sin(uu / 2) * 50]; }; const q = [P(u, -1), P(u2, -1), P(u2, 1), P(u, 1)]; const sh = Math.round(160 + 90 * Math.abs(Math.cos(u / 2))); pts.push(`<path d="M${q.map((p) => p.map((z) => z.toFixed(1)).join(" ")).join("L")}Z" fill="${i % 10 ? `rgb(${sh},${sh},${sh + 4})` : "#1F2BD8"}" stroke="#0E1116" stroke-opacity=".08" stroke-width=".5"/>`); }
      s += pts.join("") + `<circle cx="58" cy="10" r="4" fill="#E5322D"/></g>`;
    } else if (id === "penrose") {
      s += `<rect width="${W}" height="${H}" fill="#C9D1D3"/>`;
      const iso = (x, y, z) => [100 + (x - y) * 8.6, 70 + (x + y) * 5 - z * 10];
      const cells = []; let cx = 0, cy = 0; const mv = [...Array(12).fill([1, 0]), ...Array(12).fill([0, 1]), ...Array(6).fill([-1, 0]), ...Array(6).fill([0, -1])];
      for (let i = 0; i < 36; i++) { cells.push([cx, cy, i / 6]); cx += mv[i][0]; cy += mv[i][1]; }
      cells.sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([x, y, z]) => { const P = (a, b, c) => iso(a, b, c).map((v) => v.toFixed(1)).join(" "); s += `<path d="M${P(x, y + 1, z)}L${P(x + 1, y + 1, z)}L${P(x + 1, y + 1, -6)}L${P(x, y + 1, -6)}Z" fill="#B7C2C5" stroke="#1C2A30" stroke-opacity=".4" stroke-width=".4"/><path d="M${P(x + 1, y, z)}L${P(x + 1, y + 1, z)}L${P(x + 1, y + 1, -6)}L${P(x + 1, y, -6)}Z" fill="#8E9DA3" stroke="#1C2A30" stroke-opacity=".4" stroke-width=".4"/><path d="M${P(x, y, z)}L${P(x + 1, y, z)}L${P(x + 1, y + 1, z)}L${P(x, y + 1, z)}Z" fill="#EEF0EC" stroke="#1C2A30" stroke-opacity=".5" stroke-width=".4"/>`; });
    } else if (id === "dream") {
      s += `<defs><linearGradient id="drA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ECEBEF"/><stop offset=".5" stop-color="#ECEBEF"/><stop offset=".5" stop-color="#E8DEFF"/><stop offset="1" stop-color="#FFE0F0"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#drA)"/>`;
      let d = ""; for (let i = 0; i <= 600; i++) { const t = (i / 600) * 12 * Math.PI, rr = Math.exp(Math.sin(t)) - 2 * Math.cos(4 * t) + Math.pow(Math.sin((2 * t - Math.PI) / 24), 5); d += (i ? "L" : "M") + (100 + Math.sin(t) * rr * 17).toFixed(1) + " " + (125 - Math.cos(t) * rr * 17).toFixed(1); }
      s += `<path d="${d}" fill="none" stroke="#6E4BF2" stroke-width="1.2"/><text x="40" y="232" font-family="ZCOOL XiaoWei, serif" font-size="30" fill="#1D1B26">周</text><text x="140" y="232" font-family="ZCOOL XiaoWei, serif" font-size="30" fill="#E0508E">蝶</text>`;
    } else if (id === "kunpeng") {
      s += `<defs><linearGradient id="kpA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5C96CD"/><stop offset=".5" stop-color="#EADDB8"/><stop offset=".5" stop-color="#14345C"/><stop offset="1" stop-color="#020814"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#kpA)"/>`;
      s += `<path d="M60 92 L118 52 L106 70 L150 40 L128 72 L96 96 Z" fill="#12202E"/><path d="M58 92 L40 80 L46 96 L36 106Z" fill="#12202E"/>`;
      s += `<path d="M30 190 Q90 160 160 180 Q175 186 168 192 Q100 214 30 196 L14 182 L18 194 L12 206Z" fill="#091526" stroke="#8FD3FF" stroke-opacity=".6"/><circle cx="160" cy="186" r="1.6" fill="#E8F1FF"/>`;
      for (let i = 0; i < 8; i++) s += `<circle cx="${30 + r() * 150}" cy="${140 + r() * 100}" r="${1 + r() * 2}" fill="none" stroke="#8FD3FF" stroke-opacity=".5"/>`;
    } else if (id === "ouroboros") {
      s += `<rect width="${W}" height="${H}" fill="#D9CCAE"/><circle cx="100" cy="125" r="84" fill="none" stroke="#2A1E14" stroke-opacity=".25"/>`;
      for (let i = 0; i < 60; i++) { const k = i / 60, a = -Math.PI / 2 - k * Math.PI * 2 * 0.97, w = 13 * (1 - Math.pow(Math.max(0, k - 0.55) / 0.45, 1.4) * 0.7); s += `<circle cx="${(100 + Math.cos(a) * 62).toFixed(1)}" cy="${(125 + Math.sin(a) * 62).toFixed(1)}" r="${w.toFixed(1)}" fill="${i % 8 < 4 ? "#3E7B63" : "#2F6150"}" stroke="#2A1E14" stroke-width=".6"/>`; }
      s += `<g transform="translate(100 63) rotate(18)"><path d="M0 -14 Q22 -16 30 -4 L17 0 L28 6 Q22 15 0 14Z" fill="#3E7B63" stroke="#2A1E14"/><path d="M30 -4 L17 0 L28 6Z" fill="#A3271B"/><circle cx="16" cy="-7" r="3.4" fill="#B8862B" stroke="#2A1E14"/></g>`;
    } else if (id === "recurrence") {
      s += `<rect width="${W}" height="${H}" fill="#E9EEF2"/><circle cx="100" cy="125" r="76" fill="#F7F8FA" stroke="#14161B" stroke-opacity=".6"/>`;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; s += `<line x1="${(100 + Math.cos(a) * 62).toFixed(1)}" y1="${(125 + Math.sin(a) * 62).toFixed(1)}" x2="${(100 + Math.cos(a) * 70).toFixed(1)}" y2="${(125 + Math.sin(a) * 70).toFixed(1)}" stroke="#14161B" stroke-width="1.4"/>`; }
      s += `<path d="M100 125 L100 61 A64 64 0 0 1 152 162 Z" fill="#E3A21A" opacity=".18"/><line x1="100" y1="125" x2="152" y2="162" stroke="#28244F" stroke-width="5" stroke-linecap="round"/>`;
      for (let k = 0; k < 3; k++) s += `<path d="M${60 + k * 12} ${150 - k * 20} q20 -30 40 -6 t40 -10" fill="none" stroke="#5B4BC4" stroke-opacity="${0.25 + k * 0.2}" stroke-width="1.4"/>`;
      s += `<circle cx="100" cy="125" r="6" fill="#E3A21A" stroke="#14161B"/>`;
    } else if (id === "infinity") {
      s += `<rect width="${W}" height="${H}" fill="#1E2B26"/>`;
      let d = ""; for (let i = 0; i <= 120; i++) { const t = (i / 120) * Math.PI * 2, sn = Math.sin(t), c = Math.cos(t), q = 1 + sn * sn; d += (i ? "L" : "M") + (100 + (78 * c) / q).toFixed(1) + " " + (120 + (78 * sn * c) / q).toFixed(1); }
      s += `<path d="${d}" fill="none" stroke="#F1EFE6" stroke-width="5" stroke-linecap="round" opacity=".85"/><circle cx="48" cy="104" r="5" fill="#F2E394"/><circle cx="150" cy="138" r="5" fill="#9ED3F2"/><circle cx="128" cy="100" r="4" fill="#F2A7B5"/><text x="30" y="222" font-family="Long Cang, cursive" font-size="22" fill="#F2E394" opacity=".8">∞ + 1 = ∞</text>`;
    } else if (id === "terminal") {
      s += `<rect width="${W}" height="${H}" fill="#020604"/>`;
      for (let i = 0; i < 18; i++) { const x = r() * W, l = 20 + r() * 60, y = r() * H; s += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + l).toFixed(1)}" stroke="#33FF99" stroke-opacity="${(0.08 + r() * 0.2).toFixed(2)}" stroke-width="3"/>`; }
      s += `<g fill="none" stroke="#33FF99" stroke-opacity=".55"><circle cx="100" cy="120" r="58"/><ellipse cx="100" cy="120" rx="58" ry="20"/><ellipse cx="100" cy="120" rx="20" ry="58"/><ellipse cx="100" cy="120" rx="44" ry="58"/><ellipse cx="100" cy="120" rx="58" ry="40"/></g>`;
      s += `<ellipse cx="100" cy="120" rx="84" ry="26" fill="none" stroke="#33FF99" stroke-opacity=".3" stroke-dasharray="2 5" transform="rotate(-20 100 120)"/><circle cx="174" cy="96" r="3" fill="#FF3D8B"/>`;
      s += `<text x="14" y="214" font-family="monospace" font-size="10" fill="#33FF99">&gt; ACCESS GRANTED</text><text x="14" y="230" font-family="monospace" font-size="10" fill="#33FF99" fill-opacity=".55">$ snake_</text>`;
      s += `<path d="M8 8h12M8 8v12M192 8h-12M192 8v12M8 252h12M8 252v-12M192 252h-12M192 252v-12" stroke="#33FF99" stroke-opacity=".5"/>`;
      for (let y = 0; y < H; y += 3) s += `<rect y="${y}" width="${W}" height="1" fill="#000" opacity=".25"/>`;
    }
    return s + `</svg>`;
  }

  /* ---------- 转场 ---------- */
  function go(id, origin) {
    const s = BY_ID[id]; if (!s) return;
    const url = urlFor(id);
    if (!IS_HUB && id === CUR) { closePanel(); return; }
    store.set("site-style", id);
    const r = origin && origin.getBoundingClientRect ? origin.getBoundingClientRect() : null;
    const x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight / 2;
    if (reduce) { location.href = url; return; }
    const ov = document.createElement("div");
    ov.className = "sw-ov";
    ov.style.cssText = `--x:${x}px;--y:${y}px;background:${s.bg};color:${s.fg}`;
    ov.innerHTML = `<div class="sw-ov-core"><p class="sw-ov-en" style="color:${s.accent}">${esc(s.en)}</p><p class="sw-ov-name" style="font-family:${s.font};font-weight:${s.weight}">${esc(s.name)}</p><p class="sw-ov-sub">正在切换风格</p></div>`;
    document.body.appendChild(ov);
    try { sessionStorage.setItem("sw-arrive", JSON.stringify({ id, bg: s.bg, fg: s.fg, accent: s.accent, t: Date.now() })); } catch (e) { /* 忽略 */ }
    requestAnimationFrame(() => ov.classList.add("in"));
    setTimeout(() => { location.href = url; }, 720);
  }
  // 到达：把铺满屏幕的颜色收回去
  function arrive() {
    let a = null;
    try { a = JSON.parse(sessionStorage.getItem("sw-arrive") || "null"); sessionStorage.removeItem("sw-arrive"); } catch (e) { /* 忽略 */ }
    const pre = document.getElementById("sw-pre");
    if (!a || Date.now() - a.t > 8000) { document.documentElement.classList.remove("sw-arriving"); pre?.remove(); return; }
    const s = BY_ID[a.id] || a;
    const ov = document.createElement("div");
    ov.className = "sw-ov in";
    ov.style.cssText = `--x:50vw;--y:50vh;background:${a.bg};color:${a.fg}`;
    ov.innerHTML = `<div class="sw-ov-core"><p class="sw-ov-en" style="color:${a.accent}">${esc(s.en || "")}</p><p class="sw-ov-name" style="font-family:${s.font || "inherit"};font-weight:${s.weight || 900}">${esc(s.name || "")}</p></div>`;
    document.body.appendChild(ov);
    document.documentElement.classList.remove("sw-arriving"); pre?.remove();
    setTimeout(() => { ov.classList.remove("in"); ov.classList.add("out"); }, 140);
    setTimeout(() => ov.remove(), 1100);
  }

  /* ---------- 样式 ---------- */
  const css = `
  .sw-btn{position:fixed;right:20px;bottom:48px;z-index:2147483000;display:flex;align-items:center;gap:10px;height:40px;padding:0 14px 0 10px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(14,17,22,.82);color:#E8ECF2;font:500 13px/1 "Noto Sans SC","PingFang SC",system-ui,sans-serif;cursor:pointer;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 10px 30px -10px rgba(0,0,0,.5);transition:transform .25s cubic-bezier(.2,.7,.2,1),border-color .2s}
  .sw-btn:hover{transform:translateY(-2px);border-color:rgba(255,255,255,.4)}
  .sw-btn:focus-visible{outline:2px solid #FFC629;outline-offset:3px}
  .sw-dots{display:flex}
  .sw-dots i{width:12px;height:12px;border-radius:50%;margin-left:-4px;border:2px solid rgba(14,17,22,.9)}
  .sw-dots i:first-child{margin-left:0}
  .sw-btn kbd{font:11px/1 ui-monospace,monospace;opacity:.55;border:1px solid rgba(255,255,255,.25);border-radius:4px;padding:3px 5px}
  .sw-panel{position:fixed;inset:0;z-index:2147483200;display:grid;place-items:center;padding:20px;font-family:"Noto Sans SC","PingFang SC",system-ui,sans-serif}
  .sw-panel[hidden]{display:none}
  .sw-scrim{position:absolute;inset:0;background:rgba(6,8,12,.66);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
  .sw-box{position:relative;width:min(1040px,100%);max-height:calc(100vh - 40px);overflow:auto;background:#0E1116;color:#E8ECF2;border:1px solid rgba(255,255,255,.1);border-radius:18px;padding:26px 26px 22px;box-shadow:0 40px 120px -30px rgba(0,0,0,.8);animation:sw-pop .3s cubic-bezier(.2,.7,.2,1)}
  @keyframes sw-pop{from{opacity:0;transform:translateY(14px) scale(.98)}}
  .sw-head{display:flex;align-items:baseline;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:18px}
  .sw-head h2{margin:0;font-size:22px;font-weight:900}
  .sw-head p{margin:4px 0 0;font-size:13px;color:#8A93A3}
  .sw-close{height:32px;padding:0 12px;border-radius:16px;border:1px solid rgba(255,255,255,.18);background:none;color:#B9C0CC;font:inherit;font-size:12px;cursor:pointer}
  .sw-close:hover{color:#fff;border-color:rgba(255,255,255,.4)}
  .sw-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;list-style:none;margin:0 0 6px;padding:0}
  .sw-group{margin:16px 0 8px;font-size:12px;color:#8A93A3;letter-spacing:.2em}
  .sw-group:first-of-type{margin-top:0}
  .sw-art{max-height:150px}
  .sw-card{position:relative;display:flex;flex-direction:column;width:100%;padding:0;border:1px solid rgba(255,255,255,.1);border-radius:12px;overflow:hidden;background:#151920;color:inherit;font:inherit;text-align:left;cursor:pointer;transition:transform .3s cubic-bezier(.2,.7,.2,1),border-color .2s,box-shadow .3s}
  .sw-card:hover,.sw-card:focus-visible{transform:translateY(-4px);border-color:var(--a);box-shadow:0 18px 40px -18px var(--a);outline:none}
  .sw-card[aria-current="true"]{border-color:var(--a)}
  .sw-art{aspect-ratio:200/230;overflow:hidden}
  .sw-art svg{display:block;width:100%;height:100%;transition:transform .6s cubic-bezier(.2,.7,.2,1)}
  .sw-card:hover .sw-art svg{transform:scale(1.06)}
  .sw-meta{padding:12px 14px 14px}
  .sw-name{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:16px;font-weight:700}
  .sw-name kbd{font:11px/1 ui-monospace,monospace;color:#8A93A3;border:1px solid rgba(255,255,255,.18);border-radius:4px;padding:3px 6px}
  .sw-desc{margin:6px 0 0;font-size:12px;line-height:1.6;color:#8A93A3}
  .sw-now{position:absolute;left:10px;top:10px;padding:3px 8px;border-radius:10px;background:var(--a);color:#0E1116;font-size:11px;font-weight:700}
  .sw-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.08);font-size:12px;color:#8A93A3}
  .sw-foot a{color:#E8ECF2;text-decoration:underline;text-underline-offset:3px}
  .sw-ov{position:fixed;inset:0;z-index:2147483600;display:grid;place-items:center;clip-path:circle(0 at var(--x) var(--y));transition:clip-path .7s cubic-bezier(.7,0,.2,1);pointer-events:none}
  .sw-ov.in{clip-path:circle(150% at var(--x) var(--y))}
  .sw-ov.out{clip-path:circle(0 at 50% 50%);transition-duration:.75s}
  .sw-ov-core{text-align:center;opacity:0;transform:scale(.92);transition:opacity .35s .25s,transform .5s .2s cubic-bezier(.2,.7,.2,1)}
  .sw-ov.in .sw-ov-core{opacity:1;transform:none}
  .sw-ov.out .sw-ov-core{opacity:0;transition-delay:0s}
  .sw-ov-en{margin:0;font:700 13px/1 ui-monospace,monospace;letter-spacing:.5em;padding-left:.5em}
  .sw-ov-name{margin:16px 0 0;font-size:clamp(64px,12vw,150px);line-height:1}
  .sw-ov-sub{margin:20px 0 0;font:12px/1 "Noto Sans SC",sans-serif;opacity:.55;letter-spacing:.2em}
  .sw-panel,.sw-panel *{cursor:default!important}.sw-panel button,.sw-panel a,.sw-btn{cursor:pointer!important}
  @media (max-width:900px){.sw-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sw-art{aspect-ratio:16/10}}
  @media (max-width:760px){.sw-btn{bottom:84px;right:14px;height:38px}.sw-btn .sw-label,.sw-btn kbd{display:none}.sw-btn{padding:0 10px}}
  @media (prefers-reduced-motion:reduce){.sw-ov,.sw-ov-core,.sw-box,.sw-card,.sw-art svg{transition:none!important;animation:none!important}}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  /* ---------- 悬浮按钮与面板 ---------- */
  let panel = null, btn = null, ret = null;
  function buildPanel() {
    panel = document.createElement("div");
    panel.className = "sw-panel"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "sw-title");
    const where = logical(location.hash);
    const keep = where.k === "item" ? "会停在你正在看的这篇内容" : where.k === "list" ? "会停在当前的列表" : where.k === "about" ? "会停在关于页" : "同一份内容，换一种呈现";
    panel.innerHTML = `<div class="sw-scrim" data-sw-close></div>
      <div class="sw-box">
        <div class="sw-head"><div><h2 id="sw-title">切换风格</h2><p>${keep}。按数字键直接切换。</p></div><button class="sw-close" type="button" data-sw-close>关闭 Esc</button></div>
        ${[["base", "风格"], ["philo", "哲学"]].map(([grp, label]) => `<p class="sw-group">${label}</p><ul class="sw-grid">${STYLES.map((s, i) => ((s.group || "base") === grp ? `<li><button class="sw-card" type="button" data-sw="${s.id}" style="--a:${s.accent}" ${s.id === CUR ? 'aria-current="true"' : ""}>
          ${s.id === CUR ? `<span class="sw-now">当前</span>` : ""}
          <span class="sw-art">${art(s.id)}</span>
          <span class="sw-meta"><span class="sw-name">${esc(s.name)}${i < 9 ? `<kbd>${i + 1}</kbd>` : ""}</span><span class="sw-desc">${esc(s.desc)}</span></span>
        </button></li>` : "")).join("")}</ul>`).join("")}
        <div class="sw-foot"><span>所有风格共用一份 content.js，改一次全部更新。</span><a href="${BASE}index.html?stay=1">查看风格总览</a></div>
      </div>`;
    document.body.appendChild(panel);
    panel.addEventListener("click", (e) => {
      if (e.target.closest("[data-sw-close]")) return closePanel();
      const c = e.target.closest("[data-sw]"); if (c) go(c.dataset.sw, c);
    });
    panel.addEventListener("keydown", (e) => {
      const cards = Array.from(panel.querySelectorAll(".sw-card")), i = cards.indexOf(document.activeElement);
      if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); cards[(i + 1) % cards.length].focus(); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); cards[(i - 1 + cards.length) % cards.length].focus(); }
      else if (e.key === "Tab") { const f = Array.from(panel.querySelectorAll("button, a")); if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } }
    });
  }
  function openPanel() {
    if (!panel) buildPanel();
    if (!panel.hidden) return;
    ret = document.activeElement;
    // 每次打开刷新"停在哪里"的提示
    panel.remove(); panel = null; buildPanel();
    panel.hidden = false;
    (panel.querySelector('.sw-card:not([aria-current])') || panel.querySelector(".sw-card")).focus({ preventScroll: true });
  }
  function closePanel() { if (!panel || panel.hidden) return; panel.hidden = true; ret?.focus?.({ preventScroll: true }); }

  addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if (e.altKey && e.code === "KeyS") { e.preventDefault(); panel && !panel.hidden ? closePanel() : openPanel(); return; }
    if (!panel || panel.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); closePanel(); return; }
    if (!typing && /^[1-9]$/.test(e.key) && STYLES[Number(e.key) - 1]) { e.preventDefault(); const s = STYLES[Number(e.key) - 1]; go(s.id, panel.querySelector(`[data-sw="${s.id}"]`)); }
  }, true);

  if (!IS_HUB) {
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "sw-btn"; btn.setAttribute("aria-haspopup", "dialog");
    btn.innerHTML = `<span class="sw-dots" aria-hidden="true">${STYLES.map((s) => `<i style="background:${s.accent}"></i>`).join("")}</span><span class="sw-label">切换风格</span><kbd>Alt S</kbd>`;
    btn.setAttribute("aria-label", "切换网站风格");
    btn.addEventListener("click", openPanel);
    document.body.appendChild(btn);
  }

  /* ---------- 终端版：style 命令与右键菜单 ---------- */
  const T = window.__TERM;
  if (T && T.COMMANDS) {
    T.COMMANDS.style = { desc: "切换网站风格：style field / metro / stars / digital / terminal", run(a) {
      const id = (a[0] || "").toLowerCase();
      if (!BY_ID[id]) { T.term.print(STYLES.map((s, i) => `<span class="hl">${String(i + 1)}  ${s.id.padEnd(9)}</span>${esc(s.name)}　${esc(s.desc)}`).join("\n") + `\n<span class="mute">用法：style stars</span>`); return; }
      if (id === CUR) { T.term.print("已经是这个风格了。", "mute"); return; }
      T.term.print(`正在切换到 ${esc(BY_ID[id].name)} …`, "ok");
      setTimeout(() => go(id, T.term.input), 300);
    } };
  }

  window.STYLE_SWITCHER = { STYLES, art, go, open: openPanel, close: closePanel, current: CUR };
  arrive();
})();
