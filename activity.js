// Activity log (Lovable activity.tsx): decision owners only. The database lets only them read it,
// and nobody can change or delete a row.
(async function () {
  const { h, icon, I, DB } = window.Ghaf;
  const G = window.Ghaf;
  const me = await DB.me();
  const L = () => G.lang;
  const ROLE_LABEL = { visitor: { en: "Visitor", ar: "زائر" }, customer: { en: "Customer", ar: "عميل" }, staff: { en: "Staff", ar: "موظف" },
    decision_owner: { en: "Decision owner", ar: "صاحب القرار" }, "signed in": { en: "Signed in", ar: "مسجّل الدخول" } };
  const ACTION_LABEL = {
    precheck_result: { en: "Pre-check result", ar: "نتيجة التحقق المبدئي" }, chat_question: { en: "Chat question", ar: "سؤال في المحادثة" },
    ask_person: { en: "Asked for a person", ar: "طلب التحدث إلى موظف" }, open_result: { en: "Opened a result", ar: "فتح نتيجة" },
    filter: { en: "Filter", ar: "تصفية" }, ticket_status: { en: "Ticket status changed", ar: "تغيير حالة الطلب" },
    ticket_reply: { en: "Ticket reply", ar: "رد على الطلب" }, record_decision: { en: "Compliance decision recorded", ar: "تسجيل قرار الامتثال" },
    ai_draft_request: { en: "AI document request draft", ar: "مسودة طلب مستند بالذكاء الاصطناعي" },
    ai_switch: { en: "AI switched on or off", ar: "تشغيل الذكاء الاصطناعي أو إيقافه" },
  };
  const T = { en: { notAllowed: "Not allowed", back: "Back", loadError: "Could not load the data. Please reload the page." },
    ar: { notAllowed: "غير مسموح", back: "رجوع", loadError: "تعذّر تحميل البيانات. يُرجى إعادة تحميل الصفحة." } };

  if (me.role !== "decision_owner") {
    if (!me.role) { location.replace("login.html?role=employee"); return; }
    G.header({});
    const drawNo = () => document.getElementById("main").replaceChildren(h("div", { class: "center-page" },
      h("div", { style: "display:grid;gap:.8rem;justify-items:center" }, h("p", { class: "h2", style: "font-size:1.2rem" }, T[L()].notAllowed), h("a", { class: "link", href: "./" }, T[L()].back))));
    drawNo(); G.onLang(drawNo);
    return;
  }

  G.header({
    roleTag: (l) => I.page[l].ownerTag,
    actions: (l) => [
      h("a", { class: "hbtn desk-only", href: "staff.html", "aria-label": I.page[l].backResults }, icon("back"), h("span", { class: "lbl" }, I.page[l].backResults)),
      G.hbtn({ onclick: () => G.signOutTo("./"), label: I.ui[l].logout, iconName: "logout" }),
    ],
  });

  const state = { rows: null, error: false };
  function draw() {
    const ar = L() === "ar";
    const heads = ar ? ["الوقت", "البريد الإلكتروني", "الدور", "الإجراء", "المدخلات", "ما عرضه التطبيق"] : ["Date and time", "Email", "Role", "Action", "Inputs", "What the app showed"];
    const lab = (map, k) => (map[k] ? map[k][L()] : k);
    const body = state.error ? h("p", { class: "err", role: "alert" }, T[L()].loadError)
      : !state.rows ? h("p", { class: "dim", role: "status" }, I.ui[L()].loading)
      : !state.rows.length ? h("p", { class: "dim empty" }, I.emptyText[L()].activity)
      : h("div", { class: "card table-wrap" }, h("table", { class: "t wide" },
          h("thead", {}, h("tr", {}, heads.map((x) => h("th", { scope: "col" }, x)))),
          h("tbody", {}, state.rows.map((r) => h("tr", { class: "row" },
            h("td", { dir: "ltr", style: "white-space:nowrap" }, G.fmtDate(r.created_at, L(), "medium")),
            h("td", { dir: "ltr" }, r.actor_email || "—"),
            h("td", {}, lab(ROLE_LABEL, r.actor_role)),
            h("td", {}, lab(ACTION_LABEL, r.action)),
            h("td", { style: "min-width:16rem;max-width:24rem" }, h("code", { class: "xs", dir: "ltr", style: "word-break:break-all" }, JSON.stringify(r.inputs))),
            h("td", { style: "min-width:22rem" }, r.summary || ""))))));
    document.getElementById("main").replaceChildren(h("div", { class: "page", style: "gap:1rem" },
      h("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:1rem" },
        h("h1", { class: "h1", style: "font-size:1.5rem" }, I.page[L()].activity),
        h("a", { class: "link phone-only", href: "staff.html" }, I.page[L()].backResults)),
      body));
  }
  draw();
  G.onLang(draw);
  try { state.rows = await DB.activity(); } catch (e) { if (e.status === 401) { location.replace("login.html?role=employee"); return; } state.error = true; }
  draw();
})();
