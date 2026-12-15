// /login?role=customer|employee (Lovable login.$role.tsx).
// Demo accounts: this is a fictional bank with invented data, so the demo logins are shown on purpose for the class demo.
// An account appears in the box once its password is filled in below. Click one to fill the form.
const GHAF_DEMO = {
  employee: [
    { email: "staffuser@ghafbank.com", role: "staff", password: "" }, // password to confirm: "staff" was rejected
    { email: "decision@ghafbank.com", role: "decision_owner", password: "decision_owner" },
  ],
  customer: [
    { email: "customer@ghafbank.com", role: "customer", password: "customer" },
  ],
};
(function () {
  const { h, icon, I, DB } = window.Ghaf;
  const G = window.Ghaf;
  const role = new URLSearchParams(location.search).get("role");
  if (role !== "customer" && role !== "employee") { location.replace("customer.html"); return; }
  const wanted = role === "customer" ? ["customer"] : ["staff", "decision_owner"];
  const target = role === "customer" ? "account.html" : "staff.html";

  G.header({ actions: (l) => [G.hbtn({ href: "./", label: I.ui[l].home, iconName: "home" })] });

  // Already signed in with the right role: go straight on.
  DB.me().then((me) => { if (me.roles.some((r) => wanted.includes(r))) location.replace(target); });

  const state = { email: "", pw: "", show: false, err: false, badEmail: false, busy: false };
  // The demo box: each row fills the form when clicked.
  function demoBox(a, p) {
    const list = (GHAF_DEMO[role] || []).filter((d) => d.email && d.password);
    if (!list.length) return null;
    return h("div", { class: "demo-box" },
      h("p", { class: "demo-title" }, a.demo),
      h("ul", {}, list.map((d) => h("li", {}, h("button", { type: "button", class: "demo-row", "aria-label": `${a.demo}: ${d.email}`,
        onclick: () => { state.email = d.email; state.pw = d.password; state.err = false; state.badEmail = false; draw(); document.querySelector("form.auth button[type=submit]")?.focus(); } },
        h("span", { class: "mono", dir: "ltr" }, d.email),
        h("span", { class: "dim" }, ` · ${p.demoRoles[d.role]} · ${a.password.toLowerCase()}: `),
        h("span", { class: "mono", dir: "ltr" }, d.password))))));
  }
  function draw() {
    const a = I.appText[G.lang], p = I.page[G.lang];
    const email = h("input", { id: "em", class: "in", type: "email", dir: "ltr", autocomplete: "username", value: state.email,
      "aria-invalid": state.badEmail ? "true" : null, "aria-describedby": state.badEmail ? "em-err" : null,
      oninput: (e) => { state.email = e.target.value; if (state.badEmail) { state.badEmail = false; e.target.removeAttribute("aria-invalid"); document.getElementById("em-err")?.remove(); } } });
    const pw = h("input", { id: "pw", class: "in", type: state.show ? "text" : "password", dir: "ltr", autocomplete: "current-password", value: state.pw,
      oninput: (e) => { state.pw = e.target.value; } });
    const toggle = h("button", { type: "button", class: "pw-toggle", "aria-label": state.show ? p.hidePw : p.showPw, "aria-pressed": state.show ? "true" : "false",
      onclick: () => { state.show = !state.show; pw.type = state.show ? "text" : "password"; toggle.textContent = state.show ? p.hide : p.show;
        toggle.setAttribute("aria-label", state.show ? p.hidePw : p.showPw); toggle.setAttribute("aria-pressed", state.show ? "true" : "false"); pw.focus(); } },
      state.show ? p.hide : p.show);
    const btn = h("button", { type: "submit", class: "btn btn-primary", style: "width:100%", disabled: state.busy, "aria-busy": state.busy ? "true" : null },
      state.busy ? [h("span", { class: "spin", "aria-hidden": "true" }), p.signingIn] : a.login);
    const form = h("form", { class: `card auth${state.drawn ? "" : " rise"}`, novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      state.err = false;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email.trim())) { state.badEmail = true; draw(); document.getElementById("em").focus(); return; }
      state.badEmail = false; state.busy = true; draw();
      try {
        await DB.signIn(state.email.trim(), state.pw, wanted);
        location.href = target;
      } catch {
        state.busy = false; state.err = true; state.pw = ""; draw();
        document.getElementById("pw").focus();
      }
    } },
      h("a", { class: "back-link", href: role === "customer" ? "customer.html" : "./" }, icon("back"), a.back),
      h("div", { style: "display:grid;gap:.35rem" },
        h("h1", { class: "h1", style: "font-size:1.7rem" }, role === "customer" ? a.loginTitleC : a.loginTitleE),
        h("p", { class: "dim small" }, role === "customer" ? p.loginSubC : p.loginSubE)),
      demoBox(a, p),
      h("div", { class: "field" }, h("label", { for: "em" }, a.email), email,
        state.badEmail ? h("p", { id: "em-err", class: "err", role: "alert" }, p.badEmail) : null),
      h("div", { class: "field" }, h("label", { for: "pw" }, a.password), h("div", { class: "pw-wrap" }, pw, toggle)),
      state.err ? h("p", { class: "err", role: "alert" }, a.badLogin) : null,
      btn,
      role === "customer" ? h("p", { class: "foot" }, `${p.newHere} `, h("a", { class: "link", href: "check.html" }, p.startCheck)) : null);
    document.getElementById("main").replaceChildren(h("div", { class: "center-page" }, form));
    state.drawn = true; // the entrance plays once, not on every redraw
  }
  draw();
  document.getElementById("em").focus();
  G.onLang(draw);
})();
