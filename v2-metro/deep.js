/* ==========================================================================
   线路图 · 深化动效
   列车穿过转场 / 线路光流与夜间霓虹 / 3D 沙盘 / 小地图 /
   线路页随滚动开车 / 车门显示屏到站动画 / 翻牌标题 / 右侧迷你线路进度
   不需要改动这个文件。
   ========================================================================== */
(function () {
  "use strict";
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const fx = () => !reduce && root.dataset.kitfx !== "off";
  const audio = () => (window.FXKIT && window.FXKIT.audio) || null;
  const tone = (...a) => audio()?.tone(...a);
  const noise = (...a) => audio()?.noise(...a);
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } } };

  const CSS = `
  /* 列车穿过 */
  .mt-wipe{position:fixed;inset:0;z-index:2147482500;pointer-events:none;overflow:hidden}
  .mt-car{position:absolute;top:0;bottom:0;left:0;display:flex;width:360vw;transform:translateX(100vw);will-change:transform}
  .mt-wipe.go .mt-car{animation:mt-run 1.05s cubic-bezier(.55,.05,.45,.95) forwards}
  @keyframes mt-run{to{transform:translateX(-360vw)}}
  .mt-carr{position:relative;flex:none;width:118vw;height:100%;margin-right:1.2vw;background:var(--tc);overflow:hidden}
  .mt-carr::before{content:"";position:absolute;left:0;right:0;top:8%;height:3%;background:rgba(255,255,255,.9)}
  .mt-carr::after{content:"";position:absolute;left:0;right:0;bottom:0;height:9%;background:#1A2030}
  .mt-carr:first-child{border-radius:32vh 0 0 32vh}
  .mt-body{position:absolute;left:3%;right:3%;top:14%;bottom:12%;display:flex;align-items:flex-start;gap:2vw}
  .mt-w{flex:1;height:52%;margin-top:3%;border-radius:1.4vh;background:linear-gradient(115deg,#1B2540 0%,#2D3D63 40%,#7F95C4 46%,#2D3D63 52%,#141B30 100%);box-shadow:inset 0 0 0 .6vh rgba(0,0,0,.25)}
  .mt-door{flex:none;position:relative;width:11vw;height:100%;background:rgba(255,255,255,.12);border:.4vh solid rgba(0,0,0,.18);border-radius:1vh}
  .mt-door::before,.mt-door::after{content:"";position:absolute;top:7%;height:40%;width:38%;border-radius:.8vh;background:linear-gradient(115deg,#1B2540,#3A4C76 45%,#8DA2CF 50%,#2D3D63 56%,#141B30)}
  .mt-door::before{left:7%}.mt-door::after{right:7%}
  .mt-head{position:absolute;left:3vh;top:56%;width:5vh;height:5vh;border-radius:50%;background:#FFF6D0;box-shadow:0 0 6vh 2vh rgba(255,240,180,.7)}
  .mt-num{position:absolute;right:6%;top:58%;font:800 9vh/1 "JetBrains Mono","Noto Sans SC",monospace;color:rgba(255,255,255,.92)}
  .mt-blur{position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0 3vh,rgba(255,255,255,.06) 3vh 3.2vh);mix-blend-mode:overlay}
  /* 线路光流与夜间霓虹 */
  .map .mt-flow{fill:none;stroke:#fff;stroke-width:2.4;stroke-linecap:round;stroke-dasharray:1 22;opacity:.65;animation:mt-flow 1.6s linear infinite;pointer-events:none}
  @keyframes mt-flow{to{stroke-dashoffset:-23}}
  [data-theme=night] .map .ln{filter:drop-shadow(0 0 5px var(--c)) drop-shadow(0 0 14px var(--c))}
  [data-theme=night] .map .mt-flow{opacity:.9}
  /* 3D 沙盘 */
  .map-shell{transition:background-color .6s}
  .map-shell .map{transition:transform 1s cubic-bezier(.2,.7,.2,1),filter 1s}
  .map-shell.mt-iso{background:radial-gradient(120% 90% at 50% 30%,var(--panel),var(--bg))}
  .map-shell.mt-iso .map-scroll{perspective:1600px;overflow-y:visible}
  .map-shell.mt-iso .map{transform:rotateX(54deg) rotateZ(-10deg) scale(.92) translateY(-40px);transform-origin:50% 50%;filter:drop-shadow(0 26px 14px rgba(16,24,43,.28))}
  [data-theme=night] .map-shell.mt-iso .map{filter:drop-shadow(0 26px 18px rgba(0,0,0,.6))}
  .map-shell.mt-iso .card{display:none}
  .map-shell.mt-iso .grid-line{opacity:.25}
  .mt-iso-btn[aria-pressed=true]{background:var(--ink)!important;color:var(--bg)!important;border-color:var(--ink)!important}
  /* 小地图 */
  .mt-mini{position:absolute;right:var(--gut);bottom:12px;z-index:4;width:220px;height:74px;border:1px solid var(--rule);border-radius:8px;background:color-mix(in srgb,var(--panel) 88%,transparent);backdrop-filter:blur(6px);overflow:hidden;cursor:pointer}
  .mt-mini svg{pointer-events:none;position:absolute;inset:4px;width:calc(100% - 8px);height:calc(100% - 8px)}
  .mt-mini svg text,.mt-mini svg .here,.mt-mini svg .grid-line,.mt-mini svg .axis{display:none}
  .mt-mini svg .ln{stroke-width:14}
  .mt-mini svg .st .dot{r:14}
  .mt-view{position:absolute;top:2px;bottom:2px;border:2px solid var(--sign);border-radius:5px;background:color-mix(in srgb,var(--sign) 14%,transparent);pointer-events:none;transition:left .1s}
  .mt-mini-label{position:absolute;left:8px;top:4px;font:600 10px/1 "Noto Sans SC",sans-serif;color:var(--ink-3)}
  /* 线路页随滚动开车 */
  .strip{position:relative}
  .mt-strain{position:absolute;z-index:2;left:113px;top:0;width:38px;height:60px;margin-left:0;pointer-events:none;will-change:transform}
  .mt-strain i{position:absolute;inset:0;border-radius:19px;background:var(--c,var(--ink));box-shadow:0 6px 18px -4px color-mix(in srgb,var(--c,var(--ink)) 60%,transparent)}
  .mt-strain i::before{content:"";position:absolute;left:8px;right:8px;top:10px;height:13px;border-radius:4px;background:rgba(255,255,255,.88)}
  .mt-strain i::after{content:"";position:absolute;left:8px;right:8px;top:30px;height:13px;border-radius:4px;background:rgba(255,255,255,.6)}
  .mt-strain b{position:absolute;left:50%;top:-8px;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:#FFF6D0;box-shadow:0 0 14px 6px rgba(255,240,180,.7)}
  .strip li .strip-dot{transition:background-color .3s,box-shadow .3s,transform .3s}
  .strip li.mt-here .strip-dot{background:var(--c);transform:scale(1.15);box-shadow:0 0 0 8px color-mix(in srgb,var(--c) 22%,transparent)}
  .strip li.mt-here h2{color:var(--c)}
  .strip li.mt-here .strip-date{color:var(--ink)}
  @media (max-width:760px){.mt-strain{left:0;width:36px}}
  /* 车门显示屏到站 */
  .door-track{position:relative}
  .mt-dtrain{position:absolute;top:2px;z-index:3;width:46px;height:24px;margin-left:-23px;border-radius:12px;background:var(--c);box-shadow:0 0 0 3px var(--ink),0 0 18px 2px color-mix(in srgb,var(--c) 70%,transparent);pointer-events:none}
  .mt-dtrain::before{content:"";position:absolute;left:8px;right:8px;top:6px;height:8px;border-radius:3px;background:rgba(255,255,255,.9)}
  .door-st.now i{animation:none}
  .door-st.now.mt-arrived i{animation:mt-arrive 1.6s ease-out 1}
  @keyframes mt-arrive{0%{box-shadow:0 0 0 0 var(--sign)}40%{box-shadow:0 0 0 14px color-mix(in srgb,var(--sign) 40%,transparent)}100%{box-shadow:0 0 0 5px color-mix(in srgb,var(--sign) 35%,transparent)}}
  .door-track.mt-anim::after{transition:width 1.3s cubic-bezier(.15,.6,.25,1)}
  /* 翻牌标题 */
  .mt-flap{display:inline-block;min-width:.6em}
  .mt-flap.on{animation:mt-flip .07s steps(2) infinite}
  @keyframes mt-flip{50%{transform:scaleY(.82)}}
  /* 右侧迷你线路进度 */
  .mt-rail{position:fixed;right:16px;top:50%;z-index:40;height:42vh;width:30px;transform:translateY(-50%);pointer-events:none}
  .mt-rail::before{content:"";position:absolute;left:13px;top:0;bottom:0;width:4px;border-radius:2px;background:var(--rule)}
  .mt-rail-fill{position:absolute;left:13px;top:0;width:4px;border-radius:2px;background:var(--l1)}
  .mt-rail i{position:absolute;left:9px;width:12px;height:12px;margin-top:-6px;border-radius:50%;background:var(--panel);border:3px solid var(--l1)}
  .mt-rail-train{position:absolute;left:6px;width:18px;height:30px;margin-top:-15px;border-radius:9px;background:var(--l1);box-shadow:0 0 0 2px var(--bg)}
  .mt-rail-train::before{content:"";position:absolute;left:4px;right:4px;top:5px;height:7px;border-radius:2px;background:rgba(255,255,255,.9)}
  .mt-rail-tag{position:absolute;right:30px;margin-top:-11px;white-space:nowrap;padding:3px 8px;border-radius:4px;background:var(--sign);color:#10182B;font:700 11px/16px "Noto Sans SC",sans-serif}
  @media (max-width:900px){.mt-rail{display:none}}
  @media (max-width:760px){.mt-mini{display:none}}
  @media (prefers-reduced-motion:reduce){.map .mt-flow,.mt-flap.on{animation:none}}
  `;
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  /* ==========================================================================
     1. 列车穿过转场
     ========================================================================== */
  let running = false;
  const LINE_NO = { project: 1, article: 2, video: 3, blog: 4 };
  function trainWipe(href, from) {
    if (running) return;
    running = true;
    const typed = from && from.closest("[data-type]");
    const type = typed ? typed.dataset.type : (href.match(/^#\/(projects|articles|videos|blog)/) || [])[1];
    const tmap = { projects: "project", articles: "article", videos: "video", blog: "blog" };
    const t = LINE_NO[type] ? type : tmap[type] || "project";
    const color = getComputedStyle(root).getPropertyValue({ project: "--l1", article: "--l2", video: "--l3", blog: "--l4" }[t]).trim() || "#E5432D";
    const el = document.createElement("div"); el.className = "mt-wipe"; el.setAttribute("aria-hidden", "true");
    const W = '<span class="mt-w"></span>', D = '<span class="mt-door"></span>';
    const carr = (i) => `<div class="mt-carr">${i === 0 ? '<span class="mt-head"></span>' : ""}<div class="mt-body">${W}${D}${W}${W}${D}${W}</div>${i === 0 ? `<span class="mt-num">${LINE_NO[t]}</span>` : ""}<span class="mt-blur"></span></div>`;
    el.innerHTML = `<div class="mt-car" style="--tc:${color}">${[0, 1, 2].map(carr).join("")}</div>`;
    document.body.appendChild(el);
    noise(0.9, 0.03, 160, 0.7, "lowpass", 420);
    tone(523.3, 0.5, "triangle", 0.03); tone(659.3, 0.6, "triangle", 0.03, 0, 0.12);
    requestAnimationFrame(() => el.classList.add("go"));
    setTimeout(() => { location.hash = href; }, 440);
    setTimeout(() => { el.remove(); running = false; }, 1120);
  }
  let downX = 0, downY = 0;
  document.addEventListener("pointerdown", (e) => { downX = e.clientX; downY = e.clientY; }, true);
  document.addEventListener("click", (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return; // 拖动地图后松手，不算点击
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const a = e.target.closest("a");
    if (!a) return;
    const href = a.getAttribute("href") || a.getAttribute("xlink:href") || "";
    if (!href.startsWith("#/") || href === location.hash || !fx()) return;
    if (a.closest(".map-scroll") && a.closest(".map-scroll").classList.contains("dragging")) return;
    e.preventDefault();
    trainWipe(href, a);
  }, true);

  /* ==========================================================================
     2. 线路图：光流、3D 沙盘、小地图
     ========================================================================== */
  function enhanceMap(svg) {
    svg.dataset.mtDone = 1;
    // 光流：每条线路叠一层流动的白色虚线
    $$("path.ln", svg).forEach((p) => {
      const f = p.cloneNode(); f.removeAttribute("pathLength"); f.removeAttribute("style"); f.setAttribute("class", "mt-flow");
      f.style.animationDelay = `${Math.random() * -1.6}s`;
      p.after(f);
    });
    const shell = svg.closest(".map-shell"), scroller = svg.closest(".map-scroll");
    if (!shell || !scroller) return;
    // 3D 按钮
    const nav = $(".map-nav", shell);
    if (nav && !$(".mt-iso-btn", nav)) {
      const b = document.createElement("button"); b.type = "button"; b.className = "mt-iso-btn"; b.textContent = "3D 沙盘";
      const on = store.get("mt-iso", "0") === "1";
      b.setAttribute("aria-pressed", on); shell.classList.toggle("mt-iso", on);
      b.addEventListener("click", () => { const v = !shell.classList.contains("mt-iso"); shell.classList.toggle("mt-iso", v); b.setAttribute("aria-pressed", v); store.set("mt-iso", v ? "1" : "0"); tone(v ? 520 : 390, 0.25, "triangle", 0.04); tone(v ? 780 : 260, 0.3, "triangle", 0.04, 0, 0.12); });
      nav.prepend(b);
    } else if (nav) shell.classList.toggle("mt-iso", store.get("mt-iso", "0") === "1");
    // 小地图
    $(".mt-mini", shell)?.remove();
    const mini = document.createElement("div"); mini.className = "mt-mini"; mini.setAttribute("aria-hidden", "true");
    const clone = svg.cloneNode(true);
    clone.removeAttribute("width"); clone.removeAttribute("height"); clone.removeAttribute("class"); clone.classList.add("map");
    clone.setAttribute("preserveAspectRatio", "none");
    clone.querySelectorAll(".kit-trains, .mt-flow").forEach((n) => n.remove());
    mini.appendChild(clone);
    mini.insertAdjacentHTML("beforeend", `<span class="mt-mini-label">全图</span><span class="mt-view"></span>`);
    shell.appendChild(mini);
    const view = $(".mt-view", mini);
    const sync = () => { const W = scroller.scrollWidth || 1; view.style.left = `${(scroller.scrollLeft / W) * 100}%`; view.style.width = `${Math.min(100, (scroller.clientWidth / W) * 100)}%`; };
    scroller.addEventListener("scroll", sync, { passive: true }); addEventListener("resize", sync); sync();
    const jump = (e) => { const r = mini.getBoundingClientRect(); const k = (e.clientX - r.left) / r.width; scroller.scrollTo({ left: k * scroller.scrollWidth - scroller.clientWidth / 2, behavior: reduce ? "auto" : "smooth" }); };
    mini.addEventListener("click", jump);
  }

  /* ==========================================================================
     3. 线路页：随滚动开车，开到哪站亮哪站
     ========================================================================== */
  function enhanceStrip(ol) {
    ol.dataset.mtDone = 1;
    const train = document.createElement("span"); train.className = "mt-strain"; train.setAttribute("aria-hidden", "true"); train.innerHTML = "<i></i><b></b>";
    ol.appendChild(train);
    let last = null;
    const update = () => {
      if (!ol.isConnected) { removeEventListener("scroll", update); return; }
      const lis = $$(":scope > li", ol); if (!lis.length) return;
      const r = ol.getBoundingClientRect();
      const first = lis[0].querySelector(".strip-dot").getBoundingClientRect(), lastDot = lis[lis.length - 1].querySelector(".strip-dot").getBoundingClientRect();
      const y0 = first.top + first.height / 2 - r.top, y1 = lastDot.top + lastDot.height / 2 - r.top;
      const target = innerHeight * 0.45 - r.top;
      const y = Math.max(y0, Math.min(y1, target));
      train.style.transform = `translateY(${(y - 30).toFixed(1)}px)`;
      let best = null, bd = 1e9;
      lis.forEach((li) => { const d = li.querySelector(".strip-dot").getBoundingClientRect(); const c = d.top + d.height / 2 - r.top; const dd = Math.abs(c - y); if (dd < bd) { bd = dd; best = li; } });
      const here = bd < 46 ? best : null;
      if (here !== last) {
        lis.forEach((li) => li.classList.toggle("mt-here", li === here));
        if (here) { tone(988, 0.18, "triangle", 0.03); tone(784, 0.28, "triangle", 0.03, 0, 0.12); }
        last = here;
      }
    };
    addEventListener("scroll", update, { passive: true }); addEventListener("resize", update);
    requestAnimationFrame(update);
  }

  /* ==========================================================================
     4. 详情页：车门显示屏上，列车从上一站开进本站
     ========================================================================== */
  function enhanceDoor(track) {
    track.dataset.mtDone = 1;
    const now = $(".door-st.now", track); if (!now) return;
    const cells = $$(".door-st", track), i = cells.indexOf(now);
    const prev = cells[i - 1];
    const tr = track.getBoundingClientRect();
    const center = (el) => { const r = el.querySelector("i").getBoundingClientRect(); return r.left + r.width / 2 - tr.left; };
    const xEnd = center(now), xStart = prev && prev.getBoundingClientRect().width ? center(prev) : 0;
    const passedEnd = getComputedStyle(track).getPropertyValue("--passed");
    const t = document.createElement("span"); t.className = "mt-dtrain"; t.setAttribute("aria-hidden", "true");
    track.appendChild(t);
    if (!fx()) { t.style.left = xEnd + "px"; now.classList.add("mt-arrived"); return; }
    t.style.left = xStart + "px";
    track.style.setProperty("--passed", `${xStart}px`);
    track.classList.add("mt-anim");
    t.animate([{ left: xStart + "px" }, { left: xEnd + "px" }], { duration: 1300, easing: "cubic-bezier(.15,.6,.25,1)", fill: "forwards" });
    requestAnimationFrame(() => track.style.setProperty("--passed", passedEnd || `${xEnd}px`));
    noise(1.0, 0.025, 160, 0.7, "lowpass", 90);
    setTimeout(() => { now.classList.add("mt-arrived"); tone(659.3, 0.6, "triangle", 0.04); tone(523.3, 0.7, "triangle", 0.04, 0, 0.22); }, 1250);
  }

  /* ==========================================================================
     5. 首页标题：翻牌
     ========================================================================== */
  const POOL = "的一是在不了有和人这中大为上个国我以要他时来用们生到作地于出就分对成会可主发年动同工也能下过子说产种面而方后多定行学法所民得经十三之进着等部度家电力里如水化高自二理起小物现实加量都两体制机当使点从业本去把性好应开它合还因由其些然前外天政四日那社义事平形相全表间样与关各重新线内数正心反你明看原又么利比或但质气第向道命此变条只没结解问意建月公无系军很情者最立代想已通并提直题党程展五果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处府";
  function enhanceHeadline(h) {
    h.dataset.mtDone = 1;
    if (!fx()) return;
    const text = h.textContent;
    h.innerHTML = [...text].map((ch) => `<span class="mt-flap">${ch === " " ? "&nbsp;" : ch}</span>`).join("");
    const spans = $$(".mt-flap", h);
    spans.forEach((sp, i) => {
      const final = sp.textContent; let n = 0; const max = 5 + i * 1.4;
      sp.classList.add("on");
      const iv = setInterval(() => {
        n++;
        if (n >= max) { clearInterval(iv); sp.textContent = final; sp.classList.remove("on"); return; }
        sp.textContent = /[，。,.]/.test(final) ? final : POOL[Math.floor(Math.random() * POOL.length)];
        if (n % 3 === 0) noise(0.012, 0.012, 2400, 2, "bandpass");
      }, 55);
    });
    setTimeout(() => { h.textContent = text; }, 120 + spans.length * 1.4 * 55 + 400);
  }

  /* ==========================================================================
     6. 右侧迷你线路：滚动进度
     ========================================================================== */
  const rail = document.createElement("div"); rail.className = "mt-rail"; rail.setAttribute("aria-hidden", "true");
  rail.innerHTML = `<span class="mt-rail-fill"></span>${[0, 25, 50, 75, 100].map((p) => `<i style="top:${p}%"></i>`).join("")}<span class="mt-rail-train"></span><span class="mt-rail-tag">你在这里</span>`;
  document.body.appendChild(rail);
  const railTrain = $(".mt-rail-train", rail), railFill = $(".mt-rail-fill", rail), railTag = $(".mt-rail-tag", rail);
  function railUpdate() {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    const pc = (p * 100).toFixed(2) + "%";
    railTrain.style.top = pc; railFill.style.height = pc; railTag.style.top = pc;
    rail.style.opacity = max > 200 ? 1 : 0;
  }
  addEventListener("scroll", railUpdate, { passive: true }); addEventListener("resize", railUpdate);

  /* ==========================================================================
     扫描：页面是单页应用，内容会重绘
     ========================================================================== */
  function scan() {
    const svg = $("svg.map"); if (svg && !svg.dataset.mtDone) enhanceMap(svg);
    $$("ol.strip").forEach((ol) => { if (!ol.dataset.mtDone) enhanceStrip(ol); });
    $$(".door-track").forEach((t) => { if (!t.dataset.mtDone) enhanceDoor(t); });
    const h = $(".intro h1"); if (h && !h.dataset.mtDone) enhanceHeadline(h);
    railUpdate();
  }
  let t = 0;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 30); }).observe(document.getElementById("main") || document.body, { childList: true, subtree: true });
  scan();
})();
