// /account: a signed-in customer's own page (Lovable account.tsx): new forms, message a person, my requests and replies.
(async function () {
  const { h, I, DB } = window.Ghaf;
  const G = window.Ghaf;
  const me = await DB.me();
  if (me.role !== "customer") { location.replace("login.html?role=customer"); return; }
  G.setPrefill({ name: me.name, email: me.email });

  G.header({ actions: (l) => [
    G.hbtn({ onclick: () => G.openTalk(null), label: I.ui[l].talk, iconName: "msg", primary: true }),
    G.hbtn({ onclick: () => G.signOutTo("customer.html"), label: I.ui[l].logout, iconName: "logout" }),
  ] });

  const state = { tickets: null, error: false, drawn: false };
  async function load() {
    try { state.tickets = await DB.myTickets(); state.error = false; }
    catch (e) { if (e.status === 401) { location.replace("login.html?role=customer"); return; } state.error = true; }
    draw();
  }
  const tone = (s) => (s === "Open" ? "warn" : s === "In progress" ? "person" : s === "Resolved" ? "pass" : "muted");

  function draw() {
    const p = I.page[G.lang], u = I.ui[G.lang];
    const rise = (base, d) => ({ class: state.drawn ? base : `${base} rise`, style: `--d:${d}ms` });
    const action = (chip, title, text, btn, d) => h("section", { class: `card action${state.drawn ? "" : " rise"}`, style: `--d:${d}ms` },
      h("span", { class: "chip-src", dir: "auto" }, chip), h("h2", {}, title), h("p", {}, text), btn);
    const list = state.error ? h("p", { class: "list-msg err", role: "alert" }, p.loadFail)
      : !state.tickets ? h("p", { class: "list-msg", role: "status" }, u.loading)
      : !state.tickets.length ? h("p", { class: "list-msg" }, I.emptyText[L()].requests)
      : h("ul", { class: "req-list" }, state.tickets.map((t) => h("li", {},
          h("div", { class: "req-row" },
            h("p", {}, h("b", { dir: "ltr", style: "margin-inline-end:.5rem" }, `#${t.id}`), t.question),
            h("span", { class: `st ${tone(t.status)}` }, I.tr(I.statusAr, t.status, G.lang))),
          h("div", { class: "reply-box" }, t.reply ? h("p", {}, h("b", {}, `${p.replyFrom}: `), t.reply) : h("p", { class: "dim" }, p.noReply)))));
    document.getElementById("main").replaceChildren(h("div", { class: "page" },
      h("div", rise("acc-head", 0),
        h("div", { style: "display:grid;gap:.4rem" }, h("p", { class: "eyebrow" }, p.myAccount), h("h1", { class: "h1" }, p.welcomeBack)),
        h("p", { class: "dim small" }, `${p.signedInAs} `, h("span", { dir: "ltr", class: "mono xs", style: "color:var(--sand);overflow-wrap:anywhere" }, me.email || ""))),
      h("div", { class: "action-grid" },
        action("Doc08 Q4.1 · KB12", p.anotherTitle, p.anotherText, h("a", { class: "btn btn-primary btn-sm", href: "check.html?mode=another" }, p.anotherBtn), 60),
        action("Doc07 §2.1 · §5", p.companyTitle, p.companyText, h("a", { class: "btn btn-primary btn-sm", href: "check.html?mode=company" }, p.companyBtn), 120),
        action(p.serviceChip, p.messageTitle, p.messageText, h("button", { type: "button", class: "btn btn-ghost btn-sm",
          onclick: () => G.openTalk({ answer: "", source: "", why: p.messageWhy, who: p.serviceChip }) }, u.talk), 180)),
      h("section", rise("card list-card", 240),
        h("div", { class: "list-head" }, h("h2", { class: "h2" }, p.myRequests),
          state.tickets && state.tickets.length ? h("span", { class: "count" }, String(state.tickets.length)) : null),
        list)));
    state.drawn = true;
  }
  draw();
  G.onLang(draw);
  document.addEventListener("ghaf:ticket", load);
  G.mountChat();
  load();
})();
