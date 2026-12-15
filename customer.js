// /customer: "How can Ghaf Bank help?" Sign in, or start the pre-check (Lovable customer.tsx).
(async function () {
  const { h, icon, I, DB } = window.Ghaf;
  const G = window.Ghaf;
  const me = await DB.me();
  if (me.role === "customer") { location.replace("account.html"); return; }

  G.header({ actions: (l) => [G.hbtn({ href: "./", label: I.ui[l].home, iconName: "home" })] });

  function draw() {
    const p = I.page[G.lang];
    const card = (iconName, title, text, bullets, btn, d) => h("section", { class: "card choice rise", style: `--d:${d}ms` },
      h("span", { class: "tile" }, icon(iconName)),
      h("h2", {}, title), h("p", { class: "dim" }, text),
      h("ul", { class: "dot-list" }, bullets.map((b) => h("li", {}, b))), btn);
    document.getElementById("main").replaceChildren(h("div", { class: "page narrow", style: "min-height:calc(100vh - 140px);align-content:center" },
      h("div", { class: "rise", style: "text-align:center;display:grid;gap:.6rem" },
        h("p", { class: "eyebrow" }, p.forBusinesses),
        h("h1", { class: "h1" }, p.howHelp)),
      h("div", { class: "choice-grid" },
        card("user", p.custTitle, p.custText, p.custBullets, h("a", { class: "btn btn-primary", href: "login.html?role=customer" }, p.signIn), 80),
        card("plus", p.newTitle, p.newText, p.newBullets, h("a", { class: "btn btn-primary", href: "check.html" }, p.startCheck, h("span", { class: "arrow", "aria-hidden": "true" }, "→")), 160)),
      h("p", { class: "dim small rise", style: "text-align:center;--d:240ms" }, p.nothingDecided),
      h("p", { class: "small rise", style: "text-align:center;--d:300ms" }, h("a", { class: "link", href: "login.html?role=employee" }, I.appText[G.lang].employee))));
  }
  draw();
  G.onLang(draw);
})();
