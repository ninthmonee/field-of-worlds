/* ==========================================================================
   星图版 · 特效
   3D 天球（恒星、银河、星云、彗星、引力透镜、黑洞）+ 首屏星座与行星地平线 + 星图封面
   ========================================================================== */
(function () {
  "use strict";

  // 恒星光谱色：项目像太阳（G 型黄），文章蓝白（B 型），视频红巨星（M 型），博客白（A 型）
  const COLORS = { project: "#FFD27D", article: "#8FA8FF", video: "#FF9A76", blog: "#E8ECFF" };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = true;

  /* ==========================================================================
     背景：3D 天球（恒星、银河、星云）+ 引力透镜 + 彗星 + 流星 + 跃迁 + 黑洞
     ========================================================================== */
  function mulberry(seed) { let s = seed; return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r()); }
  // 银河带：在初始视角里斜穿画面中央的一条大圆，再换算到世界坐标
  function viewBand(th, lat) {
    const a = 0.42, yaw0 = 0.6, pitch0 = -0.12;
    const u = [Math.cos(a), Math.sin(a), 0], v = [0, 0, 1], n = [-Math.sin(a), Math.cos(a), 0];
    let X = u[0] * Math.cos(th) + v[0] * Math.sin(th) + n[0] * lat, Y = u[1] * Math.cos(th) + v[1] * Math.sin(th) + n[1] * lat, Z = u[2] * Math.cos(th) + v[2] * Math.sin(th) + n[2] * lat;
    const L = Math.hypot(X, Y, Z); X /= L; Y /= L; Z /= L;
    const cp = Math.cos(pitch0), sp = Math.sin(pitch0), c = Math.cos(yaw0), sn = Math.sin(yaw0);
    const y = cp * Y + sp * Z, z1 = -sp * Y + cp * Z;
    return [c * X + sn * z1, y, -sn * X + c * z1];
  }
  const sky = {
    c: null, ctx: null, w: 0, h: 0, stars: [], dust: [], nebs: [], mx: 0.5, my: 0.5, tmx: 0.5, tmy: 0.5, px: -9999, py: -9999,
    warp: 0, warpTarget: 0, dim: 0, dimTarget: 0, shoot: null, nextShoot: 0, comet: null, nextComet: 0, raf: 0, running: false,
    sv: 0, lastY: 0, yaw: 0.6, pitch: -0.12, hole: 0, holeTarget: 0,
    init() {
      this.c = document.querySelector(".sky");
      this.ctx = this.c.getContext("2d");
      this.build(); this.resize();
      addEventListener("resize", () => this.resize());
      addEventListener("pointermove", (e) => { this.tmx = e.clientX / this.w; this.tmy = e.clientY / this.h; this.px = e.clientX; this.py = e.clientY; }, { passive: true });
      addEventListener("pointerleave", () => { this.px = this.py = -9999; });
      document.addEventListener("visibilitychange", () => this.loop());
      addEventListener("scroll", () => { if (!this.running) this.frame(performance.now()); }, { passive: true });
      this.nextComet = performance.now() + 6000;
      this.loop();
    },
    build() {
      const r = mulberry(7);
      const tints = ["255,255,255", "255,255,255", "255,255,255", "214,224,255", "255,241,214", "255,214,196", "190,206,255"];
      this.stars = [];
      for (let i = 0; i < 1700; i++) {
        const u = r() * 2 - 1, th = r() * 6.2832, q = Math.sqrt(1 - u * u);
        const mag = Math.pow(r(), 3.2);
        this.stars.push({ x: q * Math.cos(th), y: u, z: q * Math.sin(th), s: 0.5 + mag * 2.6, a: 0.25 + mag * 0.75, c: tints[Math.floor(r() * tints.length)], tw: 0.5 + r() * 2.5, ph: r() * 6.28, big: mag > 0.55 });
      }
      this.dust = [];
      for (let i = 0; i < 3200; i++) {
        const th = r() * 6.2832, lat = gauss(r) * 0.09 * (1 + 0.6 * Math.sin(th * 3));
        const [x, y, z] = viewBand(th, lat);
        const warm = r() < 0.35;
        this.dust.push({ x, y, z, s: 0.6 + r() * 1.1, a: 0.06 + r() * 0.22, c: warm ? "255,226,196" : "200,212,255" });
      }
      // 星云：沿银河带分布的几团彩色光
      const cols = [["150,110,255", "255,120,190"], ["90,150,255", "120,240,255"], ["255,140,110", "255,210,140"], ["120,90,220", "90,200,255"], ["255,110,170", "150,120,255"], ["110,200,230", "160,140,255"]];
      this.nebs = cols.map((cc, i) => {
        const th = (i < 4 ? 1.5708 + (i - 1.5) * 0.45 : (i / cols.length) * 6.2832) + (r() - 0.5) * 0.3, lat = gauss(r) * 0.08;
        const [x, y, z] = viewBand(th, lat);
        return { x, y, z, size: 0.16 + r() * 0.16, sprite: this.sprite(cc, mulberry(100 + i)) };
      });
    },
    sprite([c1, c2], r) {
      const S = 256, cv = document.createElement("canvas"); cv.width = cv.height = S;
      const g = cv.getContext("2d");
      for (let k = 0; k < 14; k++) {
        const x = S / 2 + gauss(r) * S * 0.12, y = S / 2 + gauss(r) * S * 0.12, rad = S * (0.12 + r() * 0.3);
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        const col = r() < 0.5 ? c1 : c2;
        gr.addColorStop(0, `rgba(${col},${0.1 + r() * 0.12})`); gr.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gr; g.fillRect(0, 0, S, S);
      }
      // 圆形渐隐遮罩，避免贴图的方形边缘
      g.globalCompositeOperation = "destination-in";
      const m = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); m.addColorStop(0, "rgba(0,0,0,1)"); m.addColorStop(0.6, "rgba(0,0,0,.8)"); m.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = m; g.fillRect(0, 0, S, S);
      return cv;
    },
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      this.w = innerWidth; this.h = innerHeight;
      this.c.width = this.w * dpr; this.c.height = this.h * dpr;
      this.c.style.width = this.w + "px"; this.c.style.height = this.h + "px";
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!this.running) this.frame(performance.now());
    },
    loop() {
      const want = enabled && !reduce && !document.hidden;
      if (want && !this.running) { this.running = true; const step = (t) => { if (!this.running) return; this.frame(t); this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); }
      else if (!want && this.running) { this.running = false; cancelAnimationFrame(this.raf); this.frame(performance.now()); }
    },
    frame(now) {
      const { ctx, w, h } = this, t = now / 1000, live = this.running;
      if (!live) { this.dim = this.dimTarget; this.warp = this.warpTarget; this.hole = this.holeTarget; }
      this.mx += (this.tmx - this.mx) * 0.035; this.my += (this.tmy - this.my) * 0.035;
      this.warp += (this.warpTarget - this.warp) * (this.warpTarget > this.warp ? 0.09 : 0.06);
      this.dim += (this.dimTarget - this.dim) * 0.06;
      this.hole += (this.holeTarget - this.hole) * 0.03;
      const sy = scrollY; this.sv += (Math.min(60, Math.abs(sy - this.lastY)) - this.sv) * 0.2; this.lastY = sy;
      // 相机：缓慢自转 + 跟随鼠标 + 滚动时"抬头"
      const yaw = this.yaw + t * (live ? 0.006 : 0) + (this.mx - 0.5) * 0.45;
      const pitch = this.pitch + (this.my - 0.5) * 0.25 - Math.min(0.55, sy / 3200);
      const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const f = Math.max(w, h) * 0.78, cx = w / 2, cy = h / 2;
      const proj = (p) => {
        const x1 = p.x * cyw - p.z * syw, z1 = p.x * syw + p.z * cyw;
        const y2 = p.y * cp - z1 * sp, z2 = p.y * sp + z1 * cp;
        if (z2 < 0.08) return null;
        return [cx + (x1 / z2) * f, cy + (y2 / z2) * f, z2];
      };
      ctx.clearRect(0, 0, w, h);
      const fade = 1 - this.dim * 0.5;
      // 星云（加色混合）
      ctx.globalCompositeOperation = "lighter";
      this.nebs.forEach((n) => { const q = proj(n); if (!q) return; const S = (n.size / q[2]) * f; if (q[0] < -S || q[0] > w + S || q[1] < -S || q[1] > h + S) return; ctx.globalAlpha = 0.9 * fade; ctx.drawImage(n.sprite, q[0] - S, q[1] - S, S * 2, S * 2); });
      // 银河星尘
      for (const d of this.dust) { const q = proj(d); if (!q || q[0] < 0 || q[0] > w || q[1] < 0 || q[1] > h) continue; ctx.globalAlpha = d.a * fade; ctx.fillStyle = `rgb(${d.c})`; ctx.fillRect(q[0], q[1], d.s, d.s); }
      ctx.globalCompositeOperation = "source-over";
      // 恒星
      const wp = this.warp, streak = live ? Math.min(40, this.sv * 0.9) : 0;
      const L = 150, lensOn = live && this.px > -999 && wp < 0.05;
      const hole = this.hole, hx = w / 2, hy = h * 0.45;
      for (const s of this.stars) {
        const q = proj(s); if (!q) continue;
        let [x, y] = q;
        if (x < -40 || x > w + 40 || y < -40 || y > h + 40) continue;
        let boost = 0;
        // 引力透镜：光标周围的星光被推开
        if (lensOn) { const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy); if (d < L && d > 0.1) { const k = Math.pow(1 - d / L, 2); x += (dx / d) * k * 34; y += (dy / d) * k * 34; boost = k * 0.6; } }
        // 黑洞：星光绕中心旋转并被吸入
        if (hole > 0.01) { const dx = x - hx, dy = y - hy, d = Math.hypot(dx, dy) || 1, R = Math.max(w, h) * 0.6 * hole; if (d < R) { const k = 1 - d / R, ang = Math.atan2(dy, dx) + k * k * 3.2 * hole + t * k * 0.8, nd = d * (1 - k * 0.55 * hole); x = hx + Math.cos(ang) * nd; y = hy + Math.sin(ang) * nd; boost += k * 0.4; } }
        const tw = live ? 0.7 + 0.3 * Math.sin(t * s.tw + s.ph) : 0.9;
        const a = Math.min(1, (s.a * tw + boost) * fade + wp * 0.4);
        ctx.globalAlpha = a; ctx.fillStyle = ctx.strokeStyle = `rgb(${s.c})`;
        if (wp > 0.02) {
          const dx = x - cx, dy = y - cy, k = 1 + wp * wp * 1.9;
          ctx.lineWidth = s.s * 0.8 * (1 + wp);
          ctx.beginPath(); ctx.moveTo(x + dx * wp * 0.15, y + dy * wp * 0.15); ctx.lineTo(cx + dx * k, cy + dy * k); ctx.stroke();
        } else if (streak > 2) {
          ctx.lineWidth = s.s * 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + streak * (0.4 + s.s * 0.25)); ctx.stroke();
        } else if (s.big) {
          ctx.beginPath(); ctx.arc(x, y, s.s * 0.6, 0, 6.28); ctx.fill();
          ctx.globalAlpha = a * 0.22; ctx.beginPath(); ctx.arc(x, y, s.s * 2.6, 0, 6.28); ctx.fill();
          if (s.s > 2.4) { ctx.globalAlpha = a * 0.35; ctx.lineWidth = 0.6; const Lr = s.s * 4 * tw; ctx.beginPath(); ctx.moveTo(x - Lr, y); ctx.lineTo(x + Lr, y); ctx.moveTo(x, y - Lr); ctx.lineTo(x, y + Lr); ctx.stroke(); }
        } else ctx.fillRect(x, y, s.s, s.s);
      }
      // 透镜光环
      if (lensOn) {
        const gr = ctx.createRadialGradient(this.px, this.py, 22, this.px, this.py, 46);
        gr.addColorStop(0, "rgba(200,215,255,0)"); gr.addColorStop(0.5, `rgba(200,215,255,${0.07 * fade})`); gr.addColorStop(1, "rgba(200,215,255,0)");
        ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(this.px, this.py, 46, 0, 6.28); ctx.fill();
      }
      // 彗星
      if (live && wp < 0.05) {
        if (!this.comet && now > this.nextComet) {
          const fromRight = Math.random() < 0.6;
          this.comet = { x: fromRight ? w + 60 : -60, y: Math.random() * h * 0.35, vx: (fromRight ? -1 : 1) * (1.6 + Math.random()), vy: 0.5 + Math.random() * 0.6, tail: [] };
          this.nextComet = now + 22000 + Math.random() * 20000;
        }
        const c = this.comet;
        if (c) {
          c.x += c.vx; c.y += c.vy;
          for (let k = 0; k < 4; k++) c.tail.push({ x: c.x, y: c.y, vx: -c.vx * (0.2 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.5, vy: -c.vy * (0.2 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.5, life: 1 });
          ctx.globalCompositeOperation = "lighter";
          c.tail = c.tail.filter((p) => (p.life -= 0.012) > 0);
          c.tail.forEach((p) => { p.x += p.vx; p.y += p.vy; ctx.globalAlpha = p.life * 0.35 * fade; ctx.fillStyle = p.life > 0.6 ? "#DDF4FF" : "#7FB8FF"; ctx.fillRect(p.x, p.y, 1.6, 1.6); });
          const hg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 18); hg.addColorStop(0, "rgba(240,250,255,.95)"); hg.addColorStop(0.3, "rgba(150,210,255,.4)"); hg.addColorStop(1, "rgba(150,210,255,0)");
          ctx.globalAlpha = fade; ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(c.x, c.y, 18, 0, 6.28); ctx.fill();
          ctx.globalCompositeOperation = "source-over";
          if (c.x < -200 || c.x > w + 200 || c.y > h + 200) this.comet = null;
        }
        // 流星
        if (!this.shoot && now > this.nextShoot) {
          const r = Math.random;
          this.shoot = { x: w * (0.2 + r() * 0.7), y: h * r() * 0.4, vx: -(5 + r() * 5), vy: 2.2 + r() * 2, life: 0, max: 50 + r() * 30 };
          this.nextShoot = now + 3500 + Math.random() * 6000;
        }
        if (this.shoot) {
          const s = this.shoot; s.life++; s.x += s.vx; s.y += s.vy;
          const k = Math.sin((s.life / s.max) * Math.PI);
          const g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 14, s.y - s.vy * 14);
          g.addColorStop(0, `rgba(255,248,230,${0.9 * k})`); g.addColorStop(1, "rgba(255,248,230,0)");
          ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 14, s.y - s.vy * 14); ctx.stroke();
          if (s.life > s.max) this.shoot = null;
        }
      }
      // 黑洞本体：吸积盘 + 光子环 + 事件视界
      if (hole > 0.02) {
        const R = Math.min(w, h) * 0.12 * hole;
        ctx.save(); ctx.translate(hx, hy);
        ctx.globalCompositeOperation = "lighter";
        for (let k = 0; k < 3; k++) {
          ctx.save(); ctx.rotate(-0.22 + k * 0.04); ctx.scale(1, 0.26 - k * 0.04);
          const gr = ctx.createRadialGradient(0, 0, R * 1.1, 0, 0, R * (3.2 + k * 0.6));
          gr.addColorStop(0, `rgba(255,236,190,${0.75 * hole})`); gr.addColorStop(0.35, `rgba(255,150,70,${0.45 * hole})`); gr.addColorStop(1, "rgba(255,80,40,0)");
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R * (3.2 + k * 0.6), 0, 6.28); ctx.fill(); ctx.restore();
        }
        const ring = ctx.createRadialGradient(0, 0, R * 0.95, 0, 0, R * 1.35); ring.addColorStop(0, "rgba(255,240,210,0)"); ring.addColorStop(0.4, `rgba(255,240,210,${0.9 * hole})`); ring.addColorStop(1, "rgba(255,200,140,0)");
        ctx.fillStyle = ring; ctx.beginPath(); ctx.arc(0, 0, R * 1.35, 0, 6.28); ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.28); ctx.fill();
        ctx.restore();
      }
      // 跃迁时中心的白光
      if (wp > 0.3) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.6);
        g.addColorStop(0, `rgba(230,235,255,${(wp - 0.3) * 0.5})`); g.addColorStop(1, "rgba(230,235,255,0)");
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      ctx.globalAlpha = 1;
    },
  };

  /* ==========================================================================
     首屏：星座（能量光流、光标连线、星座标签、点击诞生新星）+ 行星地平线
     ========================================================================== */
  let hero = null;
  const shortName = (t) => { const s = String(t).split(/[：:]/)[0]; return s.length > 10 ? s.slice(0, 9) + "…" : s; };
  function mountHero(el, ctx) {
    const box = el.querySelector(".hero-fx");
    const c = document.createElement("canvas"); box.appendChild(c);
    const g = c.getContext("2d");
    const tip = el.querySelector(".hero-tip");
    const st = { c, g, el, tip, stars: [], groups: {}, hover: null, active: null, mx: -9999, my: -9999, born: [], t0: performance.now(), raf: 0, running: false, visible: true };
    hero = st;

    function layout() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const r = box.getBoundingClientRect();
      st.w = r.width; st.h = r.height;
      c.width = st.w * dpr; c.height = st.h * dpr; c.style.width = st.w + "px"; c.style.height = st.h + "px";
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const narrow = st.w < 760;
      st.narrow = narrow;
      const centers = narrow
        ? { project: [0.2, st.h - 230], article: [0.72, st.h - 250], video: [0.36, st.h - 130], blog: [0.82, st.h - 120] }
        : { project: [0.68, 0.28], blog: [0.89, 0.2], article: [0.86, 0.58], video: [0.63, 0.64] };
      const rad = narrow ? 52 : Math.min(st.w * 0.085, st.h * 0.15);
      st.stars = []; st.groups = {};
      ctx.order.forEach((t, gi) => {
        const [fx, fy] = centers[t];
        const cx = fx * st.w, cy = narrow ? fy : fy * st.h;
        const list = ctx.items.filter((x) => x.type === t).slice().reverse();
        const pts = [];
        list.forEach((x) => {
          const rr = ctx.rng(ctx.hash(x.slug));
          let p, tries = 0;
          do {
            const ang = rr() * Math.PI * 2, d = rad * (0.25 + rr() * 0.85);
            p = { x: cx + Math.cos(ang) * d * 1.25, y: cy + Math.sin(ang) * d };
            tries++;
          } while (tries < 30 && pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < rad * 0.55));
          const s = { ...p, item: x, type: t, size: x.featured ? 3.8 : 2.5 + rr() * 0.8, ph: rr() * 6.28, tw: 0.8 + rr() * 1.6, depth: 0.6 + gi * 0.25 };
          pts.push(s); st.stars.push(s);
        });
        st.groups[t] = { stars: pts, cx, cy, depth: 0.6 + gi * 0.25, pulse: -gi * 0.7, label: ctx.types[t].title || ctx.types[t].name, lowest: Math.max(cy + rad * 0.6, ...pts.map((p) => p.y)) };
      });
      if (!st.running) draw(performance.now());
    }

    // 从轨道俯瞰的行星地平线：尺寸变化时画一次，之后每帧只贴图（随滚动下沉、随鼠标轻移）
    let planetCache = null;
    function buildPlanet() {
      const W = st.w, H = st.h, R = Math.max(W * 1.25, 1400), capH = Math.min(H * 0.5, 460);
      const cv = document.createElement("canvas"), dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = (W + 80) * dpr; cv.height = (capH + 260) * dpr;
      const p = cv.getContext("2d"); p.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cx = (W + 80) / 2, top = 260, cy = top + R;  // 弧顶在 y=top，上方留出光晕空间
      const body = p.createRadialGradient(cx - R * 0.3, cy - R * 0.9, R * 0.1, cx, cy, R);
      body.addColorStop(0, "#1B2A5A"); body.addColorStop(0.5, "#0B1230"); body.addColorStop(1, "#05071A");
      p.fillStyle = body; p.beginPath(); p.arc(cx, cy, R, 0, 6.28); p.fill();
      p.save(); p.beginPath(); p.arc(cx, cy, R, 0, 6.28); p.clip(); p.filter = "blur(12px)";
      for (let k = 0; k < 4; k++) { p.globalAlpha = 0.07; p.fillStyle = k % 2 ? "#6F96F0" : "#A9BCF5"; p.beginPath(); p.ellipse(cx + (k - 1.5) * 90, top + 50 + k * 46, R * 0.8, 16 + (k % 2) * 12, 0, 0, 6.28); p.fill(); }
      p.restore(); p.filter = "none"; p.globalAlpha = 1;
      const atm = p.createRadialGradient(cx, cy, R * 0.985, cx, cy, R * 1.04);
      atm.addColorStop(0, "rgba(120,200,255,0)"); atm.addColorStop(0.45, "rgba(120,200,255,.55)"); atm.addColorStop(0.6, "rgba(160,220,255,.25)"); atm.addColorStop(1, "rgba(120,200,255,0)");
      p.fillStyle = atm; p.beginPath(); p.arc(cx, cy, R * 1.04, 0, 6.28); p.fill();
      const sx = cx + R * 0.32, sy2 = cy - Math.sqrt(R * R - (R * 0.32) ** 2) - 2;
      p.globalCompositeOperation = "lighter";
      const sun = p.createRadialGradient(sx, sy2, 0, sx, sy2, 220); sun.addColorStop(0, "rgba(255,240,210,.85)"); sun.addColorStop(0.15, "rgba(255,210,140,.25)"); sun.addColorStop(1, "rgba(255,210,140,0)");
      p.fillStyle = sun; p.fillRect(sx - 220, sy2 - 220, 440, 440);
      p.globalAlpha = 0.5; p.strokeStyle = "rgba(255,230,190,.6)"; p.lineWidth = 1; p.beginPath(); p.moveTo(sx - 260, sy2); p.lineTo(sx + 260, sy2); p.stroke();
      planetCache = { cv, w: W + 80, h: capH + 260, top, W, H, capH };
    }
    function planet() {
      if (!planetCache || planetCache.W !== st.w || planetCache.H !== st.h) buildPlanet();
      const P = planetCache, y = st.h - P.capH * (st.narrow ? 0.12 : 0.42) - P.top + scrollY * 0.35, x = -40 + (sky.mx - 0.5) * -30;
      if (y > st.h) return;
      g.drawImage(P.cv, x, y, P.w, P.h);
    }

    function polyPoint(pts, p) { const i = Math.min(pts.length - 2, Math.floor(p)), k = p - i; const a = pts[i], b = pts[i + 1]; return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k]; }

    function draw(now) {
      const t = (now - st.t0) / 1000;
      const anim = enabled && !reduce;
      const prog = anim ? Math.min(1, t / 2.2) : 1;
      g.clearRect(0, 0, st.w, st.h);
      planet();
      const focus = st.active || (st.hover && st.hover.type);
      ctx.order.forEach((type, gi) => {
        const grp = st.groups[type]; if (!grp) return;
        const col = COLORS[type];
        const ox = -(sky.mx - 0.5) * 36 * grp.depth, oy = -(sky.my - 0.5) * 24 * grp.depth;
        grp.ox = ox; grp.oy = oy;
        const on = focus === type, dimmed = focus && !on;
        const pts = grp.stars, segs = pts.length - 1;
        const local = Math.max(0, Math.min(1, prog * 1.6 - gi * 0.12));
        g.save(); g.translate(ox, oy);
        // 连线
        g.strokeStyle = col; g.lineWidth = on ? 1.6 : 1;
        g.globalAlpha = dimmed ? 0.12 : on ? 0.85 : 0.32;
        g.setLineDash(on ? [] : [3, 4]);
        if (on) { g.shadowColor = col; g.shadowBlur = 10; }
        g.beginPath();
        for (let i = 0; i < segs; i++) {
          const a = pts[i], b = pts[i + 1];
          const k = Math.max(0, Math.min(1, local * segs - i));
          if (k <= 0) break;
          g.moveTo(a.x, a.y); g.lineTo(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k);
        }
        g.stroke(); g.setLineDash([]); g.shadowBlur = 0;
        // 能量光点沿连线流动
        if (anim && segs > 0 && local >= 1) {
          grp.pulse += 0.012 * (on ? 2.2 : 1);
          if (grp.pulse > segs + 1.5) grp.pulse = -0.5;
          const p = grp.pulse;
          if (p >= 0 && p <= segs) {
            for (let k = 0; k < 8; k++) {
              const pp = p - k * 0.035; if (pp < 0) break;
              const [x, y] = polyPoint(pts, pp);
              g.globalAlpha = (1 - k / 8) * (dimmed ? 0.2 : 0.9);
              const rr = (on ? 3.2 : 2.4) * (1 - k / 10);
              const gg = g.createRadialGradient(x, y, 0, x, y, rr * 4); gg.addColorStop(0, "#fff"); gg.addColorStop(0.3, col); gg.addColorStop(1, hexA(col, 0));
              g.fillStyle = gg; g.beginPath(); g.arc(x, y, rr * 4, 0, 6.28); g.fill();
            }
          }
        }
        // 星座名
        g.globalAlpha = (dimmed ? 0.25 : on ? 1 : 0.5) * Math.min(1, local * 2);
        g.fillStyle = on ? col : "#C9CCE0";
        g.font = `500 ${on ? 15 : 13}px "Noto Serif SC", "Noto Serif CJK SC", serif`;
        g.textAlign = "center";
        g.fillText(grp.label, grp.cx, grp.lowest + 30);
        // 星
        pts.forEach((s, i) => {
          const appear = Math.max(0, Math.min(1, local * (segs + 1) - i + 0.3));
          if (appear <= 0) return;
          const tw = anim ? 0.75 + 0.25 * Math.sin(t * s.tw + s.ph) : 1;
          const hov = st.hover === s;
          const near = Math.max(0, 1 - Math.hypot(s.x + ox - st.mx, s.y + oy - st.my) / 170);
          const R = s.size * (hov ? 1.8 : 1 + near * 0.5);
          g.globalCompositeOperation = "lighter";
          const glow = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, R * (hov ? 10 : 6.5));
          glow.addColorStop(0, col); glow.addColorStop(0.15, hexA(col, 0.45)); glow.addColorStop(1, hexA(col, 0));
          g.globalAlpha = appear * tw * (dimmed ? 0.35 : on || hov ? 1 : 0.85);
          g.fillStyle = glow; g.beginPath(); g.arc(s.x, s.y, R * (hov ? 10 : 6.5), 0, 6.28); g.fill();
          g.globalCompositeOperation = "source-over";
          g.fillStyle = "#FFFFFF"; g.beginPath(); g.arc(s.x, s.y, R * 0.55, 0, 6.28); g.fill();
          // 呼吸光环
          if (anim && (on || hov || s.item.featured)) { const pr = (t * 0.6 + s.ph) % 1; g.globalAlpha = (1 - pr) * 0.5 * appear; g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.arc(s.x, s.y, R * 2 + pr * 18, 0, 6.28); g.stroke(); }
          if (s.item.featured || hov) {
            g.save(); g.translate(s.x, s.y); g.rotate(anim ? t * 0.15 : 0);
            g.strokeStyle = col; g.lineWidth = 1; g.globalAlpha = appear * (hov ? 0.9 : 0.6) * tw;
            const Lr = R * (hov ? 9 : 7);
            g.beginPath(); g.moveTo(-Lr, 0); g.lineTo(Lr, 0); g.moveTo(0, -Lr); g.lineTo(0, Lr); g.stroke();
            g.globalAlpha *= 0.5; g.rotate(0.785); g.beginPath(); g.moveTo(-Lr * 0.5, 0); g.lineTo(Lr * 0.5, 0); g.moveTo(0, -Lr * 0.5); g.lineTo(0, Lr * 0.5); g.stroke();
            g.restore();
          }
          // 激活的星座：每颗星旁边浮现作品名
          if (on && !hov) { g.globalAlpha = appear * 0.9; g.fillStyle = col; g.font = '500 12px "Noto Serif SC", serif'; g.textAlign = "left"; g.fillText(shortName(s.item.title), s.x + 10, s.y - 8); }
        });
        g.restore();
      });
      // 光标连线：你也是星座的一部分
      if (anim && st.mx > -999 && !st.overUI) {
        st.stars.forEach((s) => {
          const grp = st.groups[s.type], x = s.x + grp.ox, y = s.y + grp.oy, d = Math.hypot(x - st.mx, y - st.my);
          if (d < 170) { g.globalAlpha = (1 - d / 170) * 0.55; g.strokeStyle = COLORS[s.type]; g.lineWidth = 1; g.beginPath(); g.moveTo(st.mx, st.my); g.lineTo(x, y); g.stroke(); }
        });
      }
      // 点击诞生的新星
      st.born = st.born.filter((b) => {
        const age = (now - b.t) / 1000; if (age > 7) return false;
        const fade = age > 5 ? 1 - (age - 5) / 2 : 1;
        const flash = Math.max(0, 1 - age * 2.5);
        g.globalCompositeOperation = "lighter";
        if (flash > 0) { const fr = 30 + (1 - flash) * 90; const fg = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, fr); fg.addColorStop(0, `rgba(255,250,235,${flash})`); fg.addColorStop(1, "rgba(255,220,160,0)"); g.globalAlpha = 1; g.fillStyle = fg; g.beginPath(); g.arc(b.x, b.y, fr, 0, 6.28); g.fill(); }
        const gl = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, 16); gl.addColorStop(0, "#FFF6E0"); gl.addColorStop(0.2, "rgba(255,226,170,.5)"); gl.addColorStop(1, "rgba(255,226,170,0)");
        g.globalAlpha = fade; g.fillStyle = gl; g.beginPath(); g.arc(b.x, b.y, 16, 0, 6.28); g.fill();
        g.globalCompositeOperation = "source-over";
        b.links.forEach((s, i) => {
          const grp = st.groups[s.type], x = s.x + grp.ox, y = s.y + grp.oy, k = Math.min(1, Math.max(0, (age - 0.2 - i * 0.25) / 0.8));
          g.globalAlpha = 0.6 * fade; g.strokeStyle = "#FFE2AA"; g.setLineDash([2, 4]); g.lineWidth = 1;
          g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x + (x - b.x) * k, b.y + (y - b.y) * k); g.stroke(); g.setLineDash([]);
        });
        return true;
      });
      g.globalAlpha = 1;
    }

    function loop() {
      const want = enabled && !reduce && st.visible && !document.hidden;
      if (want && !st.running) { st.running = true; const step = (n) => { if (!st.running) return; draw(n); st.raf = requestAnimationFrame(step); }; st.raf = requestAnimationFrame(step); }
      else if (!want && st.running) { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now() + 9999); }
    }
    st.loop = loop;

    function local(e) { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function hit(e) {
      const [x, y] = local(e);
      let best = null, bd = 22;
      st.stars.forEach((s) => { const grp = st.groups[s.type]; const d = Math.hypot(s.x + grp.ox - x, s.y + grp.oy - y); if (d < bd) { bd = d; best = s; } });
      return best;
    }
    function showTip(s) {
      if (!s) { tip.classList.remove("on"); return; }
      const grp = st.groups[s.type];
      tip.dataset.type = s.type;
      tip.innerHTML = `<span class="kind" data-type="${s.type}">${ctx.esc(ctx.types[s.type].name)}</span><strong>${ctx.esc(s.item.title)}</strong><small>${ctx.shortDate(s.item.date)}，点击进入</small>`;
      const left = s.x + grp.ox, top = s.y + grp.oy;
      const flip = left > st.w - 300;
      tip.style.left = (flip ? left - 16 : left + 16) + "px";
      tip.style.top = top + "px";
      tip.classList.toggle("flip", flip);
      tip.classList.add("on");
    }
    st.onMove = (e) => {
      [st.mx, st.my] = local(e);
      st.overUI = !!e.target.closest("a, button");
      if (st.overUI) { if (st.hover) { st.hover = null; showTip(null); el.style.cursor = ""; } return; }
      const s = hit(e);
      if (s !== st.hover) { st.hover = s; showTip(s); el.style.cursor = s ? "pointer" : ""; if (!st.running) draw(performance.now() + 9999); }
    };
    st.onLeave = () => { st.hover = null; st.mx = st.my = -9999; showTip(null); el.style.cursor = ""; };
    st.onClick = (e) => {
      if (e.target.closest("a, button")) return;
      const s = hit(e);
      if (s) { ctx.go(`#/p/${s.item.slug}`, null); return; }
      // 在空白处诞生一颗新星，连向最近的两颗
      const [x, y] = local(e);
      const links = st.stars.map((q) => { const grp = st.groups[q.type]; return [q, Math.hypot(q.x + grp.ox - x, q.y + grp.oy - y)]; }).sort((a, b) => a[1] - b[1]).slice(0, 2).map((a) => a[0]);
      st.born.push({ x, y, t: performance.now(), links });
      if (st.born.length > 6) st.born.shift();
    };
    st.onType = (e) => { const a = e.target.closest(".ht"); st.active = a ? a.dataset.type : null; if (!st.running) draw(performance.now() + 9999); };
    el.addEventListener("pointermove", st.onMove);
    el.addEventListener("pointerleave", st.onLeave);
    el.addEventListener("click", st.onClick);
    const types = el.querySelector(".hero-types");
    types.addEventListener("pointerover", st.onType);
    types.addEventListener("pointerleave", () => { st.active = null; });
    types.addEventListener("focusin", st.onType);
    types.addEventListener("focusout", () => { st.active = null; });
    st.onResize = () => layout();
    addEventListener("resize", st.onResize);
    st.io = new IntersectionObserver(([en]) => { st.visible = en.isIntersecting; loop(); });
    st.io.observe(el);
    layout(); loop();
  }
  function unmountHero() {
    if (!hero) return;
    hero.running = false; cancelAnimationFrame(hero.raf); hero.io.disconnect();
    removeEventListener("resize", hero.onResize);
    hero = null;
  }
  function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

  /* ==========================================================================
     星图封面
     ========================================================================== */
  let seq = 0;
  function cover(x, ratio, { hash, rng }) {
    const r = rng(hash(x.slug + "sky"));
    const W = 400, H = Math.round(400 * ratio), id = "sc" + (seq++).toString(36);
    const col = COLORS[x.type] || "#FFFFFF";
    let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="${id}b" cx="${(0.3 + r() * 0.4) * 100}%" cy="${(0.3 + r() * 0.4) * 100}%" r="80%"><stop offset="0" stop-color="#1A1F4A"/><stop offset="1" stop-color="#070A1A"/></radialGradient>
        <radialGradient id="${id}g"><stop offset="0" stop-color="${col}" stop-opacity=".9"/><stop offset=".25" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#${id}b)"/>`;
    // 赤经赤纬网格
    const gcx = W * (0.2 + r() * 0.6), gcy = H * (1 + r() * 0.6);
    for (let k = 1; k <= 5; k++) s += `<circle cx="${gcx.toFixed(0)}" cy="${gcy.toFixed(0)}" r="${(k * H * 0.32).toFixed(0)}" fill="none" stroke="#AFB6E8" stroke-opacity=".08"/>`;
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.28; s += `<line x1="${gcx.toFixed(0)}" y1="${gcy.toFixed(0)}" x2="${(gcx + Math.cos(a) * H * 2).toFixed(0)}" y2="${(gcy + Math.sin(a) * H * 2).toFixed(0)}" stroke="#AFB6E8" stroke-opacity=".06"/>`; }
    // 背景小星
    for (let i = 0; i < 70; i++) s += `<circle cx="${(r() * W).toFixed(1)}" cy="${(r() * H).toFixed(1)}" r="${(0.3 + r() * 0.9).toFixed(2)}" fill="#fff" fill-opacity="${(0.2 + r() * 0.6).toFixed(2)}"/>`;
    // 一个小星座
    const n = 4 + Math.floor(r() * 3), pts = [];
    const cx = W * (0.3 + r() * 0.4), cy = H * (0.3 + r() * 0.4);
    for (let i = 0; i < n; i++) pts.push([cx + (r() - 0.5) * W * 0.6, cy + (r() - 0.5) * H * 0.6]);
    pts.sort((a, b) => a[0] - b[0]);
    s += `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="${col}" stroke-opacity=".55" stroke-width="1.2"/>`;
    pts.forEach((p, i) => {
      const big = i === Math.floor(n / 2);
      s += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${big ? 26 : 12}" fill="url(#${id}g)"/><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${big ? 2.6 : 1.7}" fill="#fff"/>`;
      if (big) s += `<path d="M${p[0] - 18} ${p[1]}H${p[0] + 18}M${p[0]} ${p[1] - 18}V${p[1] + 18}" stroke="${col}" stroke-opacity=".7"/>`;
    });
    return s + `</svg>`;
  }

  /* ==========================================================================
     对外接口
     ========================================================================== */
  window.EFFECT = {
    types: {
      project: { name: "项目", title: "项目座", route: "projects", desc: "做过的东西。最亮的那几颗，至今还在发光。" },
      article: { name: "文章", title: "文章座", route: "articles", desc: "想清楚之后写下来的长文。" },
      video: { name: "视频", title: "视频座", route: "videos", desc: "演示、记录，和路上拍下的片段。" },
      blog: { name: "博客", title: "博客座", route: "blog", desc: "短一点的近况、周记和随手记。" },
    },
    labels: { featured: "最亮的一颗", all: "全部星辰", related: "同一片星空里", missing: "这片天区还没有星" },
    hint: "移动鼠标转动星空，靠近星星会连线。点亮星进入，点空白处诞生新星。",
    footer: "星光还在路上。",
    transitionScope: ".hero, .feature, .grid, .stream, .related, .pager",
    init() { sky.init(); },
    mountHero, unmountHero, cover,
    setEnabled(on) { enabled = on; sky.loop(); if (hero) { hero.loop(); } },
    blackhole(on) { sky.holeTarget = on ? 1 : 0; if (!sky.running) sky.frame(performance.now()); },
    transition() {
      document.documentElement.classList.add("warping");
      sky.warpTarget = 1;
      return new Promise((res) => setTimeout(res, 560));
    },
    onRoute(kind) {
      sky.warpTarget = 0;
      sky.dimTarget = kind === "detail" || kind === "about" ? 1 : kind === "home" ? 0 : 0.4;
      requestAnimationFrame(() => document.documentElement.classList.remove("warping"));
      if (!sky.running) sky.frame(performance.now());
    },
  };
})();
