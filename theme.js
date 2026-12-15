// Light / dark mode for every page (landing, customer and staff). The choice is kept in localStorage under
// "ghaf-theme" and applied before the page paints (a one-line script in each <head>), so there is no flash.
// Switching plays a circular reveal from the toggle where the browser supports View Transitions,
// and is instant when the visitor prefers reduced motion.
window.GhafTheme = (function () {
  const KEY = "ghaf-theme";
  const root = document.documentElement;
  const get = () => (root.dataset.theme === "light" ? "light" : "dark");
  const LABEL = { en: "Dark mode", ar: "الوضع الداكن" };
  const MLABEL = { en: "Reduce motion", ar: "تقليل الحركة" };
  const MKEY = "ghaf-motion";
  const buttons = new Set();
  const mbuttons = new Set();
  // Reduced motion: the visitor's own choice on the site (remembered for customers and staff), or the system setting.
  const systemReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => root.dataset.motion === "reduce" || systemReduce.matches;
  const sun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
  const moon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';

  function paint(t) {
    root.dataset.theme = t;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "light" ? "#f6f2e8" : "#0b1612");
    for (const b of [...buttons]) {
      if (!b.isConnected) { buttons.delete(b); continue; } // headers are redrawn on a language change
      b.setAttribute("aria-checked", t === "dark" ? "true" : "false");
    }
    window.dispatchEvent(new CustomEvent("ghaf:theme", { detail: t }));
  }
  function set(t, from) {
    if (t === get()) return;
    try { localStorage.setItem(KEY, t); } catch { /* private mode: still switch for this page */ }
    if (!document.startViewTransition || reduced() || !from) { paint(t); return; }
    const r = from.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => paint(t));
    vt.ready.then(() => root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 560, easing: "cubic-bezier(0.77, 0, 0.175, 1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
  }
  // A liquid-glass switch: sun on one side, moon on the other, a glass knob that slides between them.
  function button(lang) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "theme-toggle";
    b.setAttribute("role", "switch");
    b.setAttribute("aria-checked", get() === "dark" ? "true" : "false");
    b.setAttribute("aria-label", LABEL[lang === "ar" ? "ar" : "en"]);
    b.innerHTML = `<span class="tt-glass" aria-hidden="true"></span><span class="tt-icon tt-sun">${sun}</span><span class="tt-icon tt-moon">${moon}</span><span class="tt-knob" aria-hidden="true"></span>`;
    b.addEventListener("click", () => set(get() === "dark" ? "light" : "dark", b));
    buttons.add(b);
    return b;
  }
  function relabel(lang) {
    for (const b of buttons) b.setAttribute("aria-label", LABEL[lang === "ar" ? "ar" : "en"]);
    for (const b of mbuttons) { b.setAttribute("aria-label", MLABEL[lang === "ar" ? "ar" : "en"]); b.title = MLABEL[lang === "ar" ? "ar" : "en"]; }
  }

  // ---- Reduce motion ----
  function paintMotion(on) {
    if (on) root.dataset.motion = "reduce"; else delete root.dataset.motion;
    for (const b of [...mbuttons]) {
      if (!b.isConnected) { mbuttons.delete(b); continue; }
      b.setAttribute("aria-checked", on ? "true" : "false");
    }
    window.dispatchEvent(new CustomEvent("ghaf:motion", { detail: reduced() }));
  }
  function setMotion(on) {
    try { if (on) localStorage.setItem(MKEY, "reduce"); else localStorage.removeItem(MKEY); } catch { /* still applies to this page */ }
    paintMotion(on);
  }
  // A round liquid-glass switch with a wave (motion on) that settles into a still line (motion reduced).
  function motionButton(lang) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "motion-toggle";
    b.setAttribute("role", "switch");
    const on = root.dataset.motion === "reduce";
    b.setAttribute("aria-checked", on ? "true" : "false");
    b.setAttribute("aria-label", MLABEL[lang === "ar" ? "ar" : "en"]);
    b.title = MLABEL[lang === "ar" ? "ar" : "en"];
    b.innerHTML = '<span class="tt-glass" aria-hidden="true"></span><svg class="mt-icon" viewBox="0 0 24 24" aria-hidden="true"><path class="mt-wave" d="M3 12c2.2-4 4.4-4 6.6 0s4.4 4 6.6 0 3.3-4 4.8-2"/><path class="mt-line" d="M3 12h18"/></svg>';
    b.addEventListener("click", () => setMotion(root.dataset.motion !== "reduce"));
    mbuttons.add(b);
    return b;
  }
  systemReduce.addEventListener?.("change", () => window.dispatchEvent(new CustomEvent("ghaf:motion", { detail: reduced() })));
  // Another tab changed the mode: follow it.
  window.addEventListener("storage", (e) => {
    if (e.key === KEY && (e.newValue === "light" || e.newValue === "dark")) paint(e.newValue);
    if (e.key === MKEY) paintMotion(e.newValue === "reduce");
  });
  return { get, set, button, relabel, reduced, setMotion, motionButton };
})();
