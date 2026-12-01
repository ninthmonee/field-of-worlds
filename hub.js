/* ==========================================================================
   风格总览（入口页）
   ========================================================================== */
(function () {
  "use strict";
  const SW = window.STYLE_SWITCHER;
  const NAME = (window.SITE_BASE && window.SITE_BASE.name) || "我的网站";
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } },
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const last = store.get("site-style", "");

  document.querySelector(".site").textContent = NAME;
  document.title = `${NAME}：选择一个世界`;

  const light = new Set(["field", "metro", "klein", "taiji", "mobius", "penrose", "dream", "kunpeng", "ouroboros", "recurrence"]);
  const slice = (s, i) => `
    <a class="slice ${light.has(s.id) ? "light" : ""}" href="${s.folder}/index.html" data-sw="${s.id}" style="--a:${s.accent};--fg:${s.fg};--btn:${light.has(s.id) ? "#fff" : s.bg}">
      <span class="slice-art" aria-hidden="true">${SW.art(s.id)}</span>
      ${s.id === last ? `<span class="slice-last">上次使用</span>` : ""}
      <span class="slice-body">
        <span class="slice-num">${String(i + 1).padStart(2, "0")}</span>
        <span class="slice-en">${esc(s.en)}</span>
        <span class="slice-name" style="font-family:${s.font};font-weight:${s.weight}">${esc(s.name)}</span>
        <span class="slice-desc">${esc(s.desc)}</span>
        <span class="slice-go">进入${esc(s.name)}</span>
      </span>
    </a>`;
  document.querySelectorAll(".slices").forEach((box) => {
    const grp = box.dataset.group;
    box.innerHTML = SW.STYLES.map((s, i) => ((s.group || "base") === grp ? slice(s, i) : "")).join("");
  });
  document.querySelector(".hub").addEventListener("click", (e) => {
    const a = e.target.closest("[data-sw]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); SW.go(a.dataset.sw, a);
  });
  addEventListener("keydown", (e) => {
    if (/^[1-9]$/.test(e.key) && !e.altKey && !e.metaKey && !e.ctrlKey) {
      const s = SW.STYLES[Number(e.key) - 1]; if (!s) return;
      SW.go(s.id, document.querySelector(`[data-sw="${s.id}"]`));
    }
  });

  // 上次使用
  const resume = document.querySelector(".resume");
  const lastStyle = SW.STYLES.find((s) => s.id === last);
  if (lastStyle) {
    resume.hidden = false;
    resume.innerHTML = `<span>上次使用：${esc(lastStyle.name)}</span><button type="button">继续使用</button>`;
    resume.querySelector("button").addEventListener("click", (e) => SW.go(lastStyle.id, e.currentTarget));
  }

  // 自动进入
  const auto = document.getElementById("auto");
  auto.checked = store.get("site-auto", "0") === "1";
  auto.addEventListener("change", () => store.set("site-auto", auto.checked ? "1" : "0"));
  if (auto.checked && lastStyle && !/[?&]stay/.test(location.search)) setTimeout(() => SW.go(lastStyle.id, null), 250);
})();
