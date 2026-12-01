/* ==========================================================================
   特效引擎 fxkit（麦田 / 线路图 / 星图 / 数字 共用，按风格换"性格"）
   开场动画 · 主题光标 · 尾迹 · 点击特效 · 磁吸 · 全息倾斜 · 入场动画 ·
   合成音效与环境音 · 右键菜单 · 屏保 · 秘籍 · 各风格独有特效
   不需要改动这个文件。
   ========================================================================== */
(function () {
  "use strict";
  const ID = window.STYLE_ID;
  if (!ID || ID === "terminal" || ID === "hub") return;

  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } },
  };
  const sess = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* 忽略 */ } } };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const NAME = (window.SITE && window.SITE.name) || "";
  const ITEMS = window.CONTENT || [];
  const switched = root.classList.contains("sw-arriving");
  root.dataset.kit = ID;

  // 特效开关：星图 / 数字自带 data-fx；麦田 / 线路图由 fxkit 自己管
  const ownFx = !root.dataset.fx;
  if (ownFx) root.dataset.kitfx = store.get("kit-fx-" + ID, "on");
  const fxOn = () => !reduce && (ownFx ? root.dataset.kitfx === "on" : root.dataset.fx === "on");
  const cssVar = (n) => getComputedStyle(root).getPropertyValue(n).trim();

  /* ==========================================================================
     合成音乐引擎（WebAudio，默认关闭）
     乐器：拨弦（Karplus-Strong）、FM 钟 / 钢片琴 / 电钢琴、马林巴、
     笛子、玻璃琴、水滴、长音铺底；全部经过一个合成的混响空间
     生成式配乐：给出调式、和弦进行和几件乐器，按拍子自动演奏
     ========================================================================== */
  const PENTA = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784, 880];
  const MODES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], penta: [0, 2, 4, 7, 9], mpenta: [0, 3, 5, 7, 10],
  };
  const hz = (root, mode, deg, oct = 0) => { const n = mode.length, o = Math.floor(deg / n) + oct, d = ((deg % n) + n) % n; return root * Math.pow(2, (mode[d] + 12 * o) / 12); };
  const ksCache = new Map();
  const A = {
    on: store.get("kit-sfx", "off") === "on",
    amb: store.get("kit-amb", "off") === "on",
    ctx: null, out: null, send: null, ambStop: null, last: 0,
    ensure() {
      if (!this.ctx) {
        try {
          const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
          const master = c.createGain(); master.gain.value = 0.75;
          const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 9000; lp.Q.value = 0.5;
          const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
          master.connect(lp).connect(comp).connect(c.destination);
          this.out = c.createGain(); this.out.connect(master);
          // 合成混响：两声道指数衰减的噪声脉冲
          const len = Math.floor(c.sampleRate * 3.4), ir = c.createBuffer(2, len, c.sampleRate);
          for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) { const k = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 2.6) * (i < 400 ? i / 400 : 1); } }
          const rev = c.createConvolver(); rev.buffer = ir;
          const rg = c.createGain(); rg.gain.value = 0.55;
          const pre = c.createBiquadFilter(); pre.type = "lowpass"; pre.frequency.value = 5200;
          this.send = c.createGain(); this.send.connect(pre).connect(rev).connect(rg).connect(master);
        } catch (e) { this.on = false; return false; }
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    },
    ok() { return this.on && this.ensure(); },
    // 输出：干声 + 混响发送 + 声像
    route(node, o) {
      const c = this.ctx; let n = node;
      if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); n.connect(p); n = p; }
      n.connect(o.out || this.out);
      const s = c.createGain(); s.gain.value = o.rev == null ? 0.3 : o.rev; n.connect(s).connect(this.send);
    },
    env(g, t, o) {
      const v = o.vol ?? 0.05, a = o.attack ?? 0.008, d = o.dur ?? 0.5, rel = o.release ?? Math.min(0.6, d * 0.6), sus = o.sustain ?? 0.7;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v * sus), t + a + Math.max(0.01, (d - a) * 0.5));
      g.gain.setValueAtTime(Math.max(0.0001, v * sus), t + d); g.gain.exponentialRampToValueAtTime(0.0001, t + d + rel);
      return t + d + rel;
    },
    // 基本音符：振荡器 →（滤波）→ 包络
    note(f, o = {}) {
      if (!this.ok()) return; const c = this.ctx, t = c.currentTime + (o.t || 0);
      const g = c.createGain(), end = this.env(g, t, o);
      let head = g;
      if (o.cutoff) { const fl = c.createBiquadFilter(); fl.type = "lowpass"; fl.Q.value = o.q || 0.7; fl.frequency.setValueAtTime(o.cutoff, t); if (o.cutoff2) fl.frequency.exponentialRampToValueAtTime(o.cutoff2, t + (o.dur || 0.5)); fl.connect(g); head = fl; }
      const uni = o.uni || 1;
      for (let k = 0; k < uni; k++) {
        const os = c.createOscillator(); os.type = o.type || "sine";
        os.frequency.setValueAtTime(f, t); if (o.glide) os.frequency.exponentialRampToValueAtTime(o.glide, t + (o.glideT || o.dur || 0.5));
        os.detune.value = (o.detune || 0) + (uni > 1 ? (k / (uni - 1) - 0.5) * (o.spread || 14) : 0);
        if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vibRate || 5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib, t + Math.min(0.6, (o.dur || 0.5) * 0.6)); l.connect(lg).connect(os.detune); l.start(t); l.stop(end + 0.05); }
        const vg = c.createGain(); vg.gain.value = 1 / Math.sqrt(uni); os.connect(vg).connect(head);
        os.start(t); os.stop(end + 0.05);
      }
      this.route(g, o);
    },
    // 拨弦：Karplus-Strong（吉他 / 古琴 / 古筝 / 竖琴）
    pluck(f, o = {}) {
      if (!this.ok()) return; const c = this.ctx, t = c.currentTime + (o.t || 0), dur = o.dur || 2.2, damp = o.damp ?? 0.996, bright = o.bright ?? 0.5;
      const key = `${f.toFixed(2)}|${dur}|${damp}|${bright}`;
      let buf = ksCache.get(key);
      if (!buf) {
        const sr = c.sampleRate, N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * dur);
        buf = c.createBuffer(1, len, sr); const d = buf.getChannelData(0), ring = new Float32Array(N);
        let prev = 0; for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; prev = prev + bright * (r - prev); ring[i] = prev; }
        let idx = 0;
        for (let i = 0; i < len; i++) { const a = ring[idx], b = ring[(idx + 1) % N]; const v = damp * (a * 0.5 + b * 0.5); d[i] = a; ring[idx] = v; idx = (idx + 1) % N; }
        ksCache.set(key, buf); if (ksCache.size > 160) ksCache.delete(ksCache.keys().next().value);
      }
      const s = c.createBufferSource(); s.buffer = buf;
      const fl = c.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = o.cutoff || 4200;
      const g = c.createGain(); g.gain.setValueAtTime(o.vol ?? 0.12, t); g.gain.setValueAtTime(o.vol ?? 0.12, t + dur - 0.08); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      s.connect(fl).connect(g); this.route(g, o); s.start(t);
    },
    // FM 钟：ratio 决定音色（1 电钢琴，2 玻璃，3.5 钟，4 钢片琴，2.4 磬）
    bell(f, o = {}) {
      if (!this.ok()) return; const c = this.ctx, t = c.currentTime + (o.t || 0), dur = o.dur || 1.8, v = o.vol ?? 0.04;
      const car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
      car.frequency.value = f; mod.frequency.value = f * (o.ratio || 3.5);
      const idx = (o.index ?? 2) * f; mg.gain.setValueAtTime(idx, t); mg.gain.exponentialRampToValueAtTime(Math.max(0.01, idx * 0.02), t + dur * (o.bright || 0.5));
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.attack || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      mod.connect(mg).connect(car.frequency); car.connect(g); this.route(g, o);
      car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
    },
    marimba(f, o = {}) { this.note(f, { type: "sine", dur: 0.05, attack: 0.002, release: o.len || 0.5, sustain: 0.5, vol: o.vol ?? 0.07, rev: o.rev ?? 0.2, t: o.t, pan: o.pan }); this.note(f * 4, { type: "sine", dur: 0.02, attack: 0.001, release: 0.08, vol: (o.vol ?? 0.07) * 0.25, rev: 0.1, t: o.t, pan: o.pan }); },
    flute(f, o = {}) {
      const d = o.dur || 0.8;
      this.note(f, { type: "sine", dur: d, attack: 0.07, release: 0.25, sustain: 0.85, vol: o.vol ?? 0.045, vib: o.vib ?? 14, vibRate: 5.2, rev: o.rev ?? 0.45, t: o.t, pan: o.pan, glide: o.glide });
      this.note(f * 2, { type: "sine", dur: d, attack: 0.09, release: 0.2, sustain: 0.8, vol: (o.vol ?? 0.045) * 0.12, rev: 0.4, t: o.t, pan: o.pan });
      this.noise(Math.min(0.35, d), (o.vol ?? 0.045) * 0.08, f * 2, 2.5, "bandpass", 0, o.t || 0);
    },
    glass(f, o = {}) { this.note(f, { type: "sine", dur: o.dur || 1.6, attack: o.attack ?? 0.12, release: 1.2, sustain: 0.6, vol: o.vol ?? 0.04, vib: 4, vibRate: 3.5, rev: o.rev ?? 0.6, t: o.t, pan: o.pan }); this.note(f * 2.01, { type: "sine", dur: (o.dur || 1.6) * 0.6, attack: 0.15, release: 0.8, vol: (o.vol ?? 0.04) * 0.18, rev: 0.6, t: o.t, pan: o.pan }); },
    drop(f, o = {}) { this.note(f * 1.9, { type: "sine", dur: 0.03, attack: 0.002, release: 0.22, sustain: 0.6, vol: o.vol ?? 0.035, glide: f, glideT: 0.08, rev: o.rev ?? 0.6, t: o.t, pan: o.pan }); },
    padChord(fs, o = {}) { fs.forEach((f, i) => this.note(f, { type: o.type || "triangle", uni: o.uni || 2, spread: o.spread || 12, dur: o.dur || 4, attack: o.attack ?? (o.dur || 4) * 0.35, release: o.release ?? (o.dur || 4) * 0.5, sustain: 0.9, vol: (o.vol ?? 0.012) / Math.sqrt(fs.length) * 1.6, cutoff: o.cutoff || 1200, rev: o.rev ?? 0.6, pan: (i / Math.max(1, fs.length - 1) - 0.5) * 0.6, t: o.t })); },
    // 兼容旧接口
    tone(f, d = 0.08, type = "sine", v = 0.04, f2 = 0, delay = 0, attack = 0.004) {
      const harsh = type === "square" || type === "sawtooth";
      this.note(f, { type, dur: d * 0.4, release: d * 0.8, attack, vol: v * (harsh ? 0.6 : 1), glide: f2 || 0, glideT: d, t: delay, cutoff: harsh ? Math.min(3200, f * 3) : 0, rev: 0.25 });
    },
    noise(d = 0.2, v = 0.04, freq = 1000, q = 1, type = "bandpass", f2 = 0, delay = 0) {
      if (!this.ok()) return;
      const c = this.ctx, t = c.currentTime + delay, len = Math.ceil(c.sampleRate * d);
      const buf = c.createBuffer(1, len, c.sampleRate), data = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; data[i] = last; }
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + d);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.6, t + Math.min(0.03, d * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      src.connect(f).connect(g); this.route(g, { rev: 0.35 }); src.start(t);
    },
    /* 生成式配乐
       cfg: { bpm, root, mode, prog: [[度数...]...], beats(每个和弦几拍),
              pad(fs,o), bass(f,o), arp: { play(f,o), pattern, oct, prob }, mel: { play(f,o), prob, oct, range },
              each(step, info) } */
    music(cfg) {
      if (!this.ensure()) return () => {};
      const mode = cfg.mode || MODES.major, step = 60 / cfg.bpm / 2, spc = (cfg.beats || 4) * 2;
      let i = 0, mel = cfg.mel?.start ?? 7, alive = true;
      const tick = () => {
        if (!alive) return;
        const live = typeof cfg.live === "function" ? cfg.live() : cfg;
        const prog = live.prog || cfg.prog, ch = prog[Math.floor(i / spc) % prog.length], s = i % spc;
        const tones = (oct) => ch.map((d) => hz(live.root || cfg.root, live.mode || mode, d, oct));
        const info = { i, s, ch, tones, hz: (d, o) => hz(live.root || cfg.root, live.mode || mode, d, o), chordDur: spc * step, step, live };
        if (this.on) {
          if (s === 0 && live.pad) live.pad(tones(0), info);
          if (live.bass && (live.bassEvery ? s % live.bassEvery === 0 : s === 0)) live.bass(hz(live.root || cfg.root, live.mode || mode, ch[0], -1), info);
          if (live.arp) { const p = live.arp.pattern[s % live.arp.pattern.length]; if (p != null && Math.random() < (live.arp.prob ?? 1)) { const T = tones(live.arp.oct ?? 1); live.arp.play(T[p % T.length] * (p >= T.length ? 2 : 1), info); } }
          if (live.mel && s % (live.mel.every || 2) === 0 && Math.random() < live.mel.prob) {
            mel += Math.round((Math.random() - 0.5) * 4); const lo = live.mel.lo ?? 5, hi = live.mel.hi ?? 12; mel = Math.max(lo, Math.min(hi, mel));
            live.mel.play(hz(live.root || cfg.root, live.mode || mode, mel, live.mel.oct || 0), info);
          }
          live.each?.(info);
        }
        i++; timer = setTimeout(tick, step * 1000);
      };
      let timer = setTimeout(tick, 400);
      return () => { alive = false; clearTimeout(timer); };
    },
    play(name, arg) { if (!this.on) return; const fn = TH.sound[name]; if (fn) fn(this, arg); },
    hover() { const n = performance.now(); if (n - this.last < 90) return; this.last = n; this.play("hover"); },
    startAmb() {
      if (this.ambStop || !this.on || !this.amb || !this.ensure()) return;
      this.ambStop = TH.ambient(this);
    },
    stopAmb() { if (this.ambStop) { this.ambStop(); this.ambStop = null; } },
  };
  A.hz = hz; A.MODES = MODES;
  function every(ms0, ms1, fn) { let t = 0, alive = true; const loop = () => { t = setTimeout(() => { if (!alive) return; fn(); loop(); }, rand(ms0, ms1)); }; loop(); return () => { alive = false; clearTimeout(t); }; }

  /* ==========================================================================
     各风格的"性格"
     ========================================================================== */
  const THEMES = {
    /* ---------------- 麦田 ---------------- */
    field: {
      label: "麦田",
      ui: { bg: "var(--paper)", fg: "var(--ink)", accent: "var(--rape)", line: "var(--line)", radius: "12px" },
      tilt: ".feature, .card a, .tian",
      magnet: ".btn, .chip, .bar-nav a, .search-trigger, .theme-toggle, .view-toggle button",
      reveal: ".section-head, .feature, .row, .card, .page-head, .d-cover, .facts, .pager, .related, .about > *, .d-head",
      hoverSel: "a, button, .plot",
      sound: {
        // 田园：木吉他拨弦 + 竹笛，D 大调五声
        hover: (a) => a.pluck(a.hz(293.7, a.MODES.penta, 5 + Math.floor(Math.random() * 5)), { vol: 0.05, dur: 1.2, damp: 0.994, bright: 0.35, rev: 0.3, pan: rand(-0.4, 0.4) }),
        click: (a, x = 0.5) => { const d = Math.floor(x * 5) + 5; a.pluck(a.hz(293.7, a.MODES.penta, d), { vol: 0.12, dur: 2, bright: 0.45 }); a.pluck(a.hz(293.7, a.MODES.penta, d + 2), { vol: 0.08, dur: 2, bright: 0.45, t: 0.06 }); },
        route: (a) => [0, 2, 4, 7].forEach((d, i) => a.pluck(a.hz(293.7, a.MODES.penta, d + 3), { vol: 0.08, dur: 1.8, bright: 0.4, t: i * 0.08 })),
        open: (a) => { [0, 4, 7, 9, 11].forEach((d, i) => a.pluck(a.hz(146.8, a.MODES.major, d), { vol: 0.08, dur: 2.6, bright: 0.4, t: i * 0.035 })); a.flute(a.hz(293.7, a.MODES.penta, 7), { dur: 1.2, t: 0.3, vol: 0.035 }); },
        bird: (a) => { const b = rand(2600, 3400); for (let i = 0; i < 3; i++) a.note(b, { dur: 0.04, attack: 0.005, release: 0.06, vol: 0.012, glide: b * 1.2, glideT: 0.06, t: i * 0.12, rev: 0.4, pan: 0.5 }); },
      },
      ambient(a) {
        return a.music({
          bpm: 76, root: 146.8, mode: a.MODES.major, beats: 4,
          prog: [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8]],
          pad: (fs, i) => a.padChord(fs.map((f) => f * 2), { dur: i.chordDur, vol: 0.01, cutoff: 900, type: "triangle" }),
          bass: (f) => a.pluck(f, { vol: 0.09, dur: 3, damp: 0.997, bright: 0.25, cutoff: 1200 }),
          arp: { play: (f) => a.pluck(f, { vol: 0.045, dur: 1.8, bright: 0.4, pan: rand(-0.3, 0.3) }), pattern: [0, null, 1, 2, null, 1, 2, null], oct: 1, prob: 0.85 },
          mel: { play: (f) => a.flute(f, { dur: 0.9, vol: 0.026 }), prob: 0.22, every: 4, lo: 7, hi: 13, oct: 0 },
          each: (i) => { if (Math.random() < 0.02) a.play("bird"); },
        });
      },
    },
    /* ---------------- 线路图 ---------------- */
    metro: {
      label: "线路图",
      ui: { bg: "var(--panel)", fg: "var(--ink)", accent: "var(--sign)", line: "var(--rule)", radius: "10px" },
      tilt: ".transfer a, .facts, .player",
      magnet: ".btn, .toggle, .chip, .sign-nav a, .search-trigger, .theme-toggle, .map-nav button",
      reveal: ".board-row, .strip li, .transfer li, .line-head, .facts, .about > *, .d-head, .links",
      hoverSel: "a, button, .st",
      sound: {
        // 城市：电钢琴与站台钟声，F 大调爵士和弦
        hover: (a) => a.marimba(a.hz(349.2, a.MODES.major, 7 + Math.floor(Math.random() * 5)), { vol: 0.025, len: 0.25 }),
        click: (a) => { a.bell(784, { ratio: 3.5, index: 0.8, dur: 1.2, vol: 0.035 }); a.bell(659.3, { ratio: 3.5, index: 0.8, dur: 1.6, vol: 0.035, t: 0.16 }); },
        route: (a) => [784, 659.3, 523.3, 784].forEach((f, i) => a.bell(f, { ratio: 3.5, index: 0.7, dur: 1.8, vol: 0.032, t: i * 0.26 })),
        flap: (a) => a.marimba(rand(1800, 2400), { vol: 0.01, len: 0.04 }),
        open: (a) => [523.3, 659.3, 784, 1046.5].forEach((f, i) => a.bell(f, { ratio: 1, index: 1.6, dur: 1.6, vol: 0.03, t: i * 0.1 })),
      },
      ambient(a) {
        const ep = (f, o = {}) => a.bell(f, { ratio: 1, index: 1.4, bright: 0.25, dur: o.dur || 1.6, vol: o.vol ?? 0.028, t: o.t, pan: o.pan, rev: 0.35 });
        return a.music({
          bpm: 92, root: 174.6, mode: a.MODES.major, beats: 4,
          prog: [[0, 2, 4, 6], [5, 7, 9, 11], [1, 3, 5, 7], [4, 6, 8, 10]],
          pad: (fs, i) => { fs.forEach((f, k) => ep(f * 2, { dur: 2.4, vol: 0.018, t: k * 0.02 })); ep(fs[1] * 2, { dur: 1.2, vol: 0.014, t: i.step * 3 }); },
          bass: (f) => a.note(f, { type: "triangle", dur: 0.6, vol: 0.05, cutoff: 500, rev: 0.1 }), bassEvery: 4,
          mel: { play: (f) => ep(f * 2, { dur: 1, vol: 0.022 }), prob: 0.3, every: 2, lo: 7, hi: 12 },
          each: (i) => { if (i.s % 2 === 0) a.marimba(i.s % 4 ? 1600 : 1200, { vol: 0.006, len: 0.05, rev: 0.1 }); },
        });
      },
    },
    /* ---------------- 星图 ---------------- */
    stars: {
      label: "星图",
      ui: { bg: "rgba(14, 19, 46, .96)", fg: "var(--light)", accent: "var(--project)", line: "var(--edge-2)", radius: "14px" },
      tilt: ".feature, .card a",
      magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .ht, .view-toggle button",
      reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head",
      hoverSel: "a, button",
      sound: {
        // 星空：钢片琴与长长的铺底，A 利底亚
        hover: (a) => a.bell(a.hz(440, a.MODES.lydian, 7 + Math.floor(Math.random() * 7)), { ratio: 4, index: 0.6, dur: 1.2, vol: 0.016, pan: rand(-0.5, 0.5), rev: 0.6 }),
        click: (a, x = 0.5) => { const d = 7 + Math.floor(x * 7); [0, 2, 4].forEach((k, i) => a.bell(a.hz(440, a.MODES.lydian, d + k), { ratio: 4, index: 0.8, dur: 2.2, vol: 0.03 / (i + 1), t: i * 0.05, rev: 0.6 })); },
        twinkle: (a) => { const d = 10 + Math.floor(Math.random() * 6); a.bell(a.hz(440, a.MODES.lydian, d), { ratio: 4, index: 0.5, dur: 1.6, vol: 0.014, rev: 0.7, pan: rand(-0.7, 0.7) }); a.bell(a.hz(440, a.MODES.lydian, d + 2), { ratio: 4, index: 0.4, dur: 1.2, vol: 0.008, t: 0.12, rev: 0.7 }); },
        whoosh: (a) => { for (let k = 0; k < 6; k++) a.bell(a.hz(440, a.MODES.lydian, 12 - k), { ratio: 4, index: 0.5, dur: 1, vol: 0.012, t: k * 0.04, rev: 0.7 }); },
        route: (a) => [0, 2, 4, 6].forEach((d, i) => a.bell(a.hz(440, a.MODES.lydian, d + 7), { ratio: 4, index: 0.6, dur: 1.4, vol: 0.02, t: i * 0.06, rev: 0.6 })),
        open: (a) => { a.padChord([220, 277.2, 329.6, 415.3], { dur: 2.5, vol: 0.02, cutoff: 1600 }); [0, 2, 4, 6, 7].forEach((d, i) => a.bell(a.hz(440, a.MODES.lydian, d + 7), { ratio: 4, index: 0.6, dur: 2, vol: 0.02, t: 0.2 + i * 0.12, rev: 0.7 })); },
      },
      ambient(a) {
        return a.music({
          bpm: 54, root: 220, mode: a.MODES.lydian, beats: 8,
          prog: [[0, 2, 4, 6], [1, 3, 5, 7], [0, 2, 4, 8], [4, 6, 8, 10]],
          pad: (fs, i) => a.padChord(fs, { dur: i.chordDur, vol: 0.022, cutoff: 1300, type: "sine", uni: 3, spread: 10 }),
          arp: { play: (f) => a.bell(f, { ratio: 4, index: 0.5, dur: 2.4, vol: 0.016, rev: 0.75, pan: rand(-0.7, 0.7) }), pattern: [0, null, null, 2, null, 3, null, null, 1, null, null, null, 3, null, 2, null], oct: 2, prob: 0.6 },
        });
      },
    },
    /* ---------------- 数字 ---------------- */
    digital: {
      label: "数字",
      ui: { bg: "var(--panel-solid)", fg: "var(--ink)", accent: "var(--video)", line: "var(--line-2)", radius: "0" },
      tilt: ".feature, .card a",
      magnet: ".btn, .chip, .bar-nav a, .search-trigger, .fx-toggle, .view-toggle button, .ht",
      reveal: ".section-head, .feature, .card, .row, .page-head, .d-cover, .d-main, .about > *, .d-head",
      hoverSel: "a, button",
      sound: {
        // 数字：合成器琶音，A 小调，干净的方波与锯齿波（都过了低通）
        hover: (a) => a.note(a.hz(440, a.MODES.minor, 7 + Math.floor(Math.random() * 7)), { type: "square", dur: 0.03, release: 0.06, vol: 0.012, cutoff: 2600, rev: 0.15 }),
        click: (a) => { a.note(880, { type: "square", dur: 0.04, release: 0.08, vol: 0.02, cutoff: 3000 }); a.note(1318.5, { type: "square", dur: 0.05, release: 0.1, vol: 0.016, cutoff: 3000, t: 0.06 }); },
        decode: (a) => [0, 2, 4, 7, 9, 11].forEach((d, i) => a.note(a.hz(440, a.MODES.minor, d), { type: "square", dur: 0.03, release: 0.05, vol: 0.012, cutoff: 2800, t: i * 0.045 })),
        sweep: (a) => a.note(110, { type: "sawtooth", uni: 3, spread: 18, dur: 0.4, release: 0.3, vol: 0.03, cutoff: 300, cutoff2: 4000, q: 6, rev: 0.3 }),
        route: (a) => [0, 2, 4, 7].forEach((d, i) => a.note(a.hz(220, a.MODES.minor, d + 7), { type: "square", dur: 0.05, release: 0.12, vol: 0.016, cutoff: 2400, t: i * 0.06 })),
        open: (a) => { for (let i = 0; i < 10; i++) a.note(a.hz(220, a.MODES.minor, [0, 2, 4][i % 3] + 7 * Math.floor(i / 3)), { type: "square", dur: 0.04, release: 0.1, vol: 0.016, cutoff: 3000, t: i * 0.05 }); },
      },
      ambient(a) {
        return a.music({
          bpm: 112, root: 110, mode: a.MODES.minor, beats: 4,
          prog: [[0, 2, 4], [5, 7, 9], [2, 4, 6], [6, 8, 10]],
          pad: (fs, i) => a.padChord(fs.map((f) => f * 2), { dur: i.chordDur, vol: 0.01, cutoff: 700, type: "sawtooth", uni: 3, spread: 16 }),
          bass: (f) => a.note(f, { type: "sawtooth", dur: 0.18, release: 0.12, vol: 0.035, cutoff: 380, q: 4, rev: 0.05 }), bassEvery: 2,
          arp: { play: (f) => a.note(f, { type: "square", dur: 0.06, release: 0.12, vol: 0.012, cutoff: 2000, rev: 0.25, pan: rand(-0.4, 0.4) }), pattern: [0, 1, 2, 3, 2, 1, 2, 3], oct: 2, prob: 0.9 },
        });
      },
    },
  };
  // 新世界可以在加载 fxkit 之前用 window.FXKIT_EXT[id] 注册自己的性格
  const TH = THEMES[ID] || (window.FXKIT_EXT && window.FXKIT_EXT[ID]);
  if (!TH) return;

  /* ==========================================================================
     样式
     ========================================================================== */
  const CSS = `
  html{--kbg:${TH.ui.bg};--kfg:${TH.ui.fg};--kac:${TH.ui.accent};--kln:${TH.ui.line};--krd:${TH.ui.radius}}
  .kit-canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147482000}
  /* 光标 */
  html.kit-cur, html.kit-cur *{cursor:none!important}
  html.kit-cur input, html.kit-cur textarea{cursor:text!important}
  .kit-cursor{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;will-change:transform;display:none}
  html.kit-cur .kit-cursor{display:block}
  .kit-cursor i{position:absolute;left:0;top:0;transition:width .22s cubic-bezier(.2,.7,.2,1),height .22s cubic-bezier(.2,.7,.2,1),margin .22s cubic-bezier(.2,.7,.2,1),background-color .2s,border-color .2s,transform .3s}
  html[data-kit=field] .kit-cursor .a{width:24px;height:24px;margin:-12px;border:1.5px solid var(--ink);border-radius:50%}
  html[data-kit=field] .kit-cursor .b{width:6px;height:6px;margin:-3px;border-radius:50%;background:var(--rape)}
  html[data-kit=field] .kit-cursor.lock .a{width:46px;height:46px;margin:-23px;background:color-mix(in srgb,var(--rape) 18%,transparent);border-color:var(--rape)}
  html[data-kit=metro] .kit-cursor .a{width:18px;height:18px;margin:-9px;border-radius:50%;background:var(--panel);border:4px solid var(--kc,var(--l1))}
  html[data-kit=metro] .kit-cursor .b{display:none}
  html[data-kit=metro] .kit-cursor.lock .a{width:30px;height:30px;margin:-15px;border-width:6px}
  html[data-kit=stars] .kit-cursor .a{width:22px;height:22px;margin:-11px;background:var(--project);clip-path:polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%);filter:drop-shadow(0 0 6px var(--project))}
  html[data-kit=stars] .kit-cursor .b{width:36px;height:36px;margin:-18px;border-radius:50%;background:radial-gradient(circle,rgba(255,210,125,.35),transparent 70%)}
  html[data-kit=stars] .kit-cursor.lock .a{width:34px;height:34px;margin:-17px;transform:rotate(45deg)}
  html[data-kit=stars] .kit-cursor.lock .b{width:64px;height:64px;margin:-32px}
  html[data-kit=digital] .kit-cursor .a{width:30px;height:30px;margin:-15px;border:1.5px solid var(--project);clip-path:polygon(0 0,35% 0,35% 1.5px,1.5px 1.5px,1.5px 35%,0 35%,0 65%,1.5px 65%,1.5px calc(100% - 1.5px),35% calc(100% - 1.5px),35% 100%,0 100%,0 0,100% 0,100% 100%,65% 100%,65% calc(100% - 1.5px),calc(100% - 1.5px) calc(100% - 1.5px),calc(100% - 1.5px) 65%,100% 65%,100% 35%,calc(100% - 1.5px) 35%,calc(100% - 1.5px) 1.5px,65% 1.5px,65% 0)}
  html[data-kit=digital] .kit-cursor .b{width:4px;height:4px;margin:-2px;background:var(--project);box-shadow:0 0 8px var(--project)}
  html[data-kit=digital] .kit-cursor.lock .a{width:48px;height:48px;margin:-24px;border-color:var(--video)}
  html[data-kit=digital] .kit-cursor.lock .b{background:var(--video)}
  .kit-cursor .xy{position:absolute;left:20px;top:16px;font:10px/1 "JetBrains Mono",monospace;color:var(--project);white-space:nowrap;display:none}
  html[data-kit=digital] .kit-cursor .xy{display:block}
  /* 磁吸 / 倾斜 */
  .kit-magnet{transition:translate .3s cubic-bezier(.2,.7,.2,1)}
  [data-kit-tilt]{transition:transform .5s cubic-bezier(.2,.7,.2,1)}
  [data-kit-tilt].kit-tilting{transition:transform .08s linear}
  .kit-glare{position:absolute;inset:0;pointer-events:none;z-index:3;opacity:0;transition:opacity .3s;border-radius:inherit;background:radial-gradient(420px circle at var(--gx,50%) var(--gy,50%),color-mix(in srgb,var(--kac) 22%,transparent),transparent 60%);mix-blend-mode:screen}
  html[data-kit=field] .kit-glare, html[data-kit=metro] .kit-glare{mix-blend-mode:normal;background:radial-gradient(420px circle at var(--gx,50%) var(--gy,50%),rgba(255,255,255,.35),transparent 60%)}
  .kit-tilting .kit-glare{opacity:1}
  /* 入场 */
  html.kit-fx-on .kit-hide{opacity:0}
  html[data-kit=field] .kit-in{animation:kin-field .9s cubic-bezier(.2,.7,.2,1) both}
  @keyframes kin-field{from{opacity:0;transform:translateY(34px);filter:blur(6px)}}
  html[data-kit=metro] .kit-in{animation:kin-metro .7s cubic-bezier(.7,0,.2,1) both}
  @keyframes kin-metro{from{opacity:1;clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
  html[data-kit=stars] .kit-in{animation:kin-stars 1.2s cubic-bezier(.2,.7,.2,1) both}
  @keyframes kin-stars{from{opacity:0;transform:scale(.96);filter:blur(12px) brightness(2)}}
  html[data-kit=digital] .kit-in{animation:kin-digital .55s steps(7) both}
  @keyframes kin-digital{0%{opacity:1;clip-path:inset(0 0 100% 0);filter:drop-shadow(3px 0 var(--video)) drop-shadow(-3px 0 var(--project))}99%{filter:drop-shadow(1px 0 var(--video))}100%{clip-path:inset(0);filter:none}}
  /* 控制坞 */
  .kit-dock{position:fixed;right:20px;bottom:98px;z-index:2147482900;display:flex;flex-direction:column;gap:8px}
  .kit-dock button{position:relative;width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(14,17,22,.82);color:#E8ECF2;display:grid;place-items:center;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 10px 30px -10px rgba(0,0,0,.5);cursor:pointer;transition:transform .2s,border-color .2s}
  .kit-dock button:hover{transform:translateY(-2px);border-color:rgba(255,255,255,.45)}
  .kit-dock button[aria-pressed=true]{border-color:var(--kac);color:#fff}
  .kit-dock button::after{content:attr(data-tip);position:absolute;right:calc(100% + 10px);top:50%;transform:translateY(-50%);white-space:nowrap;padding:5px 9px;border-radius:6px;background:rgba(14,17,22,.92);color:#E8ECF2;font:12px/1 "Noto Sans SC",sans-serif;opacity:0;pointer-events:none;transition:opacity .2s}
  .kit-dock button:hover::after,.kit-dock button:focus-visible::after{opacity:1}
  .kit-dock svg{width:18px;height:18px}
  .kit-eq{display:flex;gap:2px;align-items:flex-end;height:14px}
  .kit-eq i{width:3px;height:4px;background:currentColor;border-radius:1px}
  .kit-dock [aria-pressed=true] .kit-eq i{animation:keq .9s ease-in-out infinite}
  .kit-eq i:nth-child(2){animation-delay:.2s!important}.kit-eq i:nth-child(3){animation-delay:.4s!important}.kit-eq i:nth-child(4){animation-delay:.1s!important}
  @keyframes keq{0%,100%{height:4px}50%{height:14px}}
  .kit-dock [aria-pressed=false]{opacity:.7}
  /* 右键菜单 */
  .kit-menu{position:fixed;z-index:2147483300;min-width:220px;padding:6px;background:var(--kbg);color:var(--kfg);border:1px solid var(--kln);border-radius:var(--krd);box-shadow:0 24px 60px -16px rgba(0,0,0,.5);font:13px/1.4 "Noto Sans SC","PingFang SC",sans-serif;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
  .kit-menu[hidden]{display:none}
  .kit-menu button{display:flex;width:100%;justify-content:space-between;gap:20px;padding:8px 10px;border:0;background:none;color:inherit;font:inherit;text-align:left;border-radius:calc(var(--krd) * .6);cursor:pointer}
  .kit-menu button:hover,.kit-menu button:focus-visible{background:var(--kac);color:#111;outline:none}
  .kit-menu kbd{font:11px/1.4 "JetBrains Mono",monospace;opacity:.55}
  .kit-menu hr{border:0;height:1px;background:var(--kln);margin:4px 2px}
  .kit-menu p{margin:4px 10px 6px;font-size:11px;opacity:.55}
  /* 开场 / 屏保 */
  .kit-stage{position:fixed;inset:0;z-index:2147483100;overflow:hidden}
  .kit-stage canvas{position:absolute;inset:0;width:100%;height:100%}
  .kit-stage .kit-skip{position:absolute;right:24px;bottom:22px;font:12px/1 "Noto Sans SC",sans-serif;opacity:.5}
  .kit-stage.fade{transition:opacity .7s;opacity:0}
  .kit-clock{position:absolute;inset:0;display:grid;place-content:center;text-align:center;pointer-events:none}
  .kit-clock b{display:block;font-variant-numeric:tabular-nums;line-height:1}
  .kit-clock span{display:block;margin-top:18px;letter-spacing:.5em;padding-left:.5em;font:500 14px "Noto Sans SC",sans-serif;opacity:.8}
  .kit-clock small{display:block;margin-top:26px;font:12px "Noto Sans SC",sans-serif;opacity:.45}
  /* 线路图：LED 字幕 / 车门 */
  .kit-ticker{position:fixed;left:0;right:0;top:64px;z-index:45;height:30px;overflow:hidden;background:#0A0E18;border-bottom:1px solid #000;transform:translateY(-110%);transition:transform .35s cubic-bezier(.2,.7,.2,1);pointer-events:none}
  .kit-ticker.on{transform:none}
  .kit-ticker span{position:absolute;top:0;left:100%;white-space:nowrap;font:700 15px/30px "JetBrains Mono","Noto Sans SC",monospace;color:#FFB020;letter-spacing:.12em;text-shadow:0 0 6px rgba(255,176,32,.8);animation:kmarq var(--dur,8s) linear forwards;background-image:radial-gradient(circle,rgba(0,0,0,.55) 35%,transparent 36%);background-size:3px 3px}
  @keyframes kmarq{to{transform:translateX(calc(-100vw - 100%))}}
  .kit-ticker::before{content:"";position:absolute;inset:0;z-index:1;background:radial-gradient(circle,transparent 1px,rgba(10,14,24,.35) 1.2px);background-size:3px 3px}
  .kit-door{position:absolute;top:0;bottom:0;width:50.2%;background:#D9DEE7;transition:transform .9s cubic-bezier(.7,0,.2,1)}
  .kit-door.l{left:0;border-right:3px solid #9AA3B5}.kit-door.r{right:0;border-left:3px solid #9AA3B5}
  .kit-door::after{content:"";position:absolute;top:22%;bottom:22%;width:46%;border-radius:10px;background:linear-gradient(160deg,#3A4A66,#10182B);box-shadow:inset 0 0 0 6px #C3CAD6}
  .kit-door.l::after{right:14%}.kit-door.r::after{left:14%}
  .kit-stage.open .kit-door.l{transform:translateX(-101%)}.kit-stage.open .kit-door.r{transform:translateX(101%)}
  .kit-led{position:absolute;left:50%;top:12%;transform:translateX(-50%);z-index:2;padding:14px 26px;background:#0A0E18;border-radius:8px;box-shadow:0 0 0 4px #6B7486,0 20px 40px -10px rgba(0,0,0,.5);font:800 clamp(22px,3.4vw,40px)/1.2 "JetBrains Mono","Noto Sans SC",monospace;color:#FFB020;text-shadow:0 0 10px rgba(255,176,32,.8);white-space:nowrap;transition:opacity .4s}
  .kit-led small{display:block;font-size:.42em;letter-spacing:.3em;opacity:.7;margin-bottom:6px}
  .kit-stage.open .kit-led{opacity:0}
  /* 秘籍 */
  html.kit-god[data-kit=field] main{filter:sepia(.45) saturate(1.7) hue-rotate(-12deg) brightness(1.04);transition:filter 1s}
  html.kit-god[data-kit=metro] main{animation:kshake .3s steps(3) infinite}
  @keyframes kshake{33%{transform:translate(1px,-1px)}66%{transform:translate(-1px,1px)}}
  html.kit-god[data-kit=digital] main{animation:kglitch .4s steps(2) infinite}
  @keyframes kglitch{0%{filter:hue-rotate(0) contrast(1.2)}50%{filter:hue-rotate(150deg) contrast(1.6) drop-shadow(4px 0 #FF2E55)}100%{filter:invert(.08)}}
  .kit-toast{position:fixed;left:50%;top:84px;z-index:2147483400;transform:translate(-50%,-14px);opacity:0;padding:10px 18px;border-radius:var(--krd);background:var(--kac);color:#111;font:700 14px/1 "Noto Sans SC",sans-serif;pointer-events:none;transition:opacity .25s,transform .25s}
  .kit-toast.on{opacity:1;transform:translate(-50%,0)}
  @media (max-width:760px){.kit-dock{bottom:132px;right:14px}.kit-dock button{width:38px;height:38px}.kit-ticker{top:auto;bottom:64px;transform:translateY(110%)}}
  @media (prefers-reduced-motion:reduce){.kit-in{animation:none!important}}
  `;
  const style = document.createElement("style"); style.textContent = CSS + (TH.css || ""); document.head.appendChild(style);
  const syncFx = () => { root.classList.toggle("kit-fx-on", fxOn()); root.classList.toggle("kit-cur", fxOn() && fine); };
  syncFx();

  let toastT;
  function toast(msg) { let t = $(".kit-toast"); if (!t) { t = document.createElement("div"); t.className = "kit-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); } t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1800); }

  /* ==========================================================================
     粒子画布（尾迹、点击、飘浮物）
     ========================================================================== */
  const cv = document.createElement("canvas"); cv.className = "kit-canvas"; cv.setAttribute("aria-hidden", "true"); document.body.appendChild(cv);
  const g = cv.getContext("2d");
  let W = 0, H = 0, DPR = 1;
  function size() { DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0); }
  size(); addEventListener("resize", size);
  let parts = [], ambient = [], raf = 0, mvx = 0;
  const colors = () => ({
    field: [cssVar("--rape") || "#E3B12C", "#FFFFFF", cssVar("--paddy") || "#3E6B48", "#F4C6D0"],
    metro: [cssVar("--l1"), cssVar("--l2"), cssVar("--l3"), cssVar("--l4")],
    stars: ["#FFD27D", "#FFFFFF", "#8FA8FF", "#FF9A76"],
    digital: [cssVar("--project") || "#4DA3FF", cssVar("--video") || "#FF7A45", cssVar("--blog") || "#3EE0D0"],
  })[ID] || (TH.colors ? TH.colors() : ["#ffffff"]);
  const GLYPH = "0123456789ABCDEF<>/{}#";
  function spawnTrail(x, y) {
    if (TH.trail) { TH.trail(api, x, y); return; }
    const C = colors();
    if (ID === "field") parts.push({ k: "petal", x, y, vx: rand(-0.4, 0.6), vy: rand(-0.6, 0.2), r: rand(2.5, 4.5), rot: rand(0, 6), vr: rand(-0.08, 0.08), c: pick(C), life: 1, decay: 0.012 });
    else if (ID === "metro") parts.push({ k: "dot", x, y, r: 5, c: pick(C), life: 1, decay: 0.035 });
    else if (ID === "stars") parts.push({ k: "spark", x: x + rand(-6, 6), y: y + rand(-6, 6), vx: rand(-0.2, 0.2), vy: rand(0.1, 0.6), r: rand(2, 4.5), c: pick(C), life: 1, decay: 0.02, ph: rand(0, 6) });
    else parts.push({ k: "glyph", x: x + rand(-4, 4), y: y + rand(-4, 4), vx: rand(-0.3, 0.3), vy: rand(0.4, 1.2), ch: pick(GLYPH), c: Math.random() < 0.2 ? C[1] : C[0], life: 1, decay: 0.025 });
  }
  function burst(x, y) {
    if (TH.burst) { TH.burst(api, x, y); kick(); return; }
    const C = colors();
    if (ID === "field") {
      parts.push({ k: "bloom", x, y, c: pick([C[0], C[3], "#FFFFFF"]), life: 1, decay: 0.012, t: 0, n: 5 + Math.floor(rand(0, 3)), rot: rand(0, 6) });
      for (let i = 0; i < 12; i++) { const a = rand(0, 6.28), s = rand(1, 3.4); parts.push({ k: "petal", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, r: rand(2.5, 4.5), rot: rand(0, 6), vr: rand(-0.15, 0.15), c: pick(C), life: 1, decay: 0.014, grav: 0.04 }); }
    } else if (ID === "metro") {
      const c = pick(C);
      for (let i = 0; i < 3; i++) parts.push({ k: "ring", x, y, r: 4, vr: 2.2 + i * 0.4, w: 5 - i, c, life: 1, decay: 0.022, delay: i * 6 });
    } else if (ID === "stars") {
      parts.push({ k: "flash", x, y, r: 6, life: 1, decay: 0.04 });
      for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.28 + rand(-0.1, 0.1), s = rand(2, 7); parts.push({ k: "streak", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c: pick(C), life: 1, decay: rand(0.015, 0.03) }); }
    } else {
      parts.push({ k: "square", x, y, r: 6, c: C[1], life: 1, decay: 0.03 });
      for (let i = 0; i < 18; i++) { const a = rand(0, 6.28), s = rand(1.5, 5); parts.push({ k: "glyph", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ch: pick(GLYPH), c: pick(C), life: 1, decay: 0.022, drag: 0.94 }); }
    }
    kick();
  }
  function drawPart(p) {
    const a = Math.max(0, p.life);
    switch (p.k) {
      case "petal": g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = a; g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, p.r, p.r * 0.45, 0, 0, 7); g.fill(); g.restore(); break;
      case "dot": g.globalAlpha = a * 0.9; g.fillStyle = "#fff"; g.strokeStyle = p.c; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, p.r * a + 1, 0, 7); g.fill(); g.stroke(); break;
      case "spark": { g.globalAlpha = a * (0.6 + 0.4 * Math.sin(p.ph + p.life * 20)); g.fillStyle = p.c; const r = p.r * a; g.beginPath(); g.moveTo(p.x, p.y - r * 2); g.lineTo(p.x + r * 0.4, p.y - r * 0.4); g.lineTo(p.x + r * 2, p.y); g.lineTo(p.x + r * 0.4, p.y + r * 0.4); g.lineTo(p.x, p.y + r * 2); g.lineTo(p.x - r * 0.4, p.y + r * 0.4); g.lineTo(p.x - r * 2, p.y); g.lineTo(p.x - r * 0.4, p.y - r * 0.4); g.closePath(); g.fill(); break; }
      case "glyph": g.globalAlpha = a * 0.85; g.fillStyle = p.c; g.font = '700 12px "JetBrains Mono", monospace'; g.fillText(p.ch, p.x, p.y); break;
      case "ring": if (p.delay > 0) return; g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = p.w; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.stroke(); break;
      case "flash": { const r = 120 * (1 - p.life) + 8; const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, `rgba(255,248,230,${a})`); gr.addColorStop(0.3, `rgba(255,210,125,${a * 0.5})`); gr.addColorStop(1, "rgba(255,210,125,0)"); g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill(); break; }
      case "streak": g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = 1.6; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 4, p.y - p.vy * 4); g.stroke(); break;
      case "square": { const r = 160 * (1 - p.life) + 6; g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = 2; g.strokeRect(p.x - r, p.y - r, r * 2, r * 2); g.globalAlpha = a * 0.5; g.strokeRect(p.x - r * 0.6, p.y - r * 0.6, r * 1.2, r * 1.2); break; }
      case "bloom": {
        const k = Math.min(1, p.t / 30), fade = Math.min(1, p.life * 2);
        g.save(); g.translate(p.x, p.y); g.globalAlpha = fade;
        g.strokeStyle = cssVar("--paddy") || "#3E6B48"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(4, 18 * k, 0, 36 * k); g.stroke();
        g.rotate(p.rot + p.t * 0.01);
        for (let i = 0; i < p.n; i++) { g.rotate(6.283 / p.n); g.fillStyle = p.c; g.beginPath(); g.ellipse(0, -9 * k, 4.5 * k, 9 * k, 0, 0, 7); g.fill(); }
        g.fillStyle = cssVar("--rape") || "#E3B12C"; g.beginPath(); g.arc(0, 0, 3.5 * k, 0, 7); g.fill(); g.restore(); break;
      }
      case "seed": { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = p.a; g.strokeStyle = p.c; g.lineWidth = 0.8; for (let i = 0; i < 9; i++) { const ang = (i / 9) * 6.28; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(ang) * p.r, Math.sin(ang) * p.r - p.r * 0.2); g.stroke(); } g.beginPath(); g.moveTo(0, 0); g.lineTo(0, p.r * 1.5); g.stroke(); g.restore(); break; }
      default: if (TH.draw) TH.draw(api, p, a); break;
      case "meteor": { g.globalAlpha = a; const gr = g.createLinearGradient(p.x, p.y, p.x - p.vx * 18, p.y - p.vy * 18); gr.addColorStop(0, "rgba(255,248,230,1)"); gr.addColorStop(1, "rgba(255,248,230,0)"); g.strokeStyle = gr; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 18, p.y - p.vy * 18); g.stroke(); break; }
    }
  }
  function step() {
    g.clearRect(0, 0, W, H);
    mvx *= 0.95;
    ambient.forEach((p) => { p.vx += (mvx * 0.02 - p.vx) * 0.02 + 0.002; p.x += p.vx + Math.sin(p.ph += 0.01) * 0.3; p.y += p.vy; p.rot += 0.004; if (p.x > W + 30) p.x = -30; if (p.x < -30) p.x = W + 30; if (p.y < -30) p.y = H + 30; if (p.y > H + 30) p.y = -30; drawPart(p); });
    parts = parts.filter((p) => {
      if (p.delay > 0) { p.delay--; return true; }
      p.life -= p.decay;
      if (p.vx != null) { p.x += p.vx; p.y += p.vy; if (p.drag) { p.vx *= p.drag; p.vy *= p.drag; } if (p.grav) p.vy += p.grav; }
      if (p.vr != null && p.k === "petal") p.rot += p.vr;
      if (p.k === "ring") p.r += p.vr;
      if (p.k === "bloom") p.t++;
      if (p.life > 0) drawPart(p);
      return p.life > 0;
    });
    g.globalAlpha = 1;
    raf = parts.length || ambient.length ? requestAnimationFrame(step) : 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
  // 给新世界用的接口
  const api = {
    add: (p) => { parts.push(p); }, addAmbient: (p) => { ambient.push(p); }, clearAmbient: () => { ambient = []; }, ambientCount: () => ambient.length,
    kick: () => kick(), get g() { return g; }, get W() { return W; }, get H() { return H; },
    rand, pick, A, cssVar, sleep, $, $$, root, esc, NAME, ITEMS,
    fxOn: () => fxOn(), toast: (m) => toast(m), burst: (x, y) => burst(x, y), stage: (bg) => stage(bg),
  };
  let lx = null, ly = null;
  addEventListener("pointermove", (e) => {
    if (!fxOn() || e.pointerType !== "mouse") return;
    const d = lx == null ? 0 : Math.hypot(e.clientX - lx, e.clientY - ly);
    if (lx != null) mvx += (e.clientX - lx) * 0.5;
    lx = e.clientX; ly = e.clientY;
    const n = Math.min(ID === "metro" ? 1 : 3, Math.floor(d / (ID === "metro" ? 28 : 16)));
    for (let i = 0; i < n; i++) spawnTrail(e.clientX, e.clientY);
    if (parts.length > 260) parts.splice(0, parts.length - 260);
    if (n) kick();
  }, { passive: true });
  addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const onUI = e.target.closest("input, textarea, .palette, .sw-panel, .kit-menu, .kit-dock, .sw-btn");
    if (fxOn() && !onUI) burst(e.clientX, e.clientY);
    if (!onUI) A.play("click", e.clientX / innerWidth);
  });

  /* ==========================================================================
     主题光标
     ========================================================================== */
  const cur = document.createElement("div"); cur.className = "kit-cursor"; cur.setAttribute("aria-hidden", "true");
  cur.innerHTML = `<i class="b"></i><i class="a"></i><span class="xy"></span>`; document.body.appendChild(cur);
  if (fine) {
    let tx = -100, ty = -100, x = -100, y = -100;
    const xy = $(".xy", cur);
    addEventListener("pointermove", (e) => {
      tx = e.clientX; ty = e.clientY;
      const t = e.target.closest?.("a, button, input, .plot, .st, .row, .card, [role=option], .globe, label");
      cur.classList.toggle("lock", !!t);
      if (ID === "metro") { const typed = e.target.closest?.("[data-type]"); cur.style.setProperty("--kc", typed ? getComputedStyle(typed).getPropertyValue("--c") : ""); }
      if (ID === "digital") xy.textContent = `${String(Math.round(tx)).padStart(4, "0")},${String(Math.round(ty)).padStart(4, "0")}`;
    }, { passive: true });
    addEventListener("pointerleave", () => { tx = ty = -100; });
    const follow = () => { x += (tx - x) * 0.4; y += (ty - y) * 0.4; cur.style.transform = `translate(${x}px, ${y}px)`; requestAnimationFrame(follow); };
    requestAnimationFrame(follow);
  }

  /* ==========================================================================
     磁吸、倾斜、入场：页面是单页应用，内容会重绘，所以持续扫描
     ========================================================================== */
  function magnet(el) {
    el.classList.add("kit-magnet");
    el.addEventListener("pointermove", (e) => { if (!fxOn()) return; const r = el.getBoundingClientRect(); el.style.translate = `${((e.clientX - r.left - r.width / 2) * 0.2).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`; });
    el.addEventListener("pointerleave", () => { el.style.translate = ""; });
  }
  function tilt(el) {
    el.setAttribute("data-kit-tilt", "");
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    const gl = document.createElement("span"); gl.className = "kit-glare"; gl.setAttribute("aria-hidden", "true"); el.appendChild(gl);
    const big = el.offsetWidth > 600;
    el.addEventListener("pointermove", (e) => {
      if (!fxOn()) return;
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      const m = big ? 2.5 : 7;
      el.classList.add("kit-tilting");
      el.style.transform = `perspective(900px) rotateX(${(-py * m).toFixed(2)}deg) rotateY(${(px * m).toFixed(2)}deg)`;
      el.style.setProperty("--gx", `${(px + 0.5) * 100}%`); el.style.setProperty("--gy", `${(py + 0.5) * 100}%`);
    });
    el.addEventListener("pointerleave", () => { el.classList.remove("kit-tilting"); el.style.transform = ""; });
  }
  const revIO = new IntersectionObserver((ents) => {
    let k = 0;
    ents.forEach((en) => {
      if (!en.isIntersecting) return;
      revIO.unobserve(en.target);
      const el = en.target;
      el.style.animationDelay = `${Math.min(k++, 6) * 70}ms`;
      el.classList.remove("kit-hide"); el.classList.add("kit-in");
      el.addEventListener("animationend", () => { el.classList.remove("kit-in"); el.style.animationDelay = ""; }, { once: true });
    });
  }, { threshold: 0.06, rootMargin: "0px 0px -6% 0px" });
  function scan() {
    if (fine) {
      $$(TH.magnet).forEach((el) => { if (!el.dataset.kitM) { el.dataset.kitM = 1; magnet(el); } });
      $$(TH.tilt).forEach((el) => { if (!el.dataset.kitT) { el.dataset.kitT = 1; tilt(el); } });
    }
    if (fxOn()) $$(TH.reveal).forEach((el) => { if (!el.dataset.kitR && !el.closest(".hero")) { el.dataset.kitR = 1; el.classList.add("kit-hide"); revIO.observe(el); } });
    SIG.scan?.();
  }
  let scanT = 0;
  new MutationObserver(() => { clearTimeout(scanT); scanT = setTimeout(scan, 40); }).observe(document.body, { childList: true, subtree: true });

  /* ==========================================================================
     控制坞：音效 / 环境音 / 特效
     ========================================================================== */
  const dock = document.createElement("div"); dock.className = "kit-dock";
  const eq = `<span class="kit-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`;
  dock.innerHTML = `
    <button type="button" data-k="sfx" aria-label="音效" data-tip="音效">${eq}</button>
    <button type="button" data-k="amb" aria-label="环境音" data-tip="环境音：${TH.label}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0"/></svg></button>
    ${ownFx ? `<button type="button" data-k="fx" aria-label="特效" data-tip="特效"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/></svg></button>` : ""}`;
  document.body.appendChild(dock);
  function syncDock() {
    $('[data-k="sfx"]', dock).setAttribute("aria-pressed", A.on);
    $('[data-k="sfx"]', dock).dataset.tip = A.on ? "音效：开" : "音效：关";
    $('[data-k="amb"]', dock).setAttribute("aria-pressed", A.on && A.amb);
    $('[data-k="amb"]', dock).dataset.tip = `环境音：${A.on && A.amb ? "开" : "关"}`;
    const f = $('[data-k="fx"]', dock); if (f) { f.setAttribute("aria-pressed", fxOn()); f.dataset.tip = fxOn() ? "特效：开" : "特效：关"; }
  }
  function setSfx(on) { A.on = on; store.set("kit-sfx", on ? "on" : "off"); if (on) { A.ensure(); A.play("open"); A.startAmb(); } else A.stopAmb(); syncDock(); }
  function setAmb(on) { A.amb = on; store.set("kit-amb", on ? "on" : "off"); if (on && !A.on) { setSfx(true); return; } if (on) A.startAmb(); else A.stopAmb(); syncDock(); }
  function setFx(on) {
    if (ownFx) { root.dataset.kitfx = on ? "on" : "off"; store.set("kit-fx-" + ID, on ? "on" : "off"); }
    else { const b = $(".fx-toggle"); if (b && fxOn() !== on) b.click(); }
    syncFx(); if (!on) { parts = []; ambient = []; } else SIG.ambient?.(); kick(); syncDock();
  }
  dock.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.k === "sfx") { setSfx(!A.on); toast(A.on ? "音效已开启" : "音效已关闭"); }
    if (b.dataset.k === "amb") { setAmb(!(A.on && A.amb)); toast(A.on && A.amb ? `环境音：${TH.label}` : "环境音已关闭"); }
    if (b.dataset.k === "fx") { setFx(!fxOn()); toast(fxOn() ? "特效已开启" : "特效已关闭"); }
  });
  syncDock();
  // 浏览器要求音频由用户操作启动：第一次点击后再开始环境音
  addEventListener("pointerdown", () => { if (A.on) { A.ensure(); A.startAmb(); } }, { once: true });
  addEventListener("keydown", () => { if (A.on) { A.ensure(); A.startAmb(); } }, { once: true });
  document.addEventListener("pointerover", (e) => { if (!A.on) return; const t = e.target.closest(TH.hoverSel); if (t && !t.contains(e.relatedTarget)) A.hover(); });
  addEventListener("hashchange", () => { A.play("route"); SIG.route?.(); });
  // 星图 / 数字自带的特效开关被点了，也同步
  new MutationObserver(() => { syncFx(); syncDock(); if (!fxOn()) { parts = []; ambient = []; } else SIG.ambient?.(); kick(); }).observe(root, { attributes: true, attributeFilter: ["data-fx", "data-kitfx"] });

  /* ==========================================================================
     右键菜单
     ========================================================================== */
  const menu = document.createElement("div"); menu.className = "kit-menu"; menu.hidden = true; menu.setAttribute("role", "menu"); document.body.appendChild(menu);
  const MENU = [
    { label: "复制本页链接", key: "C", run: async () => { try { await navigator.clipboard.writeText(location.href); toast("链接已复制"); } catch (e) { toast("复制失败"); } } },
    { label: "搜索全站", key: "/", run: () => { const b = $(".search-trigger"); if (b) b.click(); } },
    { label: "切换风格", key: "Alt S", run: () => window.STYLE_SWITCHER?.open() },
    { sep: true },
    { label: () => (A.on ? "关闭音效" : "开启音效"), key: "", run: () => setSfx(!A.on) },
    { label: () => (A.on && A.amb ? "关闭环境音" : "开启环境音"), key: "", run: () => setAmb(!(A.on && A.amb)) },
    { label: () => (fxOn() ? "关闭特效" : "开启特效"), key: "", run: () => setFx(!fxOn()) },
    { label: "启动屏保", key: "", run: () => startSaver() },
    { label: "重播开场", key: "", run: () => { scrollTo({ top: 0 }); intro(true); } },
    { sep: true },
    { label: "回到顶部", key: "", run: () => scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }) },
  ];
  function openMenu(x, y) {
    menu.innerHTML = `<p>${esc(NAME)} · ${esc(TH.label)}</p>` + MENU.map((m, i) => m.sep ? "<hr />" : `<button type="button" role="menuitem" data-i="${i}"><span>${esc(typeof m.label === "function" ? m.label() : m.label)}</span>${m.key ? `<kbd>${esc(m.key)}</kbd>` : ""}</button>`).join("") + `<p>按住 Shift 右键打开浏览器菜单</p>`;
    menu.hidden = false;
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.min(x, innerWidth - r.width - 8) + "px"; menu.style.top = Math.min(y, innerHeight - r.height - 8) + "px";
    $("button", menu).focus({ preventScroll: true }); A.play("hover");
  }
  const closeMenu = () => { menu.hidden = true; };
  document.addEventListener("contextmenu", (e) => { if (e.shiftKey || e.target.closest("input, textarea, .prose") || String(getSelection())) return; e.preventDefault(); openMenu(e.clientX, e.clientY); });
  menu.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (!b) return; closeMenu(); MENU[Number(b.dataset.i)].run(); });
  menu.addEventListener("keydown", (e) => { const it = $$("button", menu), i = it.indexOf(document.activeElement); if (e.key === "ArrowDown") { e.preventDefault(); it[(i + 1) % it.length].focus(); } else if (e.key === "ArrowUp") { e.preventDefault(); it[(i - 1 + it.length) % it.length].focus(); } else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); closeMenu(); } });
  addEventListener("pointerdown", (e) => { if (!menu.hidden && !e.target.closest(".kit-menu")) closeMenu(); });
  addEventListener("scroll", () => { if (!menu.hidden) closeMenu(); }, { passive: true });

  /* ==========================================================================
     舞台：开场与屏保共用
     ========================================================================== */
  function stage(bg) {
    const el = document.createElement("div"); el.className = "kit-stage"; el.style.background = bg; el.setAttribute("aria-hidden", "true");
    const c = document.createElement("canvas"); el.appendChild(c); document.body.appendChild(el);
    const d = Math.min(devicePixelRatio || 1, 2); c.width = innerWidth * d; c.height = innerHeight * d;
    const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0);
    return { el, x, w: innerWidth, h: innerHeight };
  }
  const clockStr = () => { const n = new Date(); return `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}:${String(n.getSeconds()).padStart(2, "0")}`; };

  /* ---------- 开场 ---------- */
  async function intro(force) {
    if (!force && (!fxOn() || switched || sess.get("kit-intro-" + ID) || (location.hash && location.hash !== "#/"))) return;
    sess.set("kit-intro-" + ID, "1");
    let skip = false;
    const onSkip = () => { skip = true; };
    addEventListener("keydown", onSkip, { once: true }); addEventListener("pointerdown", onSkip, { once: true });
    const wait = async (ms) => { const t0 = performance.now(); while (!skip && performance.now() - t0 < ms) await sleep(30); };
    const label = `<span class="kit-skip">按任意键跳过</span>`;
    if (TH.intro) { await TH.intro(api, { wait, label, skipped: () => skip }); return; }
    if (ID === "field") {
      const S = stage("#0E1A2C"); S.el.insertAdjacentHTML("beforeend", label);
      const t0 = performance.now(), dur = 2400;
      A.play("open");
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        const { x, w, h } = S;
        const sky = x.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, `rgb(${14 + e * 224},${26 + e * 215},${44 + e * 190})`);
        sky.addColorStop(1, `rgb(${40 + e * 198},${58 + e * 183},${70 + e * 164})`);
        x.fillStyle = sky; x.fillRect(0, 0, w, h);
        const sy = h * (0.95 - e * 0.55), sr = Math.min(w, h) * 0.09;
        const glow = x.createRadialGradient(w / 2, sy, 0, w / 2, sy, sr * 5); glow.addColorStop(0, `rgba(255,214,110,${0.55 * e + 0.2})`); glow.addColorStop(1, "rgba(255,214,110,0)");
        x.fillStyle = glow; x.fillRect(0, 0, w, h);
        x.fillStyle = "#FFD66E"; x.beginPath(); x.arc(w / 2, sy, sr, 0, 7); x.fill();
        // 地平线上的茎
        x.strokeStyle = `rgba(${30 + e * 60},${60 + e * 80},${45 + e * 50},1)`; x.lineWidth = 1.4;
        for (let i = 0; i < w; i += 5) { const hh = (40 + ((i * 7919) % 70)) * (0.5 + e * 0.6); x.beginPath(); x.moveTo(i, h); x.quadraticCurveTo(i + 2, h - hh * 0.5, i + Math.sin(i + k * 6) * 4, h - hh); x.stroke(); }
        x.fillStyle = `rgba(29,42,35,${0.3 + e * 0.6})`; x.font = `900 ${Math.min(w * 0.12, 120)}px "Noto Serif SC", serif`; x.textAlign = "center";
        x.globalAlpha = Math.max(0, (k - 0.35) / 0.4); x.fillText(NAME, w / 2, h * 0.36); x.globalAlpha = 1;
        if (k < 1 && !skip) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      setTimeout(() => A.play("bird"), 900);
      await wait(dur + 200);
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    } else if (ID === "metro") {
      const S = stage("transparent");
      S.el.insertAdjacentHTML("beforeend", `<div class="kit-door l"></div><div class="kit-door r"></div><div class="kit-led"><small>开往</small><span class="led-t"></span></div>${label}`);
      const t = $(".led-t", S.el), target = `${NAME}　作品集`, pool = "0123456789ABCDEFGHJKLMNPRSTUVWXYZCARLOS麦田项目文章视频";
      for (let k = 0; k <= 14 && !skip; k++) {
        t.textContent = [...target].map((ch, i) => (k > i * 1.3 + 3 ? ch : pick(pool))).join("");
        A.play("flap"); await sleep(65);
      }
      t.textContent = target;
      await wait(350);
      A.play("route");
      await wait(700);
      S.el.classList.add("open"); A.play("open");
      await sleep(950); S.el.remove();
    } else if (ID === "stars") {
      const S = stage("#03050D"); S.el.insertAdjacentHTML("beforeend", label);
      const st = Array.from({ length: 500 }, () => ({ a: rand(0, 6.28), r: rand(0.02, 1), z: rand(0.2, 1) }));
      const t0 = performance.now(), dur = 2000; A.play("whoosh");
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / dur), speed = Math.pow(1 - k, 2.2);
        const { x, w, h } = S, cx = w / 2, cy = h / 2, R = Math.hypot(w, h) / 2;
        x.fillStyle = `rgba(3,5,13,${0.35 + k * 0.5})`; x.fillRect(0, 0, w, h);
        st.forEach((s) => {
          s.r += speed * 0.03 * s.z; if (s.r > 1.1) s.r = rand(0.01, 0.1);
          const r1 = s.r * R, r2 = Math.max(0, r1 - speed * 160 * s.z);
          x.strokeStyle = `rgba(${s.z > 0.8 ? "255,214,140" : "220,226,255"},${0.4 + s.z * 0.6})`; x.lineWidth = s.z * 1.8;
          x.beginPath(); x.moveTo(cx + Math.cos(s.a) * r2, cy + Math.sin(s.a) * r2); x.lineTo(cx + Math.cos(s.a) * (r1 + 0.6), cy + Math.sin(s.a) * (r1 + 0.6)); x.stroke();
        });
        if (k > 0.55) { x.globalAlpha = (k - 0.55) / 0.45; x.fillStyle = "#F1EBDD"; x.textAlign = "center"; x.font = `900 ${Math.min(w * 0.1, 110)}px "Noto Serif SC", serif`; x.shadowColor = "rgba(255,210,125,.6)"; x.shadowBlur = 30; x.fillText(NAME, cx, cy + 30); x.shadowBlur = 0; x.globalAlpha = 1; }
        if (k < 1 && !skip) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(dur + 300);
      A.play("twinkle");
      S.el.classList.add("fade"); setTimeout(() => S.el.remove(), 750);
    } else if (ID === "digital") {
      const S = stage("#070B14"); S.el.insertAdjacentHTML("beforeend", label);
      const { x, w, h } = S; const t0 = performance.now(), dur = 1900;
      const lines = Array.from({ length: Math.ceil(h / 16) }, () => "");
      A.play("open");
      const frame = () => {
        const k = Math.min(1, (performance.now() - t0) / dur);
        x.fillStyle = "#070B14"; x.fillRect(0, 0, w, h);
        x.font = '12px "JetBrains Mono", monospace'; x.textAlign = "left";
        lines.forEach((l, i) => {
          if (Math.random() < 0.5) lines[i] = (l + Array.from({ length: 6 }, () => pick(GLYPH)).join("")).slice(-Math.floor(w / 7.2));
          x.fillStyle = `rgba(77,163,255,${0.08 + (1 - k) * 0.25})`; x.fillText(lines[i], 8, 14 + i * 16);
        });
        const txt = NAME || "HELLO", fs = Math.min(w * 0.16, 170);
        x.font = `900 ${fs}px "Noto Sans SC", sans-serif`; x.textAlign = "center";
        const shown = [...txt].map((ch, i) => (k > 0.25 + (i / txt.length) * 0.4 ? ch : pick(GLYPH))).join("");
        if (k > 0.82) {
          // 结尾的故障切片
          for (let s = 0; s < 6; s++) { const sy = rand(h / 2 - fs * 0.6, h / 2 + fs * 0.4), sh = rand(6, 24); x.save(); x.beginPath(); x.rect(0, sy, w, sh); x.clip(); x.fillStyle = s % 2 ? "#FF7A45" : "#4DA3FF"; x.fillText(shown, w / 2 + rand(-30, 30), h / 2 + fs * 0.35); x.restore(); }
        }
        x.fillStyle = "#DCE6F7"; x.fillText(shown, w / 2, h / 2 + fs * 0.35);
        if (Math.random() < 0.3) A.play("hover");
        if (k < 1 && !skip) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      await wait(dur + 150);
      A.play("sweep");
      S.el.style.transition = "clip-path .45s steps(6)"; S.el.style.clipPath = "inset(0 0 0 0)";
      requestAnimationFrame(() => { S.el.style.clipPath = "inset(50% 0 50% 0)"; });
      setTimeout(() => S.el.remove(), 480);
    }
  }

  /* ---------- 屏保 ---------- */
  let saver = null, idleT = 0;
  function resetIdle() {
    clearTimeout(idleT);
    if (saver && saver.armed) stopSaver();
    idleT = setTimeout(() => { if (fxOn() && !document.hidden && !$(".palette:not([hidden])") && !$(".sw-panel:not([hidden])") && !$(".kit-stage")) startSaver(); }, 90000);
  }
  ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"].forEach((ev) => addEventListener(ev, resetIdle, { passive: true }));
  resetIdle();
  function startSaver() {
    if (saver) return;
    const bg = { field: "#0B1420", metro: "#0A0E18", stars: "#03050D", digital: "#05080F" }[ID] || TH.saverBg || "#000";
    const S = stage(bg);
    const clockStyle = {
      field: `font:900 clamp(64px,12vw,150px) "Noto Serif SC",serif;color:#F4E6B8;text-shadow:0 0 40px rgba(255,214,110,.5)`,
      metro: `font:800 clamp(56px,11vw,140px) "JetBrains Mono",monospace;color:#FFB020;text-shadow:0 0 18px rgba(255,176,32,.8);background:radial-gradient(circle,transparent 1.2px,rgba(10,14,24,.5) 1.4px) 0 0/4px 4px;padding:10px 26px;border-radius:12px;box-shadow:0 0 0 4px #2A3147`,
      stars: `font:900 clamp(64px,12vw,150px) "Noto Serif SC",serif;color:#F1EBDD;text-shadow:0 0 50px rgba(255,210,125,.6)`,
      digital: `font:900 0/0 a;color:transparent`,
    }[ID] || TH.clockStyle || "";
    S.el.insertAdjacentHTML("beforeend", `<div class="kit-clock" style="color:#fff"><b style='${clockStyle}'>${clockStr()}</b><span>${esc(NAME)}</span><small>移动鼠标或按任意键返回</small></div>`);
    const clockEl = $(".kit-clock b", S.el);
    if (ID === "digital" || TH.clockBottom) { const ck = $(".kit-clock", S.el); ck.style.placeContent = "end center"; ck.style.paddingBottom = "14vh"; }
    const s = { S, raf: 0, armed: false, t0: performance.now() };
    saver = s; setTimeout(() => { s.armed = true; }, 700);
    const { x, w, h } = S;
    // 各风格的场景数据
    const data = {};
    if (ID === "field") { data.stars = Array.from({ length: 160 }, () => [rand(0, w), rand(0, h * 0.6), rand(0.3, 1.4)]); data.flies = Array.from({ length: 40 }, () => ({ x: rand(0, w), y: rand(h * 0.5, h), vx: rand(-0.4, 0.4), vy: rand(-0.3, 0.3), ph: rand(0, 6) })); }
    if (ID === "metro") { data.lanes = [0, 1, 2, 3].map((i) => ({ y: h * (0.18 + i * 0.2), c: ["#E5432D", "#2C5BE8", "#9B3CC4", "#0E9F86"][i], trains: [{ x: rand(0, w), sp: rand(1, 2.2) }, { x: rand(0, w), sp: rand(1, 2.2) }] })); }
    if (ID === "stars") { data.pts = Array.from({ length: 1400 }, () => { const arm = Math.floor(rand(0, 3)), r = Math.pow(Math.random(), 0.6); return { r, a: arm * 2.094 + r * 5 + rand(-0.35, 0.35), c: r < 0.15 ? "255,226,170" : pick(["220,226,255", "190,200,255", "255,200,170"]), s: rand(0.5, 1.8) }; }); }
    if (TH.saverInit) TH.saverInit(api, data, w, h);
    if (ID === "digital") { data.ps = Array.from({ length: 1600 }, () => ({ x: rand(0, w), y: rand(0, h), vx: 0, vy: 0, tx: rand(0, w), ty: rand(0, h), ch: pick(GLYPH), on: false })); data.last = ""; }
    const frame = () => {
      if (saver !== s) return;
      const t = (performance.now() - s.t0) / 1000;
      const now = clockStr(); if (ID !== "digital") clockEl.textContent = now;
      if (TH.saverFrame) TH.saverFrame(api, x, w, h, t, data);
      else if (ID === "field") {
        const sky = x.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#08101C"); sky.addColorStop(1, "#16283A"); x.fillStyle = sky; x.fillRect(0, 0, w, h);
        data.stars.forEach(([sx, sy, r], i) => { x.globalAlpha = 0.4 + 0.4 * Math.sin(t * 1.5 + i); x.fillStyle = "#fff"; x.fillRect(sx, sy, r, r); });
        x.globalAlpha = 1; const mx = w * 0.8, my = h * 0.18;
        const mg = x.createRadialGradient(mx, my, 0, mx, my, 120); mg.addColorStop(0, "rgba(255,240,200,.35)"); mg.addColorStop(1, "rgba(255,240,200,0)"); x.fillStyle = mg; x.fillRect(mx - 120, my - 120, 240, 240);
        x.fillStyle = "#FFF4D6"; x.beginPath(); x.arc(mx, my, 34, 0, 7); x.fill(); x.fillStyle = "#08101C"; x.beginPath(); x.arc(mx + 14, my - 8, 30, 0, 7); x.fill();
        x.strokeStyle = "#0F1E18"; x.lineWidth = 1.6;
        for (let i = 0; i < w; i += 4) { const hh = 60 + ((i * 7919) % 110), b = Math.sin(t * 1.2 + i * 0.01) * 8; x.beginPath(); x.moveTo(i, h); x.quadraticCurveTo(i + b * 0.3, h - hh * 0.5, i + b, h - hh); x.stroke(); }
        data.flies.forEach((f) => { f.ph += 0.05; f.vx += rand(-0.05, 0.05); f.vy += rand(-0.05, 0.05); f.vx *= 0.97; f.vy *= 0.97; f.x = (f.x + f.vx + w) % w; f.y = Math.max(h * 0.35, Math.min(h, f.y + f.vy)); const a = 0.4 + 0.6 * Math.abs(Math.sin(f.ph)); const fg = x.createRadialGradient(f.x, f.y, 0, f.x, f.y, 10); fg.addColorStop(0, `rgba(240,230,120,${a})`); fg.addColorStop(1, "rgba(240,230,120,0)"); x.fillStyle = fg; x.fillRect(f.x - 10, f.y - 10, 20, 20); });
      } else if (ID === "metro") {
        x.fillStyle = "#0A0E18"; x.fillRect(0, 0, w, h);
        x.strokeStyle = "rgba(255,255,255,.04)"; x.lineWidth = 1; for (let gx = 0; gx < w; gx += 40) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, h); x.stroke(); }
        data.lanes.forEach((L) => {
          x.strokeStyle = L.c; x.lineWidth = 6; x.globalAlpha = 0.35; x.beginPath(); x.moveTo(0, L.y); x.lineTo(w, L.y); x.stroke(); x.globalAlpha = 1;
          for (let sx = 80; sx < w; sx += 160) { x.fillStyle = "#0A0E18"; x.strokeStyle = L.c; x.lineWidth = 3; x.beginPath(); x.arc(sx, L.y, 6, 0, 7); x.fill(); x.stroke(); }
          L.trains.forEach((tr) => { const near = Math.abs(((tr.x - 80) % 160 + 160) % 160 - 0) < 14; tr.x += tr.sp * (near ? 0.25 : 1); if (tr.x > w + 60) tr.x = -60; x.fillStyle = L.c; x.beginPath(); x.roundRect ? x.roundRect(tr.x - 28, L.y - 8, 56, 16, 8) : x.rect(tr.x - 28, L.y - 8, 56, 16); x.fill(); x.fillStyle = "rgba(255,255,255,.85)"; for (let k = 0; k < 4; k++) x.fillRect(tr.x - 20 + k * 11, L.y - 3, 6, 5); x.shadowBlur = 0; });
        });
      } else if (ID === "stars") {
        x.fillStyle = "rgba(3,5,13,.35)"; x.fillRect(0, 0, w, h);
        const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.46, rot = t * 0.05;
        data.pts.forEach((p) => { const a = p.a + rot * (1.4 - p.r), X = cx + Math.cos(a) * p.r * R, Y = cy + Math.sin(a) * p.r * R * 0.55; x.fillStyle = `rgba(${p.c},${0.25 + (1 - p.r) * 0.7})`; x.fillRect(X, Y, p.s, p.s); });
        const core = x.createRadialGradient(cx, cy, 0, cx, cy, R * 0.25); core.addColorStop(0, "rgba(255,226,170,.25)"); core.addColorStop(1, "rgba(255,226,170,0)"); x.fillStyle = core; x.fillRect(cx - R, cy - R, R * 2, R * 2);
      } else if (ID === "digital") {
        if (now !== data.last) {
          data.last = now;
          const off = document.createElement("canvas"), ow = Math.floor(w / 6), oh = Math.floor(h / 6); off.width = ow; off.height = oh;
          const og = off.getContext("2d"); og.fillStyle = "#fff"; og.font = `800 ${Math.floor(ow / 7)}px "JetBrains Mono", monospace`; og.textAlign = "center"; og.textBaseline = "middle"; og.fillText(now, ow / 2, oh / 2);
          const d = og.getImageData(0, 0, ow, oh).data, tg = [];
          for (let yy = 0; yy < oh; yy += 1) for (let xx = 0; xx < ow; xx += 1) if (d[(yy * ow + xx) * 4 + 3] > 128) tg.push([xx * 6, yy * 6]);
          data.ps.forEach((p, i) => { if (i < tg.length) { p.tx = tg[i][0]; p.ty = tg[i][1]; p.on = true; } else { p.on = false; if (Math.random() < 0.05) { p.tx = rand(0, w); p.ty = rand(0, h); } } });
        }
        x.fillStyle = "rgba(5,8,15,.5)"; x.fillRect(0, 0, w, h);
        x.font = '700 10px "JetBrains Mono", monospace';
        data.ps.forEach((p) => { p.vx = (p.vx + (p.tx - p.x) * (p.on ? 0.06 : 0.004)) * 0.82; p.vy = (p.vy + (p.ty - p.y) * (p.on ? 0.06 : 0.004)) * 0.82; p.x += p.vx; p.y += p.vy; if (Math.random() < 0.02) p.ch = pick(GLYPH); x.fillStyle = p.on ? (Math.hypot(p.vx, p.vy) > 3 ? "#FF7A45" : "#4DA3FF") : "rgba(77,163,255,.18)"; x.fillText(p.ch, p.x, p.y); });
      }
      s.raf = requestAnimationFrame(frame);
    };
    s.raf = requestAnimationFrame(frame);
    A.play("open");
  }
  function stopSaver() {
    const s = saver; if (!s) return; saver = null;
    cancelAnimationFrame(s.raf); s.S.el.classList.add("fade"); setTimeout(() => s.S.el.remove(), 750);
  }

  /* ---------- 秘籍 ↑↑↓↓←→←→BA ---------- */
  const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let kp = 0, god = false;
  addEventListener("keydown", (e) => {
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    kp = k === KONAMI[kp] ? kp + 1 : k === KONAMI[0] ? 1 : 0;
    if (kp === KONAMI.length) { kp = 0; godMode(); }
  });
  async function godMode() {
    if (god) return; god = true; root.classList.add("kit-god");
    const name = { field: "丰收", metro: "早高峰：全线加开列车", stars: "黑洞与流星雨", digital: "系统过载" }[ID] || TH.godName || "秘籍";
    toast(`秘籍：${name}`);
    const t0 = performance.now(), dur = 9000;
    SIG.god?.(true);
    const tick = setInterval(() => {
      if (performance.now() - t0 > dur) return;
      if (ID === "field") { for (let i = 0; i < 6; i++) parts.push({ k: "petal", x: rand(-40, W), y: -10, vx: rand(1, 3), vy: rand(1, 2.6), r: rand(3, 6), rot: rand(0, 6), vr: rand(-0.12, 0.12), c: pick(colors()), life: 1.6, decay: 0.006 }); if (Math.random() < 0.15) A.play("click", Math.random()); }
      if (ID === "stars") { if (Math.random() < 0.5) parts.push({ k: "meteor", x: rand(W * 0.2, W * 1.2), y: rand(-60, H * 0.3), vx: -rand(8, 14), vy: rand(4, 7), life: 1, decay: 0.018 }); if (Math.random() < 0.05) { burst(rand(0, W), rand(0, H * 0.7)); A.play("twinkle"); } }
      if (ID === "digital") { if (Math.random() < 0.25) { burst(rand(0, W), rand(0, H)); A.play("click"); } }
      if (ID === "metro") { if (Math.random() < 0.08) A.play("route"); }
      if (TH.godTick) TH.godTick(api);
      kick();
    }, 60);
    if (ID === "metro") A.play("route");
    await sleep(dur);
    clearInterval(tick); root.classList.remove("kit-god"); SIG.god?.(false); god = false;
    toast(`${name} 结束`);
  }

  /* ==========================================================================
     各风格独有特效
     ========================================================================== */
  const SIG = {};
  if (TH.sig) TH.sig(api, SIG);
  if (ID === "field") {
    // 蒲公英种子：随鼠标带起的风飘动
    SIG.ambient = () => {
      if (!fxOn() || ambient.length) return;
      ambient = Array.from({ length: 12 }, () => ({ k: "seed", x: rand(0, W), y: rand(0, H), vx: rand(0.1, 0.4), vy: rand(-0.25, -0.05), r: rand(5, 9), rot: rand(-0.4, 0.4), a: rand(0.35, 0.7), c: root.dataset.theme === "night" ? "#E6ECE2" : "#7D8A81", ph: rand(0, 6) }));
      kick();
    };
    // 田字格四格各一个音
    document.addEventListener("pointerover", (e) => { const p = e.target.closest(".plot"); if (p && !p.contains(e.relatedTarget) && A.on) { const i = $$(".plot").indexOf(p); A.tone(PENTA[[2, 4, 5, 7][i] || 0] * 2, 0.6, "sine", 0.04); } });
  }
  if (ID === "stars") {
    // 秘籍：黑洞
    SIG.god = (on) => { window.EFFECT?.blackhole?.(on); if (on) A.play("whoosh"); };
    // 悬停星星时的风铃；跃迁时的呼啸
    new MutationObserver((ms) => ms.forEach((m) => {
      const t = m.target;
      if (t.classList?.contains("hero-tip") && t.classList.contains("on") && !(m.oldValue || "").includes(" on")) A.play("twinkle");
      if (t === root && root.classList.contains("warping") && !(m.oldValue || "").includes("warping")) A.play("whoosh");
    })).observe(root, { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
  }
  if (ID === "digital") {
    new MutationObserver((ms) => ms.forEach((m) => {
      const t = m.target, old = m.oldValue || "";
      if (t.classList?.contains("decoding") && !old.includes("decoding")) A.play("decode");
      if (t.classList?.contains("wipe") && t.classList.contains("in") && !old.includes("in")) A.play("sweep");
    })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
  }
  if (ID === "metro") {
    // LED 字幕
    const tk = document.createElement("div"); tk.className = "kit-ticker"; tk.setAttribute("aria-hidden", "true"); document.body.appendChild(tk);
    let tkT = 0, lastMsg = "";
    function ticker(msg) {
      if (msg === lastMsg && tk.classList.contains("on")) return; lastMsg = msg;
      const sp = document.createElement("span"); sp.textContent = msg;
      sp.style.setProperty("--dur", `${Math.max(6, msg.length * 0.32)}s`);
      tk.innerHTML = ""; tk.appendChild(sp); tk.classList.add("on");
      clearTimeout(tkT); tkT = setTimeout(() => tk.classList.remove("on"), Math.max(6000, msg.length * 320));
    }
    document.addEventListener("pointerover", (e) => {
      const st = e.target.closest(".st"); if (!st) return;
      const x = ITEMS.find((i) => i.slug === st.dataset.slug); if (!x) return;
      ticker(`下一站 ▸ ${x.title}　　${x.summary}`);
    });
    // 详情页顶部已经有车门显示屏，离开首页时收起字幕
    SIG.route = () => { tk.classList.remove("on"); };
    // 线路上跑的列车
    let speedMul = 1;
    SIG.god = (on) => { speedMul = on ? 5 : 1; if (on) ticker("早高峰 ▸ 全线加开列车，请注意安全　　早高峰 ▸ 全线加开列车，请注意安全"); };
    function initTrains(svg) {
      svg.dataset.kitTrains = 1;
      const NS = "http://www.w3.org/2000/svg";
      const layer = document.createElementNS(NS, "g"); layer.setAttribute("class", "kit-trains");
      const firstSt = svg.querySelector(".st"); svg.insertBefore(layer, firstSt);
      const trains = $$("path.ln", svg).map((pth) => {
        const tok = pth.getAttribute("d").match(/[MHL]|-?[\d.]+/g); const pts = []; let i = 0, cx = 0, cy = 0;
        while (i < tok.length) { const c = tok[i++]; if (c === "M" || c === "L") { cx = +tok[i++]; cy = +tok[i++]; } else if (c === "H") { cx = +tok[i++]; } pts.push([cx, cy]); }
        const segs = []; let L = 0;
        for (let k = 1; k < pts.length; k++) { const [x1, y1] = pts[k - 1], [x2, y2] = pts[k]; const l = Math.hypot(x2 - x1, y2 - y1); if (l > 0) { segs.push({ x1, y1, x2, y2, l, s: L, a: Math.atan2(y2 - y1, x2 - x1) }); L += l; } }
        const type = pth.dataset.line, color = getComputedStyle(pth).stroke;
        const stX = $$(`.st[data-type="${type}"]`, svg).map((s) => +s.dataset.x);
        const g2 = document.createElementNS(NS, "g");
        g2.innerHTML = `<rect x="-17" y="-6.5" width="34" height="13" rx="6.5" fill="${color}"/><rect x="-11" y="-2.5" width="5" height="4" rx="1" fill="#fff" opacity=".9"/><rect x="-3" y="-2.5" width="5" height="4" rx="1" fill="#fff" opacity=".9"/><rect x="5" y="-2.5" width="5" height="4" rx="1" fill="#fff" opacity=".9"/>`;
        layer.appendChild(g2);
        return { g: g2, segs, L, s: rand(0, L), sp: rand(55, 85), lane: pth.closest("g.lane"), stX };
      });
      let last = performance.now();
      const loop = (now) => {
        if (!svg.isConnected) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        trains.forEach((t) => {
          let s = t.s % t.L, seg = t.segs.find((q) => s >= q.s && s < q.s + q.l) || t.segs[t.segs.length - 1];
          const k = (s - seg.s) / seg.l, x = seg.x1 + (seg.x2 - seg.x1) * k, y = seg.y1 + (seg.y2 - seg.y1) * k;
          const near = t.stX.some((sx) => Math.abs(sx - x) < 16 && Math.abs(seg.a) < 0.01);
          t.s += t.sp * dt * (near ? 0.18 : 1) * speedMul * (fxOn() ? 1 : 0);
          t.g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(seg.a * 57.3).toFixed(1)})`);
          t.g.style.opacity = t.lane?.classList.contains("dim") ? 0.08 : 1;
        });
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    // 时刻表翻牌
    function flap(el) {
      el.dataset.kitFlap = 1; if (!fxOn()) return;
      const target = el.textContent, pool = "0123456789";
      let n = 0;
      const delay = $$(".board-date").indexOf(el) * 60;
      setTimeout(() => {
        const iv = setInterval(() => {
          n++;
          el.textContent = [...target].map((ch, i) => (/\d/.test(ch) && n < 6 + i ? pick(pool) : ch)).join("");
          if (n % 2) A.play("flap");
          if (n > 6 + target.length) { clearInterval(iv); el.textContent = target; }
        }, 45);
      }, delay);
    }
    SIG.scan = () => {
      const svg = $("svg.map"); if (svg && !svg.dataset.kitTrains) initTrains(svg);
      $$(".board-date").forEach((el) => { if (!el.dataset.kitFlap) flap(el); });
    };
  }

  /* ==========================================================================
     启动
     ========================================================================== */
  window.FXKIT = { burst, toast, startSaver, intro, setSfx, setAmb, setFx, audio: A };
  scan();
  SIG.ambient?.();
  intro(false);
})();
