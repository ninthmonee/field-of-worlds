/* ==========================================================================
   鲲鹏 · 特效
   白天：大鹏扶摇直上九万里；夜里：大鲲潜在北冥
   昼夜按本地时间决定，也可以手动"化而为鸟 / 化而为鲲"
   同一副骨架：鳍长成翅膀，尾鳍变成尾羽，镜头穿过海面
   ========================================================================== */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;
  const SITE = window.SITE || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const TC = { project: "#1F5FA8", article: "#2E7D6B", video: "#C8902E", blog: "#8E4A6B" };
  const TCN = { project: "#8FD3FF", article: "#7FE0C2", video: "#F2C66D", blog: "#E7A4C4" };
  let ITEMS = [];
  const KEY = "kunpeng-phase";
  const KP = { day: true, m: 1, god: false };
  window.KUNPENG = KP;
  const root = document.documentElement;
  const listeners = [];
  (function decide() {
    let v = null; try { v = sessionStorage.getItem(KEY); } catch (e) { /* 忽略 */ }
    const h = new Date().getHours();
    KP.day = v ? v === "day" : h >= 6 && h < 18;
    KP.m = KP.day ? 1 : 0;
    root.dataset.phase = KP.day ? "day" : "night";
  })();
  function setPhase(day) {
    // 首屏在演变身时，整页的颜色等到"破水"那一刻再换
    KP.day = day; clearTimeout(KP.flipT);
    const flip = () => { root.dataset.phase = KP.day ? "day" : "night"; listeners.forEach((f) => f(KP.day)); };
    const anim = hero && hero.S && hero.visible && enabled && !reduce;
    if (hero && hero.go) hero.go(day);
    if (anim) KP.flipT = setTimeout(flip, day ? 4750 : 3800); else flip(); // 正好在冲过水面的那一刻
    try { sessionStorage.setItem(KEY, day ? "day" : "night"); } catch (e) { /* 忽略 */ }
    document.querySelectorAll(".kp-toggle").forEach((b) => { b.setAttribute("aria-pressed", day ? "true" : "false"); b.querySelector("span").textContent = day ? "化而为鲲" : "化而为鸟"; });
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", day ? "#CFE0EC" : "#06101F");
    window.FXKIT?.audio?.play?.("open");
  }
  const mix = (a, b, k) => a + (b - a) * k;

  /* ==========================================================================
     《逍遥游》的尺度感
     要点：生灵大到画面装不下；旁边永远放一个极小的参照物
     （夜里海面上的一盏渔灯、一群小鱼；白天云下的山、几只学鸠）
     画法是水墨：一根根羽毛、一片片鳞，都用半透明的墨层层叠出来
     ========================================================================== */
  const VERSE = {
    day: ["怒而飞，其翼若垂天之云", "水击三千里，抟扶摇而上者九万里", "绝云气，负青天", "天之苍苍，其正色邪？其远而无所至极邪？"],
    night: ["北冥有鱼，其名为鲲", "鲲之大，不知其几千里也", "化而为鸟，其名为鹏", "鹏之背，不知其几千里也"],
  };
  // 简单的一维噪声（山脊、云团）
  const hash1 = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const noise1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash1(i) * (1 - u) + hash1(i + 1) * u; };
  const fbm = (x) => noise1(x) * 0.55 + noise1(x * 2.1 + 7) * 0.28 + noise1(x * 4.3 + 3) * 0.17;

  // 云团贴图：预先画好，按需缩放
  const CLOUD = [];
  function cloudSprites() {
    if (CLOUD.length) return CLOUD;
    for (let k = 0; k < 6; k++) {
      const c = document.createElement("canvas"); c.width = 520; c.height = 220; const g = c.getContext("2d");
      for (let i = 0; i < 16; i++) {
        const x = 120 + hash1(k * 31 + i) * 280, y = 120 - Math.sin((x / 520) * Math.PI) * 40 + hash1(k * 17 + i * 3) * 24, r = 36 + hash1(k * 7 + i * 5) * 56;
        const gr = g.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r);
        gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(0.55, "rgba(246,244,238,.75)"); gr.addColorStop(1, "rgba(240,238,230,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
      // 云底一层淡墨
      const sh = g.createLinearGradient(0, 120, 0, 220); sh.addColorStop(0, "rgba(120,128,130,0)"); sh.addColorStop(1, "rgba(120,128,130,.18)");
      g.globalCompositeOperation = "source-atop"; g.fillStyle = sh; g.fillRect(0, 0, 520, 220);
      CLOUD.push(c);
    }
    return CLOUD;
  }

  /* ==========================================================================
     三维的鲲鹏（WebGL，无依赖）
     同一套网格：身体是一根沿脊椎放样的管子，胸鳍⇄翅膀、尾鳍⇄尾羽、背鳍
     每一帧在 CPU 上按 morph（0 鲲 → 1 鹏）、扇翅、收翅、摆尾算出顶点
     场景：天空 / 海面 / 水下都在着色器里算；水面是一张真正的平面，能挡住入水的部分
     ========================================================================== */
  const M4 = {
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]; },
    look(e, c, u) {
      let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]], l = Math.hypot(...z); z = z.map((v) => v / l);
      let x = [u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]]; l = Math.hypot(...x); x = x.map((v) => v / l);
      const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
      return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1];
    },
    mul(a, b) { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; },
    inv(m) {
      const a = m, o = new Array(16);
      const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
      const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
      const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
      o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
      o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
      o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
      o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
      return o;
    },
  };
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const seg = (u, a, b) => ease((u - a) / (b - a));

  /* ---------------- 网格拓扑 ---------------- */
  const PARTS = [
    { id: 0, nu: 64, nv: 22, wrap: true }, // 身体：u 沿脊椎，v 绕一圈
    { id: 1, nu: 12, nv: 30, side: 1 },    // 右翼 / 右胸鳍：u 弦向，v 翼展
    { id: 1, nu: 12, nv: 30, side: -1 },   // 左翼
    { id: 2, nu: 14, nv: 15 },             // 尾
    { id: 3, nu: 16, nv: 6 },              // 背鳍（只有鲲有）
  ];
  let VCOUNT = 0;
  PARTS.forEach((p) => { p.off = VCOUNT; VCOUNT += (p.nu + 1) * (p.nv + 1); });
  const INDEX = (() => { const a = []; PARTS.forEach((p) => { const W = p.nv + 1; for (let i = 0; i < p.nu; i++) for (let j = 0; j < p.nv; j++) { const q = p.off + i * W + j; a.push(q, q + W, q + 1, q + W, q + W + 1, q + 1); } }); return new Uint16Array(a); })();

  /* ---------------- 形体（局部坐标：头朝 +x，背朝 +y，右翼 +z，身长约 1） ---------------- */
  const fishR = (s) => 0.14 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.97 + 0.04)), 0.62);
  const birdR = (s) => {
    const k = [[0, 0.004], [0.045, 0.02], [0.09, 0.05], [0.16, 0.036], [0.3, 0.085], [0.45, 0.1], [0.66, 0.072], [0.86, 0.03], [1, 0.012]];
    for (let i = 0; i < k.length - 1; i++) if (s <= k[i + 1][0]) { const f = (s - k[i][0]) / (k[i + 1][0] - k[i][0]), e = f * f * (3 - 2 * f); return k[i][1] + (k[i + 1][1] - k[i][1]) * e; }
    return 0.012;
  };
  const fishX = (s) => 0.5 - s, birdX = (s) => 0.42 - s * 0.8;
  function build(pos, uv, st) {
    const { m, t, flap, fold, swim, swimPh } = st, und = (s) => 0.06 * (1 - m) * swim * Math.sin(s * 5.5 - swimPh) * (0.06 + 1.15 * s * s); // 主要靠尾巴摆，像真的鱼
    const W = (p, i, j, x, y, z, u, v) => { const k = p.off + i * (p.nv + 1) + j; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; uv[k * 3] = u; uv[k * 3 + 1] = v; uv[k * 3 + 2] = p.id; };
    // 身体
    let p = PARTS[0];
    for (let i = 0; i <= p.nu; i++) {
      const s = i / p.nu, x = mix(fishX(s), birdX(s), m), rf = fishR(s), rb = birdR(s), ry = mix(rf * 1.15, rb, m), rz = mix(rf * 0.82, rb * 0.95, m), dz = und(s);
      for (let j = 0; j <= p.nv; j++) { const th = (j / p.nv) * TAU; W(p, i, j, x, Math.sin(th) * ry, Math.cos(th) * rz + dz, s, j / p.nv); }
    }
    // 翅膀 ⇄ 胸鳍
    const mw = Math.pow(m, 0.8), ph = flap;
    for (const pi of [1, 2]) {
      p = PARTS[pi]; const sg = p.side;
      for (let i = 0; i <= p.nu; i++) for (let j = 0; j <= p.nv; j++) {
        const u = i / p.nu, v = j / p.nv;
        // 鹏：前缘后掠，翼尖圆，羽指张开
        const x0 = 0.17, le = x0 - 0.2 * Math.pow(v, 1.4), c = 0.36 * (1 - 0.38 * v) * Math.sqrt(Math.max(0, 1 - Math.pow(v, 6))) + 0.025;
        let bx = le - u * c, bzr = 0.05 + v * 1.35, by = 0.035 * Math.sin(Math.PI * u) * (1 - v);
        // 扇翅：沿翼展弯折，外侧多弯一点
        const al = ph * (1 + 0.7 * Math.max(0, v - 0.45) / 0.55);
        const rr = bzr - 0.05; let yy = by + rr * Math.sin(al), zr = 0.05 + rr * Math.cos(al);
        // 收翅：向后收拢贴住身体（俯冲时）
        const be = fold * 1.35 * (0.45 + 0.55 * v), rx = bx - x0, rz2 = zr - 0.05;
        bx = x0 + rx * Math.cos(be) - rz2 * Math.sin(be); zr = 0.05 + rz2 * Math.cos(be) * (1 - fold * 0.35) + Math.abs(rx) * Math.sin(be) * 0.2;
        // 鲲：贴在鳃后的一片胸鳍
        const fx = 0.27 - 0.1 * v - u * 0.17 * (1 - 0.55 * v), fz = 0.09 + v * 0.3, fy = -0.06 - v * 0.13 + Math.sin(t * 1.4 + v) * 0.04 * v;
        const s = 0.25;
        W(p, i, j, mix(fx, bx, mw), mix(fy, yy, mw), sg * mix(fz, zr, mw) + und(s), u, v);
      }
    }
    // 尾：竖着的分叉尾鳍 ⇄ 平展的扇形尾羽
    p = PARTS[3];
    for (let i = 0; i <= p.nu; i++) for (let j = 0; j <= p.nv; j++) {
      const u = i / p.nu, v = (j / p.nv) * 2 - 1;
      const fx = -0.47 - u * 0.3, fy = v * (0.03 + u * 0.3), fzz = und(1 + u * 0.3);
      const bx = -0.22 - u * 0.46, bz = v * (0.03 + u * 0.22) * (1 + fold * -0.4), byy = -0.01 + Math.abs(v) * u * 0.02;
      W(p, i, j, mix(fx, bx, m), mix(fy, byy, m), mix(fzz, bz, m), u, v * 0.5 + 0.5);
    }
    // 背鳍：鹏没有，就收进背里
    p = PARTS[4];
    for (let i = 0; i <= p.nu; i++) for (let j = 0; j <= p.nv; j++) {
      const u = i / p.nu, v = j / p.nv, s = 0.22 + u * 0.4, x = mix(fishX(s), birdX(s), m), base = mix(fishR(s) * 1.15, birdR(s), m) * 0.95;
      W(p, i, j, x - v * 0.04, base + v * 0.12 * Math.pow(Math.sin(Math.PI * u), 0.7) * (1 - m), und(s), u, v);
    }
  }
  function normals(pos, nrm) {
    PARTS.forEach((p) => {
      const W = p.nv + 1, P = (i, j) => { const k = (p.off + i * W + j) * 3; return [pos[k], pos[k + 1], pos[k + 2]]; };
      for (let i = 0; i <= p.nu; i++) for (let j = 0; j <= p.nv; j++) {
        const a = P(Math.min(p.nu, i + 1), j), b = P(Math.max(0, i - 1), j);
        const c = p.wrap ? P(i, (j + 1) % p.nv) : P(i, Math.min(p.nv, j + 1)), d = p.wrap ? P(i, (j - 1 + p.nv) % p.nv) : P(i, Math.max(0, j - 1));
        const du = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dv = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
        let n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]]; const l = Math.hypot(...n) || 1;
        const k = (p.off + i * W + j) * 3; nrm[k] = n[0] / l; nrm[k + 1] = n[1] / l; nrm[k + 2] = n[2] / l;
      }
    });
  }

  /* ---------------- 着色器 ---------------- */
  const COMMON = `
  precision highp float;
  uniform vec3 uCam, uSun; uniform float uTime, uDay;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * n2(p); p *= 2.03; a *= 0.5; } return s; }
  vec3 skyCol(vec3 d){
    float h = clamp(d.y, -0.1, 1.0);
    vec3 zen = mix(vec3(0.02,0.04,0.08), vec3(0.44,0.56,0.65), uDay), hor = mix(vec3(0.09,0.15,0.23), vec3(0.92,0.89,0.82), uDay);
    vec3 c = mix(hor, zen, pow(max(h, 0.0), 0.55));
    float sd = max(dot(d, uSun), 0.0);
    c += mix(vec3(0.6,0.7,0.85), vec3(0.85,0.32,0.18), uDay) * (smoothstep(0.9993, 0.9996, sd) * 1.5 + pow(sd, 40.0) * 0.25);
    if (d.y > 0.0) { vec2 q = d.xz / (d.y + 0.08) * 1.6 + vec2(uTime * 0.012, 0.0); float cl = smoothstep(0.48, 0.82, fbm(q)); c = mix(c, mix(vec3(0.16,0.2,0.27), vec3(0.98,0.97,0.94), uDay), cl * smoothstep(0.0, 0.25, d.y) * 0.85); }
    return c;
  }
  vec3 waterFog(float depth){ return mix(mix(vec3(0.03,0.11,0.17), vec3(0.08,0.27,0.34), uDay), mix(vec3(0.005,0.02,0.04), vec3(0.02,0.08,0.12), uDay), clamp(-depth / 60.0, 0.0, 1.0)); }
  `;
  const BG_VS = `attribute vec2 aP; varying vec2 vP; void main(){ vP = aP; gl_Position = vec4(aP, 0.999, 1.0); }`;
  const BG_FS = COMMON + `
  uniform mat4 uInvVP; varying vec2 vP;
  void main(){
    vec4 a = uInvVP * vec4(vP, -1.0, 1.0), b = uInvVP * vec4(vP, 1.0, 1.0);
    vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
    vec3 c;
    if (uCam.y >= 0.0) c = d.y > 0.0 ? skyCol(d) : mix(vec3(0.06,0.14,0.18), mix(vec3(0.09,0.15,0.23), vec3(0.92,0.89,0.82), uDay), 0.6);
    else {
      c = waterFog(uCam.y + d.y * 40.0);
      if (d.y > 0.0) {
        vec2 q = (uCam.xz + d.xz * (-uCam.y / d.y)) * 0.05;
        float rays = fbm(q * 2.0 + uTime * 0.05) * pow(d.y, 2.0);
        c += mix(vec3(0.25,0.4,0.55), vec3(0.45,0.7,0.75), uDay) * rays * exp(uCam.y * 0.025) * 1.2;
        c += vec3(0.4,0.6,0.7) * smoothstep(0.62, 0.95, d.y) * exp(uCam.y * 0.04) * 0.5;
      }
    }
    gl_FragColor = vec4(c, 1.0);
  }`;
  const CR_VS = `
  attribute vec3 aPos, aNrm, aUV; uniform mat4 uVP, uModel; uniform float uScale;
  varying vec3 vW, vN, vUV;
  void main(){ vec4 w = uModel * vec4(aPos * uScale, 1.0); vW = w.xyz; vN = mat3(uModel) * aNrm; vUV = aUV; gl_Position = uVP * w; }`;
  const CR_FS = COMMON + `
  uniform float uM; varying vec3 vW, vN, vUV;
  #ifdef BUMP
  // 凹凸：用屏幕空间导数把高度图转成法线扰动（不需要切线）
  vec3 bump(vec3 N, vec3 P, float h, float k){ vec3 dx = dFdx(P), dy = dFdy(P); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); return normalize(abs(det) * N - k * g); }
  #endif
  void main(){
    float part = floor(vUV.z + 0.5), u = vUV.x, v = vUV.y;
    vec3 V = normalize(uCam - vW), N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
    // —— 鲲：深海蓝的皮，银色鳞纹，侧线上的金色微光
    float up = sin(v * 6.2832);                                   // 1 背脊，-1 肚皮
    vec3 fish = mix(vec3(0.16,0.22,0.25), vec3(0.015,0.05,0.08), smoothstep(-0.6, 0.5, up));   // 背深腹浅
    float glow = 0.0, hgt = 0.0;
    if (part < 0.5) {
      vec2 q = vec2(u * 72.0, v * 30.0 + floor(u * 72.0) * 0.5); vec2 f = fract(q) - vec2(0.15, 0.5);
      float rim = smoothstep(0.06, 0.0, abs(length(f) - 0.5)) * step(0.0, f.x);
      vec2 g2 = fract(q) - 0.5; hgt = smoothstep(0.62, 0.05, length(g2 + vec2(0.22, 0.0)));   // 每片鳞是一个向尾部倾斜的小鼓包
      fish *= 0.88 + 0.18 * hgt;
      fish += vec3(0.25, 0.42, 0.52) * rim * 0.18 * (0.3 + 0.7 * smoothstep(-0.8, 0.6, up));
      float gill = smoothstep(0.012, 0.0, abs(u - 0.165 - 0.02 * cos(v * 6.2832 * 2.0))) * step(abs(up), 0.75);
      fish *= 1.0 - gill * 0.7;
      float lat = smoothstep(0.03, 0.0, abs(abs(v - 0.5) - 0.5 + 0.02) - 0.0) + smoothstep(0.02, 0.0, abs(v - 0.5));
      glow = 0.45 * smoothstep(0.35, 0.0, length(vec2(fract(u * 34.0) - 0.5, (min(abs(v - 0.02), abs(v - 0.98))) * 40.0))) * step(0.12, u) * step(u, 0.85);
    } else if (part > 2.5) { fish = mix(vec3(0.05,0.12,0.17), vec3(0.2,0.32,0.4), v) * (0.6 + 0.4 * step(0.5, fract(u * 18.0))); if (uM > 0.85) discard; }
    else { fish = mix(vec3(0.05,0.12,0.17), vec3(0.22,0.35,0.42), u) * (0.7 + 0.3 * step(0.4, fract((part < 1.5 ? v : u) * 14.0))); }
    // —— 鹏：墨色羽毛，羽缘发白，翼尖分开成指
    vec3 bird = vec3(0.075, 0.068, 0.06);
    float hb = 0.0;
    if (part < 0.5) { vec2 q = vec2(u * 70.0, v * 26.0 + floor(u * 70.0) * 0.5); float sc = smoothstep(0.35, 0.5, length(fract(q) - 0.5)); hb = 1.0 - sc; bird = mix(vec3(0.13,0.115,0.1), vec3(0.045,0.04,0.035), sc) * (0.85 + 0.3 * smoothstep(-0.5, 0.8, -up)); if (u < 0.05) { bird = vec3(0.72,0.63,0.47); hb = 0.0; } }
    else if (part < 1.5) {
      // 三层羽：覆羽（前缘，鳞状）→ 次级飞羽 → 初级飞羽（翼尖，分指）
      float nF = v > 0.68 ? 14.0 : 26.0, f = fract(v * nF), ctr = abs(f - 0.5) * 2.0;
      float tipU = 0.9 - 0.12 * ctr * ctr;                         // 每根羽毛的末端是圆的
      if (uM > 0.6 && u > tipU) discard;
      if (uM > 0.6 && v > 0.7 && u > 0.45 && ctr > 0.72 * smoothstep(0.7, 0.86, v)) discard; // 翼尖的"手指"
      float vane = smoothstep(1.0, 0.75, ctr);                      // 羽片中间亮、两侧暗
      float shaft = smoothstep(0.08, 0.0, ctr);                     // 羽轴
      float bar = 0.85 + 0.15 * sin(u * 60.0 + v * 8.0);            // 细细的横纹
      vec3 under = mix(vec3(0.33,0.3,0.26), vec3(0.18,0.16,0.14), smoothstep(0.2, 0.9, u));
      bird = mix(vec3(0.04,0.036,0.032), under, 0.35 + 0.65 * vane) * bar + shaft * 0.06;
      float cov = smoothstep(0.32, 0.18, u);                        // 覆羽区
      vec2 q = vec2(u * 30.0, v * 40.0 + floor(u * 30.0) * 0.5); float sc = smoothstep(0.32, 0.5, length(fract(q) - 0.5));
      bird = mix(bird, mix(vec3(0.16,0.14,0.12), vec3(0.04,0.035,0.03), sc), cov);
      bird *= mix(0.55, 1.0, smoothstep(0.0, 0.25, v));             // 翼根处暗一些
      hb = vane * 0.7 + cov * (1.0 - sc) * 0.6 + shaft * 0.3;
    } else if (part < 2.5) {
      float f = fract(v * 11.0), ctr = abs(f - 0.5) * 2.0;
      if (uM > 0.6 && u > 0.93 - 0.14 * ctr * ctr) discard;
      bird = mix(vec3(0.05,0.045,0.04), vec3(0.28,0.25,0.21), u * 0.8) * (0.45 + 0.55 * smoothstep(1.0, 0.7, ctr)) * (0.85 + 0.15 * sin(u * 50.0));
      hb = smoothstep(1.0, 0.6, ctr);
    }
    vec3 base = mix(fish, bird, uM);
    #ifdef BUMP
    N = bump(N, vW, mix(hgt * 0.6, hb, uM), mix(0.018, 0.014, uM));
    #endif
    // 眼睛
    if (part < 0.5) {
      float se = mix(0.085, 0.075, uM), er = mix(0.022, 0.012, uM), L = mix(1.0, 0.8, uM), rr = mix(0.13, 0.05, uM);
      float dv = min(abs(v - 0.06), abs(v - 0.44)) * 6.2832 * rr, d = length(vec2((u - se) * L, dv));
      if (d < er) { float k = d / er; vec3 iris = mix(vec3(1.0,0.86,0.55), vec3(0.45,0.26,0.05), k); base = mix(iris, vec3(0.0), smoothstep(0.42, 0.36, k * mix(1.6, 1.0, uM)) * step(abs(u - se) * L, er * mix(0.25, 0.5, uM))); glow += (1.0 - uM) * 0.6 * (1.0 - k); }
    }
    // 光照
    float under = step(vW.y, 0.0);
    vec3 L = mix(normalize(uSun), vec3(0.0, 1.0, 0.0), under);
    float dif = clamp((dot(N, L) + 0.25) / 1.25, 0.0, 1.0);
    float depthAtt = mix(1.0, mix(0.22, 1.0, exp(vW.y * 0.035)), under);   // 越深越暗
    vec3 lc = mix(mix(vec3(0.55,0.62,0.75), vec3(1.0,0.95,0.86), uDay), mix(vec3(0.3,0.5,0.65), vec3(0.5,0.75,0.8), uDay), under) * depthAtt;
    vec3 amb = mix(mix(vec3(0.05,0.07,0.1), vec3(0.35,0.37,0.38), uDay), mix(vec3(0.02,0.06,0.09), vec3(0.06,0.16,0.2), uDay), under);
    float cau = under * pow(fbm(vW.xz * 0.35 + uTime * 0.25) * fbm(vW.xz * 0.2 - uTime * 0.2) * 3.0, 3.0) * max(N.y, 0.0) * exp(vW.y * 0.05);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    float spec = pow(max(dot(reflect(-L, N), V), 0.0), mix(90.0, 22.0, uM)) * mix(1.1, 0.3, uM) * mix(1.0, 0.7, under);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0) * (1.0 - uM);      // 鲲湿润的皮，边缘反着水光
    vec3 c = base * (amb + lc * dif * 1.1) + base * cau * 1.5 + rim * mix(vec3(0.55,0.62,0.7), vec3(0.4,0.75,0.95), under) * mix(0.45, 0.7, under);
    c += vec3(1.0, 0.75, 0.35) * glow * (1.0 - uM) + lc * spec + fres * mix(vec3(0.5,0.55,0.6), vec3(0.2,0.42,0.55), under) * 0.5 * depthAtt;
    float dist = length(uCam - vW);
    if (under > 0.5) c = mix(c, waterFog(vW.y), 1.0 - exp(-dist * 0.028));
    else c = mix(c, mix(vec3(0.09,0.15,0.23), vec3(0.92,0.89,0.82), uDay), 1.0 - exp(-dist * 0.006));
    gl_FragColor = vec4(c, 1.0);
  }`;
  const WT_VS = `attribute vec2 aP; uniform mat4 uVP; uniform vec3 uCam; varying vec3 vW; void main(){ vW = vec3(uCam.x + aP.x * 600.0, 0.0, uCam.z + aP.y * 600.0); gl_Position = uVP * vec4(vW, 1.0); }`;
  const WT_FS = COMMON + `
  varying vec3 vW;
  void main(){
    vec2 q = vW.xz * 0.12;
    vec3 N = normalize(vec3((fbm(q + uTime * 0.12) - 0.5) * 0.6, 1.0, (fbm(q.yx - uTime * 0.1) - 0.5) * 0.6));
    vec3 V = normalize(uCam - vW);
    float dist = length(uCam - vW);
    if (uCam.y >= 0.0) {
      float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
      vec3 refl = skyCol(reflect(-V, N));
      vec3 deep = mix(vec3(0.01,0.04,0.07), vec3(0.08,0.22,0.27), uDay);
      vec3 c = mix(deep, refl, fr);
      c += mix(vec3(0.5,0.6,0.7), vec3(1.0,0.6,0.4), uDay) * pow(max(dot(reflect(-uSun, N), V), 0.0), 120.0) * 0.8;
      c = mix(c, mix(vec3(0.09,0.15,0.23), vec3(0.92,0.89,0.82), uDay), 1.0 - exp(-dist * 0.005));
      gl_FragColor = vec4(c, mix(0.82, 0.97, smoothstep(2.0, 30.0, dist)));
    } else {
      float win = smoothstep(0.55, 0.8, V.y * -1.0 + 0.0 + abs(V.y));
      vec3 c = mix(mix(vec3(0.05,0.14,0.2), vec3(0.15,0.35,0.42), uDay), mix(vec3(0.5,0.65,0.8), vec3(0.75,0.9,0.95), uDay), win) * (0.75 + 0.5 * fbm(q * 3.0 + uTime * 0.3));
      c = mix(c, waterFog(-dist * 0.3), 1.0 - exp(-dist * 0.02));
      gl_FragColor = vec4(c, 0.75);
    }
  }`;
  const PT_VS = `attribute vec4 aP; uniform mat4 uVP; uniform float uPx; varying float vA; void main(){ vec4 c = uVP * vec4(aP.xyz, 1.0); gl_Position = c; vA = fract(aP.w); gl_PointSize = clamp(floor(aP.w) * uPx / c.w, 1.0, 22.0); }`;
  const LN_VS = `attribute vec4 aP; uniform mat4 uVP; varying float vA; void main(){ vA = aP.w; gl_Position = uVP * vec4(aP.xyz, 1.0); }`;
  const LN_FS = `precision mediump float; uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA); }`;
  const PT_FS = `precision mediump float; uniform vec3 uCol; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard; gl_FragColor = vec4(uCol, vA * smoothstep(0.5, 0.15, r)); }`;

  function makeScene(canvas) {
    const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
    if (!gl) return null;
    const prog = (vs, fs) => {
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(x)); return null; } return x; };
      const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs); if (!v || !f) return null;
      const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); return null; }
      const U = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, U };
    };
    const der = gl.getExtension("OES_standard_derivatives");
    const S = { gl, bg: prog(BG_VS, BG_FS), cr: prog(CR_VS, (der ? "#extension GL_OES_standard_derivatives : enable\n#define BUMP 1\n" : "") + CR_FS), wt: prog(WT_VS, WT_FS), pt: prog(PT_VS, PT_FS), ln: prog(LN_VS, LN_FS) };
    if (!S.bg || !S.cr || !S.wt || !S.pt) return null;
    S.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, S.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    S.pos = new Float32Array(VCOUNT * 3); S.nrm = new Float32Array(VCOUNT * 3); S.uv = new Float32Array(VCOUNT * 3);
    S.bPos = gl.createBuffer(); S.bNrm = gl.createBuffer(); S.bUV = gl.createBuffer(); S.bIdx = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, S.bIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, INDEX, gl.STATIC_DRAW);
    S.bPt = gl.createBuffer();
    return S;
  }

  /* ---------------- 编排：转头、俯冲、入水化鲲；转头、上冲、破水化鹏 ---------------- */
  // 每个状态给出：位置 y、俯仰、身体尺度、形态 m、收翅、镜头距离与镜头俯仰
  const IDLE = {
    peng: { y: 9, pitch: 0.95, scale: 3.4, m: 1, fold: 0, dist: 8.5, camP: -0.42, swimA: 1, swimF: 2.3, fov: 0.78, shake: 0, streak: 0, turn: 0 },
    kun: { y: -46, pitch: 0.05, scale: 10, m: 0, fold: 0, dist: 12.5, camP: 0.08, swimA: 1, swimF: 1.6, fov: 0.78, shake: 0, streak: 0, turn: 0 },
  };
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  function choreo(dir, u) {
    const P = IDLE.peng, K = IDLE.kun;
    if (dir === "toKun") {
      // 转头（略一停顿）→ 俯冲，越冲越快 → 入水化鲲 → 借着冲劲沉入深海，慢慢放平
      const a = seg(u, 0, 0.16), bl = clamp01((u - 0.14) / 0.34), b3 = bl * bl * bl, c = seg(u, 0.47, 0.58), d = clamp01((u - 0.56) / 0.44), de = 1 - Math.pow(1 - d, 3);
      let y = P.y + a * 1.6; if (bl > 0) y = mix(P.y + 1.6, 0.4, b3); if (c > 0) y = mix(0.4, -9, c); if (d > 0) y = mix(-9, K.y, de);
      return {
        y, pitch: mix(mix(P.pitch, -1.45, a), K.pitch, ease(d * 1.2)), scale: mix(P.scale, K.scale, ease(c * 0.4 + d * 0.6)), m: 1 - c, fold: Math.min(1, a * 1.3) * (1 - c),
        dist: d > 0 ? mix(6.5, K.dist, ease(d)) : bl > 0 ? mix(13, 6.5, ease(bl)) : mix(P.dist, 13, a), camP: d > 0 ? mix(0.3, K.camP, ease(d)) : mix(P.camP, 0.3, a),
        swimA: 1 + 2.2 * c * (1 - de), swimF: 1.6 + 3 * c * (1 - de), fov: mix(0.78, 1.1, bl * bl) * (1 - c) + mix(1.0, 0.78, ease(d)) * c,
        shake: Math.pow(bl, 4) * (1 - c) + (c > 0 && c < 1 ? 0.6 : 0), streak: bl * bl * (1 - c), streakDir: 1, turn: 0, bubbles: c > 0 ? (1 - d) : 0,
      };
    }
    // 蓄力：尾巴越摆越快，绕一个弧 → 转头向上加速 → 破水化鹏 → 展翅爬升
    const a = seg(u, 0, 0.3), p = seg(u, 0.24, 0.36), bl = clamp01((u - 0.28) / 0.3), b3 = bl * bl * bl, c = seg(u, 0.56, 0.67), d = seg(u, 0.65, 1);
    let y = mix(K.y, K.y - 5, a); if (bl > 0) y = mix(K.y - 5, -0.6, b3); if (c > 0) y = mix(-0.6, 5.5, c); if (d > 0) y = mix(5.5, P.y, d);
    return {
      y, pitch: d > 0 ? mix(1.4, P.pitch, d) : mix(mix(K.pitch, -0.18, a), 1.4, p), scale: mix(K.scale, P.scale, ease(c * 0.7 + d * 0.3)), m: c, fold: 0,
      dist: d > 0 ? mix(7, P.dist, d) : bl > 0 ? mix(17, 7, ease(bl)) : mix(K.dist, 17, a), camP: d > 0 ? mix(-0.1, P.camP, d) : bl > 0 ? mix(0.25, -0.1, bl) : mix(K.camP, 0.25, a),
      swimA: (1 + 1.6 * a) * (1 - c), swimF: (1.6 + 4.6 * a) * (1 - c) + 2.3 * c, fov: mix(0.78, 1.04, bl * bl) * (1 - d) + 0.78 * d,
      shake: Math.pow(bl, 4) * (1 - c) + (c > 0 && c < 1 ? 0.7 : 0), streak: c > 0 ? (1 - d) * 0.8 : 0, streakDir: -1, turn: a * Math.PI * 0.9 * (1 - p * 0.3), bubbles: a * (1 - c),
    };
  }

  /* ==========================================================================
     首屏
     ========================================================================== */
  let hero = null;
  function mountHero(el) {
    const box = el.querySelector(".hero-fx");
    const c = document.createElement("canvas"); c.className = "kp-gl"; box.appendChild(c);
    const S = makeScene(c);
    const ht = el.querySelector(".hero-title");
    const setTitle = () => { if (!ht) return; const s = (KP.day ? SITE.headlineDay : SITE.headline) || ht.textContent; ht.innerHTML = s.split("，").map((x, i, a) => x + (i < a.length - 1 ? "，" : "")).join("<br>"); };
    setTitle();
    const read = document.createElement("div"); read.className = "kp-read"; el.appendChild(read);
    const verse = document.createElement("p"); verse.className = "kp-verse"; el.appendChild(verse);
    const hint = document.createElement("p"); hint.className = "kp-hint"; hint.textContent = "拖动可以转着看它；点一下，看它变化"; el.appendChild(hint);
    const st = {
      el, c, S, t0: performance.now(), last: performance.now(), running: false, visible: true, raf: 0, alt: 0, vi: 0, vt: 0,
      state: KP.day ? "peng" : "kun", anim: null, yaw: 0.6, pitchU: 0, vyaw: 0.0008, drag: null, look: [0, 0], lookT: [0, 0],
      pts: [], cur: { ...IDLE[KP.day ? "peng" : "kun"] }, heading: 0,
    };
    hero = st;
    const showVerse = () => { const list = KP.day ? VERSE.day : VERSE.night; verse.classList.remove("on"); setTimeout(() => { verse.textContent = list[st.vi % list.length]; verse.classList.add("on"); }, 500); };
    showVerse();
    // 开始一次变化
    st.go = (day) => {
      const want = day ? "peng" : "kun";
      if (!S || reduce || !enabled) { st.state = want; st.anim = null; st.cur = { ...IDLE[want] }; return; }
      if (!st.anim && st.state === want) return;
      if (st.anim && st.anim.dir === (day ? "toPeng" : "toKun")) return;
      st.anim = { dir: day ? "toPeng" : "toKun", t0: performance.now(), dur: day ? 8500 : 8000, splashed: false };
    };
    function size() {
      const d = Math.min(devicePixelRatio || 1, 1.5), r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.narrow = st.w < 760; st.d = d;
      c.width = Math.round(st.w * d); c.height = Math.round(st.h * d);
      if (S) S.gl.viewport(0, 0, c.width, c.height);
      if (!st.running) draw(performance.now());
    }
    function spawn(n, f) { for (let i = 0; i < n; i++) st.pts.push(f(i)); }
    function draw(now) {
      const t = (now - st.t0) / 1000, dt = Math.min(0.05, (now - st.last) / 1000); st.last = now;
      const live = enabled && !reduce;
      if (live) st.alt += dt * (KP.god ? 900 : 60);
      if (now - st.vt > 8000) { st.vt = now; st.vi++; showVerse(); }
      // 当前的姿态
      let cur, u = 0;
      if (st.anim) {
        u = Math.min(1, (now - st.anim.t0) / st.anim.dur); cur = choreo(st.anim.dir, u);
        if (!st.anim.splashed && ((st.anim.dir === "toKun" && cur.y < 0.3) || (st.anim.dir === "toPeng" && cur.y > -0.3))) {
          st.anim.splashed = true; window.FXKIT?.audio?.play?.("route");
          spawn(500, () => { const a = Math.random() * TAU, sp = 2 + Math.random() * 9, up = st.anim.dir === "toPeng"; return { x: Math.cos(a) * Math.random() * 3, y: 0.2, z: Math.sin(a) * Math.random() * 3, vx: Math.cos(a) * sp * 0.4, vy: (up ? 10 : 7) + Math.random() * 12, vz: Math.sin(a) * sp * 0.4, life: 1, size: 10 + Math.random() * 30, kind: 0 }; });
          spawn(160, () => ({ x: (Math.random() - 0.5) * 6, y: -0.5 - Math.random() * 6, z: (Math.random() - 0.5) * 6, vx: 0, vy: 1 + Math.random() * 2, vz: 0, life: 0.7, size: 3 + Math.random() * 6, kind: 1 }));
        }
        if (u >= 1) { st.state = st.anim.dir === "toKun" ? "kun" : "peng"; st.anim = null; }
      } else cur = { ...IDLE[st.state] };
      const isPeng = cur.m > 0.5;
      const flap = cur.m > 0.02 ? (Math.sin(t * (KP.god ? 7 : 2.3)) * 0.55 + 0.1) * (1 - cur.fold) : 0;
      const bob = Math.sin(t * 2.3) * 0.25 * cur.m * (1 - cur.fold);
      // 鼠标：头会转向你，拖动可以转镜头
      st.look[0] += (st.lookT[0] - st.look[0]) * 0.05; st.look[1] += (st.lookT[1] - st.look[1]) * 0.05;
      if (!st.drag) { st.yaw += st.vyaw; st.vyaw += (0.0009 - st.vyaw) * 0.01; st.pitchU *= 0.985; }
      const Y = cur.y + bob, heading = st.heading;
      // 生灵的模型矩阵：先俯仰（绕 z），再加一点看向鼠标的偏转，最后转向
      const pitch = cur.pitch + st.look[1] * 0.25, yawL = heading + (cur.turn || 0) + st.look[0] * 0.35;
      st.swimPh = (st.swimPh || 0) + dt * (cur.swimF || 1.6);
      const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yawL), sy = Math.sin(yawL);
      const Mz = [cp, sp, 0, 0, -sp, cp, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], My = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, Y, 0, 1];
      const model = M4.mul(My, Mz);
      // 镜头：围着它转
      const camYaw = st.yaw, camPitch = Math.max(-1.2, Math.min(1.2, cur.camP + st.pitchU)), dist = cur.dist;
      const target = [0, Y + cur.scale * 0.05, 0];
      const eye = [target[0] + Math.cos(camPitch) * Math.sin(camYaw) * dist, target[1] - Math.sin(camPitch) * dist * -1, target[2] + Math.cos(camPitch) * Math.cos(camYaw) * dist];
      eye[1] = target[1] + Math.sin(camPitch) * dist;
      if (cur.shake > 0.01 && live) { const k = cur.shake * 0.3; eye[0] += (Math.random() - 0.5) * k; eye[1] += (Math.random() - 0.5) * k; eye[2] += (Math.random() - 0.5) * k; }
      KP.under = eye[1] < 0;
      const asp = st.w / st.h, proj = M4.persp((st.narrow ? 0.17 : 0) + (cur.fov || 0.78), asp, 0.1, 900);
      proj[8] -= st.narrow ? 0 : mix(0.08, 0.3, cur.m); // 画面中心往右挪，给左边的文字留位置（鲲身子长，少挪一点）
      if (st.narrow) proj[9] -= 0.35;
      const view = M4.look(eye, target, [0, 1, 0]), vp = M4.mul(proj, view), ivp = M4.inv(vp);
      const day = mix(0, 1, cur.m);
      // 粒子：气泡、海雪、水花、上升时的风线
      if (live) {
        if (!isPeng && Math.random() < 0.6) spawn(1, () => ({ x: (Math.random() - 0.5) * 30, y: Y - 10 + Math.random() * 6, z: (Math.random() - 0.5) * 30, vx: 0, vy: 1.5 + Math.random(), vz: 0, life: 0.8, size: 3 + Math.random() * 7, kind: 1 }));
        if (cur.streak > 0.01) spawn(Math.ceil(cur.streak * 7), () => { const a = Math.random() * TAU, r = 3 + Math.random() * 12; return { x: Math.cos(a) * r, y: Y + (Math.random() - 0.5) * 24, z: Math.sin(a) * r, vx: 0, vy: (cur.streakDir || 1) * (50 + Math.random() * 40), vz: 0, life: 0.6, size: 1, kind: 3 }; });
        if (cur.bubbles > 0.01 && Y < 0) spawn(Math.ceil(cur.bubbles * 5), () => ({ x: (Math.random() - 0.5) * cur.scale * 0.5, y: Y + (Math.random() - 0.5) * cur.scale * 0.4, z: (Math.random() - 0.5) * cur.scale * 0.5, vx: (Math.random() - 0.5), vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5), life: 1, size: 2 + Math.random() * 5, kind: 1 }));
        if (isPeng && !st.anim && Math.random() < 0.8) spawn(2, () => ({ x: (Math.random() - 0.5) * 30, y: Y + 14, z: (Math.random() - 0.5) * 30, vx: 0, vy: -(18 + Math.random() * 14) * (KP.god ? 2 : 1), vz: 0, life: 1, size: 3 + Math.random() * 5, kind: 2 }));
      }
      st.pts = st.pts.filter((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.kind === 0) p.vy -= 18 * dt; if (p.kind === 1 && p.y > -0.2) p.life = 0; p.life -= dt * (p.kind === 0 ? 0.45 : p.kind === 3 ? 1.2 : 0.25); return p.life > 0 && (p.kind !== 0 || p.y > -1); });
      if (st.pts.length > 1600) st.pts.splice(0, st.pts.length - 1600);
      if (S) {
        const gl = S.gl, sun = [0.35, mix(0.5, 0.42, day), -0.6], sl = Math.hypot(...sun), SUN = sun.map((v) => v / sl);
        const uni = (P) => { gl.useProgram(P.p); if (P.U.uCam) gl.uniform3fv(P.U.uCam, eye); if (P.U.uSun) gl.uniform3fv(P.U.uSun, SUN); if (P.U.uTime) gl.uniform1f(P.U.uTime, t); if (P.U.uDay) gl.uniform1f(P.U.uDay, day); };
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        uni(S.bg); gl.uniformMatrix4fv(S.bg.U.uInvVP, false, ivp);
        gl.bindBuffer(gl.ARRAY_BUFFER, S.quad); let loc = gl.getAttribLocation(S.bg.p, "aP"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(loc);
        // 生灵
        build(S.pos, S.uv, { m: cur.m, t, flap, fold: cur.fold, swim: cur.swimA ?? 1, swimPh: st.swimPh }); normals(S.pos, S.nrm);
        gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
        uni(S.cr); gl.uniformMatrix4fv(S.cr.U.uVP, false, vp); gl.uniformMatrix4fv(S.cr.U.uModel, false, model); gl.uniform1f(S.cr.U.uScale, cur.scale); gl.uniform1f(S.cr.U.uM, cur.m);
        const attr = (buf, data, name) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); const l = gl.getAttribLocation(S.cr.p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); return l; };
        const l1 = attr(S.bPos, S.pos, "aPos"), l2 = attr(S.bNrm, S.nrm, "aNrm"), l3 = attr(S.bUV, S.uv, "aUV");
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, S.bIdx); gl.drawElements(gl.TRIANGLES, INDEX.length, gl.UNSIGNED_SHORT, 0);
        [l1, l2, l3].forEach((l) => gl.disableVertexAttribArray(l));
        // 水面
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        uni(S.wt); gl.uniformMatrix4fv(S.wt.U.uVP, false, vp);
        gl.bindBuffer(gl.ARRAY_BUFFER, S.quad); loc = gl.getAttribLocation(S.wt.p, "aP"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(loc);
        // 粒子
        gl.depthMask(false); gl.useProgram(S.pt.p); gl.uniformMatrix4fv(S.pt.U.uVP, false, vp); gl.uniform1f(S.pt.U.uPx, st.h * st.d * 0.05);
        loc = gl.getAttribLocation(S.pt.p, "aP");
        for (const kind of [0, 1]) {
          const arr = st.pts.filter((p) => p.kind === kind); if (!arr.length) continue;
          const data = new Float32Array(arr.length * 4); arr.forEach((p, i) => { data[i * 4] = p.x; data[i * 4 + 1] = p.y; data[i * 4 + 2] = p.z; data[i * 4 + 3] = Math.floor(p.size) + Math.min(0.99, Math.max(0, p.life) * (kind === 2 ? 0.5 : 0.85)); });
          gl.uniform3fv(S.pt.U.uCol, kind === 1 ? [0.7, 0.88, 1.0] : [0.97, 0.98, 1.0]);
          gl.bindBuffer(gl.ARRAY_BUFFER, S.bPt); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.POINTS, 0, arr.length);
        }
        gl.disableVertexAttribArray(loc);
        // 风线：俯冲时往上掠、爬升时往下掠
        const lines = st.pts.filter((p) => p.kind >= 2);
        if (lines.length && S.ln) {
          gl.useProgram(S.ln.p); gl.uniformMatrix4fv(S.ln.U.uVP, false, vp); gl.uniform3fv(S.ln.U.uCol, Y < 0 ? [0.7, 0.88, 1.0] : [0.28, 0.3, 0.33]);
          const data = new Float32Array(lines.length * 8); lines.forEach((p, i) => { const L = p.vy * 0.045, a = Math.max(0, p.life) * (p.kind === 3 ? 0.75 : 0.45); data.set([p.x, p.y, p.z, a, p.x, p.y - L, p.z, 0], i * 8); });
          const l = gl.getAttribLocation(S.ln.p, "aP"); gl.bindBuffer(gl.ARRAY_BUFFER, S.bPt); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.LINES, 0, lines.length * 2); gl.disableVertexAttribArray(l);
        }
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
      const li = Math.min(90000, Math.round(90000 * (1 - Math.exp(-(st.alt + scrollY * 2) / 14000))));
      read.innerHTML = isPeng ? `<span>抟扶摇而上</span><b>${li.toLocaleString("en-US")} 里</b><small>九万里，绝云气，负青天</small>` : `<span>北冥</span><b>不知其几千里</b><small>点一下它，化而为鸟</small>`;
    }
    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; st.last = performance.now(); const f = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(f); }; st.raf = requestAnimationFrame(f); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); }
    }
    st.loop = loop;
    // 交互：拖动转镜头（带惯性），轻点触发变化，鼠标位置让它转头看你
    c.addEventListener("pointerdown", (e) => { st.drag = { x: e.clientX, y: e.clientY, yaw: st.yaw, p: st.pitchU, lx: e.clientX, ly: e.clientY, moved: 0 }; c.setPointerCapture?.(e.pointerId); c.classList.add("dragging"); });
    c.addEventListener("pointermove", (e) => {
      const r = box.getBoundingClientRect(); st.lookT = [((e.clientX - r.left) / r.width - 0.65) * 2, -((e.clientY - r.top) / r.height - 0.5) * 2];
      if (!st.drag) return;
      st.drag.moved = Math.max(st.drag.moved, Math.hypot(e.clientX - st.drag.x, e.clientY - st.drag.y));
      st.yaw = st.drag.yaw - (e.clientX - st.drag.x) * 0.006; st.pitchU = Math.max(-0.9, Math.min(0.9, st.drag.p + (e.clientY - st.drag.y) * 0.004));
      st.vyaw = -(e.clientX - st.drag.lx) * 0.002; st.drag.lx = e.clientX; st.drag.ly = e.clientY;
      if (!st.running) draw(performance.now());
    });
    const up = () => { if (st.drag && st.drag.moved < 6) setPhase(!KP.day); st.drag = null; c.classList.remove("dragging"); };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", () => { st.drag = null; c.classList.remove("dragging"); });
    c.addEventListener("pointerleave", () => { st.lookT = [0, 0]; });
    st.onPhase = () => { setTitle(); st.vi = 0; st.vt = performance.now(); showVerse(); };
    listeners.push(st.onPhase);
    st.onResize = size; addEventListener("resize", size);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); }); st.io.observe(el);
    size(); loop();
    // 每次会话第一次进来，演一遍"化"
    try { if (!sessionStorage.getItem("kp-shown") && S && !reduce) { sessionStorage.setItem("kp-shown", "1"); st.state = KP.day ? "kun" : "peng"; setTimeout(() => st.go(KP.day), 600); } } catch (e) { /* 忽略 */ }
  }
  function unmountHero() {
    if (!hero) return; hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect(); removeEventListener("resize", hero.onResize);
    const i = listeners.indexOf(hero.onPhase); if (i >= 0) listeners.splice(i, 1);
    const l = hero.S && hero.S.gl.getExtension("WEBGL_lose_context"); if (l) l.loseContext(); hero = null;
  }

  /* ==========================================================================
     全站背景：白天飘过的羽毛，夜里上升的气泡
     ========================================================================== */
  const sky = {
    c: null, g: null, w: 0, h: 0, ps: [], raf: 0, running: false,
    init() {
      this.c = document.querySelector(".sky"); this.g = this.c.getContext("2d");
      this.size(); addEventListener("resize", () => this.size());
      document.addEventListener("visibilitychange", () => this.loop());
      this.loop();
    },
    size() { const d = Math.min(devicePixelRatio || 1, 2); this.w = innerWidth; this.h = innerHeight; this.c.width = this.w * d; this.c.height = this.h * d; this.c.style.width = this.w + "px"; this.c.style.height = this.h + "px"; this.g.setTransform(d, 0, 0, d, 0, 0); this.ps = Array.from({ length: 40 }, () => this.spawn(true)); },
    spawn(any) { return { x: Math.random() * this.w, y: any ? Math.random() * this.h : (KP.day ? -20 : this.h + 20), r: 1 + Math.random() * 3, v: 0.2 + Math.random() * 0.6, a: Math.random() * TAU, z: Math.random() }; },
    loop() {
      const want = enabled && !reduce && !document.hidden;
      if (want && !this.running) { this.running = true; const f = (t) => { if (!this.running) return; this.frame(t); this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); }
      else if (!want && this.running) { this.running = false; cancelAnimationFrame(this.raf); this.g.clearRect(0, 0, this.w, this.h); }
    },
    frame(t) {
      const g = this.g; g.clearRect(0, 0, this.w, this.h);
      this.ps.forEach((p, i) => {
        if (KP.day) {
          p.y += p.v * 0.7; p.x += Math.sin(t / 1500 + p.a) * 0.5; p.a += 0.01;
          g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(t / 900 + p.a) * 0.8); g.globalAlpha = 0.25 + p.z * 0.3; g.fillStyle = "#12202E";
          g.beginPath(); g.ellipse(0, 0, 2 + p.r, 7 + p.r * 2, 0, 0, TAU); g.fill(); g.fillRect(-0.4, 0, 0.8, 10 + p.r * 2); g.restore();
          if (p.y > this.h + 30) this.ps[i] = this.spawn(false);
        } else {
          p.y -= p.v; p.x += Math.sin(p.y * 0.03 + p.a) * 0.3;
          g.globalAlpha = 0.2 + p.z * 0.35; g.strokeStyle = "#8FD3FF"; g.lineWidth = 1; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.stroke();
          if (p.y < -20) this.ps[i] = this.spawn(false);
        }
      });
      g.globalAlpha = 1;
    },
  };

  /* ==========================================================================
     顶栏开关
     ========================================================================== */
  function initToggle() {
    const tools = document.querySelector(".bar-tools"); if (!tools || tools.querySelector(".kp-toggle")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "kp-toggle";
    b.innerHTML = `<i aria-hidden="true"></i><span>${KP.day ? "化而为鲲" : "化而为鸟"}</span>`; b.setAttribute("aria-pressed", KP.day ? "true" : "false");
    tools.prepend(b);
    b.addEventListener("click", () => setPhase(!KP.day));
  }

  /* ==========================================================================
     封面：同一张图里放着白天和夜里两个版本，跟着昼夜切换
     ========================================================================== */
  let seq = 0;
  function silhouette(m, cx, cy, s, ang, fill, stroke) {
    // 用离屏画布画好剪影，再转成 SVG 路径太重；这里直接画 SVG 的简化版
    const L = mix(0.2, 1.2, m), w = mix(0.14, 0.07, m), sw = mix(0.2, 0.28, m);
    const P = (x, y) => { const X = x * s, Y = y * s, c = Math.cos(ang), sn = Math.sin(ang); return `${(cx + X * c - Y * sn).toFixed(1)} ${(cy + X * sn + Y * c).toFixed(1)}`; };
    const body = `M${P(0.5 + mix(0.02, 0.12, m), 0)}Q${P(0.5, w)} ${P(0.3, w)}L${P(-0.3, w * 0.7)}L${P(-0.5, w * 0.3)}L${P(-0.76, mix(0.2, 0.13, m))}L${P(-0.5 - mix(0.08, 0.18, m), 0)}L${P(-0.76, -mix(0.2, 0.13, m))}L${P(-0.5, -w * 0.3)}L${P(-0.3, -w * 0.7)}L${P(0.3, -w)}Q${P(0.5, -w)} ${P(0.5 + mix(0.02, 0.12, m), 0)}Z`;
    const wing = (sg) => `M${P(0.28, sg * w * 0.8)}Q${P(0.26, sg * (w + L * 0.6))} ${P(0.2 - sw, sg * (w + L))}L${P(0.02 - sw * 0.5, sg * (w + L * 0.7))}L${P(0.06, sg * w * 0.8)}Z`;
    return `<path d="${wing(-1)}${wing(1)}${body}" fill="${fill}" ${stroke ? `stroke="${stroke}" stroke-width="1"` : ""}/>`;
  }
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "kunpeng")), id = "kp" + (seq++).toString(36);
    const W = 400, H = Math.round(400 * ratio);
    const cx = W * (0.45 + r() * 0.15), cy = H * (0.42 + r() * 0.12), ang = -0.4 + r() * 0.3;
    let clouds = ""; for (let i = 0; i < 12; i++) clouds += `<ellipse cx="${(r() * W).toFixed(0)}" cy="${(H * 0.82 + r() * H * 0.12).toFixed(0)}" rx="${(40 + r() * 70).toFixed(0)}" ry="${(10 + r() * 14).toFixed(0)}" fill="#fff" opacity="${(0.6 + r() * 0.35).toFixed(2)}"/>`;
    let bub = ""; for (let i = 0; i < 18; i++) bub += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * H).toFixed(0)}" r="${(1 + r() * 2.5).toFixed(1)}" fill="none" stroke="#8FD3FF" stroke-opacity="${(0.25 + r() * 0.4).toFixed(2)}"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5C96CD"/><stop offset=".8" stop-color="#EADDB8"/></linearGradient>
        <linearGradient id="${id}n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14345C"/><stop offset="1" stop-color="#020814"/></linearGradient>
      </defs>
      <g class="kp-d"><rect width="${W}" height="${H}" fill="url(#${id}d)"/><circle cx="${W * 0.2}" cy="${H * 0.22}" r="16" fill="#FFF4DA"/>${clouds}${silhouette(1, cx, cy, Math.min(W, H) * 0.3, ang, "rgba(16,28,42,.92)")}</g>
      <g class="kp-n"><rect width="${W}" height="${H}" fill="url(#${id}n)"/><rect width="${W}" height="${H * 0.1}" fill="#04101F"/><circle cx="${W * 0.2}" cy="${H * 0.05}" r="9" fill="#E8F1FF"/>${bub}${silhouette(0, cx, cy + H * 0.1, Math.min(W, H) * 0.62, ang * 0.3, "#091526", "rgba(170,215,255,.55)")}</g>
      <rect x="${W - 34}" y="${H - 34}" width="20" height="20" fill="${TC[x.type]}" class="kp-d"/><rect x="${W - 34}" y="${H - 34}" width="20" height="20" fill="${TCN[x.type]}" class="kp-n"/>
    </svg>`;
  }

  /* ==========================================================================
     fxkit 扩展
     ========================================================================== */
  const PENT = [293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
  window.FXKIT_EXT = window.FXKIT_EXT || {};
  window.FXKIT_EXT.kunpeng = {
    label: "鲲鹏",
    ui: { bg: "rgba(242,246,250,.96)", fg: "#12202E", accent: "#C8902E", line: "rgba(18,32,46,.14)", radius: "12px" },
    tilt: ".feature, .card a",
    magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .kp-toggle, .ht, .view-toggle button",
    reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head",
    hoverSel: "a, button",
    colors: () => (KP.day ? ["#12202E", "#C8902E", "#ffffff"] : ["#8FD3FF", "#E8F1FF", "#7FE0C2"]),
    css: `
      html[data-kit=kunpeng] .kit-cursor .a{width:30px;height:30px;margin:-15px;border-radius:50%;border:1px solid rgba(18,32,46,.45)}
      html[data-kit=kunpeng][data-phase=night] .kit-cursor .a{border-color:rgba(143,211,255,.6)}
      html[data-kit=kunpeng] .kit-cursor .b{width:6px;height:6px;margin:-3px;border-radius:50%;background:#C8902E}
      html[data-kit=kunpeng][data-phase=night] .kit-cursor .b{background:#8FD3FF;box-shadow:0 0 10px #8FD3FF}
      html[data-kit=kunpeng] .kit-cursor.lock .a{width:50px;height:50px;margin:-25px}
      html[data-kit=kunpeng] .kit-in{animation:kin-kp 1.1s cubic-bezier(.2,.7,.2,1) both}
      @keyframes kin-kp{from{opacity:0;transform:translateY(30px)}}
      html[data-kit=kunpeng][data-phase=night] .kit-in{animation-name:kin-kpn}
      @keyframes kin-kpn{from{opacity:0;transform:translateY(-24px);filter:blur(4px)}}
      .kp-intro{position:absolute;inset:0}
      .kp-intro p{position:absolute;left:0;right:0;bottom:12%;margin:0;text-align:center;font:400 clamp(28px,4vw,48px) "Liu Jian Mao Cao",cursive;color:#fff;text-shadow:0 2px 20px rgba(0,0,0,.4);transition:opacity .6s}`,
    sound: {
      // 昼：竹笛与古筝（G 徵调五声）；夜：低沉的鲸歌与水滴（D 小调五声）
      hover: (a) => (KP.day ? a.pluck(a.hz(392, a.MODES.penta, 3 + Math.floor(Math.random() * 6)), { vol: 0.05, dur: 1.4, damp: 0.996, bright: 0.6, cutoff: 5000, rev: 0.35 }) : a.drop(a.hz(587.3, a.MODES.mpenta, Math.floor(Math.random() * 5)), { vol: 0.016 })),
      click: (a, x = 0.5) => {
        const d = Math.floor(x * 6);
        if (KP.day) { a.pluck(a.hz(392, a.MODES.penta, d + 2), { vol: 0.12, dur: 2, bright: 0.6, cutoff: 5000 }); a.flute(a.hz(784, a.MODES.penta, d), { dur: 0.6, vol: 0.03, t: 0.05 }); }
        else { a.note(a.hz(146.8, a.MODES.mpenta, d + 2), { dur: 0.8, attack: 0.2, release: 1.2, vol: 0.05, glide: a.hz(146.8, a.MODES.mpenta, d + 3), rev: 0.8 }); a.drop(a.hz(587.3, a.MODES.mpenta, d), { t: 0.1 }); }
      },
      route: (a) => (KP.day ? [0, 1, 2, 3, 4, 5, 6].forEach((k, i) => a.pluck(a.hz(392, a.MODES.penta, k), { vol: 0.06, dur: 1.6, bright: 0.6, cutoff: 5000, t: i * 0.045 })) : [0, 2, 4].forEach((k, i) => a.drop(a.hz(440, a.MODES.mpenta, k + 2), { t: i * 0.14, vol: 0.022 }))),
      open: (a) => {
        if (KP.day) { [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((k, i) => a.pluck(a.hz(196, a.MODES.penta, k), { vol: 0.06, dur: 2, bright: 0.6, cutoff: 5000, t: i * 0.04 })); a.flute(784, { dur: 1.6, vol: 0.035, t: 0.5, glide: 880 }); }
        else { a.padChord([73.4, 110, 146.8], { dur: 3, vol: 0.03, type: "triangle", cutoff: 500 }); a.note(220, { dur: 2, attack: 0.6, release: 1.5, vol: 0.03, glide: 293.7, vib: 25, vibRate: 3, rev: 0.85, t: 0.4 }); }
      },
    },
    ambient(a) {
      return a.music({
        bpm: 72, root: 196, mode: a.MODES.penta, beats: 4,
        prog: [[0, 1, 2], [3, 4, 5], [1, 2, 3], [0, 2, 4]],
        live: () => (KP.day
          ? { bpm: 72, root: 196, mode: a.MODES.penta, prog: [[0, 2, 4], [3, 5, 7], [1, 3, 5], [0, 2, 4]],
              pad: (fs, i) => a.padChord(fs, { dur: i.chordDur, vol: 0.01, type: "triangle", cutoff: 1200 }),
              arp: { play: (f) => a.pluck(f, { vol: 0.05, dur: 1.8, bright: 0.6, cutoff: 5200, rev: 0.35, pan: Math.random() * 0.6 - 0.3 }), pattern: [0, 1, 2, null, 3, 2, 1, null], oct: 1, prob: 0.8 },
              mel: { play: (f) => a.flute(f, { dur: 1.1, vol: 0.028 }), prob: 0.35, every: 2, lo: 5, hi: 11, oct: 1 } }
          : { root: 73.4, mode: a.MODES.mpenta, prog: [[0, 2, 4], [3, 5, 7], [1, 3, 5], [0, 2, 4]],
              pad: (fs, i) => { a.padChord(fs, { dur: i.chordDur, vol: 0.03, type: "triangle", uni: 2, cutoff: 420 }); a.note(fs[0] / 2, { dur: i.chordDur, attack: 2.5, release: 3, vol: 0.025, rev: 0.3 }); },
              each: (i) => {
                if (i.s % 4 === 2 && Math.random() < 0.35) { const d = 5 + Math.floor(Math.random() * 5), f = i.hz(d, 1); a.note(f, { dur: 2.4, attack: 0.7, release: 1.6, vol: 0.022, glide: i.hz(d + (Math.random() < 0.5 ? 1 : -1), 1), glideT: 2, vib: 22, vibRate: 2.6, rev: 0.85 }); }
                if (Math.random() < 0.08) a.drop(i.hz(10 + Math.floor(Math.random() * 5), 1), { vol: 0.012 });
              } }),
      });
    },
    trail(api, x, y) {
      if (KP.day) { if (Math.random() < 0.12) api.add({ k: "feather", x, y, vx: api.rand(-0.5, 0.5), vy: api.rand(0.3, 0.9), a: api.rand(0, 6), life: 1, decay: 0.008 }); }
      else if (Math.random() < 0.4) api.add({ k: "kbub", x: x + api.rand(-4, 4), y, vy: -api.rand(0.5, 1.4), r: api.rand(1.5, 3.5), life: 1, decay: 0.015 });
    },
    burst(api, x, y) {
      if (KP.day) for (let i = 0; i < 26; i++) api.add({ k: "gale", x, y, a: (i / 26) * TAU, r: 6, life: 1, decay: 0.014 });
      else { for (let i = 0; i < 2; i++) api.add({ k: "ripple", x, y, r: 4 + i * 10, life: 1, decay: 0.016 }); for (let i = 0; i < 10; i++) api.add({ k: "kbub", x: x + api.rand(-20, 20), y: y + api.rand(-10, 10), vy: -api.rand(0.8, 2), r: api.rand(1.5, 4), life: 1, decay: 0.012 }); }
    },
    draw(api, p, a) {
      const g = api.g;
      if (p.k === "feather") { p.a += 0.04; p.x += p.vx + Math.sin(p.a) * 0.6; p.y += p.vy; g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(p.a) * 0.9); g.globalAlpha = a * 0.7; g.fillStyle = "#12202E"; g.beginPath(); g.ellipse(0, 0, 2.5, 8, 0, 0, TAU); g.fill(); g.fillRect(-0.4, 0, 0.8, 11); g.restore(); }
      if (p.k === "kbub") { p.y += p.vy; p.x += Math.sin(p.y * 0.08) * 0.3; g.globalAlpha = a * 0.8; g.strokeStyle = "#8FD3FF"; g.lineWidth = 1; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.stroke(); }
      if (p.k === "gale") { p.a += 0.08; p.r += 2.2; g.globalAlpha = a * 0.8; g.strokeStyle = "#12202E"; g.lineWidth = 1.2; g.beginPath(); g.arc(p.x, p.y - (1 - a) * 50, p.r, p.a, p.a + 0.5); g.stroke(); }
      if (p.k === "ripple") { p.r += 1.6; g.globalAlpha = a * 0.8; g.strokeStyle = "#8FD3FF"; g.lineWidth = 1.2; g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * 0.4, 0, 0, TAU); g.stroke(); }
    },
    async intro(api, { wait, label }) {
      // 一行原文，淡入淡出；真正的"化"留给首屏的三维场景
      const S = api.stage("#06101F");
      S.el.insertAdjacentHTML("beforeend", `<div class="kp-intro"><p>北冥有鱼，其名为鲲</p></div>${label}`);
      const { x, w, h } = S, t0 = performance.now(), dur = 2600, cap = S.el.querySelector(".kp-intro p");
      api.A.play("open");
      let swapped = false;
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / dur);
        const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgb(${Math.round(mix(6, 200, k * k))},${Math.round(mix(16, 212, k * k))},${Math.round(mix(31, 214, k * k))})`); g.addColorStop(1, "#06101F");
        x.fillStyle = g; x.fillRect(0, 0, w, h);
        if (!swapped && k > 0.5) { swapped = true; cap.style.opacity = 0; setTimeout(() => { cap.textContent = "化而为鸟，其名为鹏"; cap.style.opacity = 1; }, 300); }
        if (k < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(dur + 300);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    },
    saverBg: "#06101F",
    clockStyle: `font:400 clamp(60px,11vw,140px) "Liu Jian Mao Cao",cursive;color:#fff;text-shadow:0 2px 30px rgba(0,0,0,.35)`,
    clockBottom: true,
    saverInit(api, data) { data.snow = Array.from({ length: 160 }, () => [Math.random(), Math.random(), Math.random()]); },
    saverFrame(api, x, w, h, t, data) {
      const g = x.createLinearGradient(0, 0, 0, h);
      if (KP.day) { g.addColorStop(0, "#7F98A8"); g.addColorStop(0.7, "#E9E3D2"); g.addColorStop(1, "#C9D2CF"); } else { g.addColorStop(0, "#0F2A40"); g.addColorStop(1, "#01050A"); }
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      if (KP.day) { const C = cloudSprites(); for (let i = 0; i < 8; i++) { const sp = C[i % 6], sc = (0.8 + hash1(i) * 0.8) * (w / 1400), cw = sp.width * sc, ch = sp.height * sc; x.globalAlpha = 0.6; x.drawImage(sp, ((hash1(i * 3) * w + t * 20 * (1 + hash1(i))) % (w + cw)) - cw, h * (0.55 + hash1(i * 7) * 0.35), cw, ch); } x.globalAlpha = 1; }
      else data.snow.forEach((p) => { p[1] -= 0.0006 * (0.5 + p[2]); if (p[1] < 0) p[1] = 1; x.fillStyle = `rgba(200,225,245,${0.15 + p[2] * 0.4})`; x.fillRect(p[0] * w, p[1] * h, 1.5, 1.5); });
    },
    godName: "扶摇九万里",
    godTick(api) { if (KP.day && Math.random() < 0.3) api.add({ k: "gale", x: api.rand(0, api.W), y: api.rand(api.H * 0.3, api.H), a: api.rand(0, 6), r: 6, life: 1, decay: 0.01 }); },
    sig(api, SIG) { SIG.god = (on) => { KP.god = on; if (on && !KP.day) setPhase(true); }; },
  };

  /* ==========================================================================
     对外接口
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "项目", route: "projects", desc: "做过的东西。有的在天上，有的在水下。" },
      article: { name: "文章", title: "文章", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "视频", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "博客", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "其翼若垂天之云", all: "全部", related: "同游的", missing: "这里水太深，风也太大，什么都没有" },
    hint: SITE.question || "",
    footer: "抟扶摇而上者九万里，绝云气，负青天。",
    init(ctx) { ITEMS = ctx.items; sky.init(); initToggle(); },
    mountHero, unmountHero, cover,
    setEnabled(on) { enabled = on; sky.loop(); if (hero) hero.loop(); },
  };
})();
