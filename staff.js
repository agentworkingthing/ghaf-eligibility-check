// Staff page: sign in, then read saved pre-check results and answer tickets.
// What staff can read or change is decided by the database rules, not by this page.
(function () {
  const I = window.GhafI18n;
  const DB = window.GhafDB;
  const root = document.getElementById("app");

  const T = {
    en: { title: "Staff", signIn: "Sign in", email: "E-mail", password: "Password", signingIn: "Signing in…",
      badLogin: "The e-mail or password is not right.", notOfficer: "This account is not set up as Ghaf staff.", netFail: "Could not reach the database. Please try again.",
      signOut: "Sign out", results: "Pre-check results", tickets: "Tickets", who: "Who decides", all: "All", refresh: "Refresh",
      date: "Date", country: "Country", industry: "Industry", account: "Account", outcome: "Outcome", reason: "Reason", empty: "Nothing here yet.",
      status: "Status", name: "Name", mail: "E-mail", question: "Question", why: "Why it stopped", appAnswer: "What the tool said", source: "Source",
      reply: "Reply", saveReply: "Save reply", saved: "Saved.", saveFail: "Not saved. Please try again.", back: "Back to the pre-check", lang: "Language",
      signedInAs: "Signed in as", loadFail: "Could not load. Please press Refresh.",
      draftTitle: "Draft a document request (AI)", draftAsk: "Which documents? (e.g. trade licence and bank statements)", draftBtn: "Draft", drafting: "Drafting…",
      draftNote: "Drafted by AI (Gemini) only from document_rules (Doc07 §3). It can make mistakes: read it before you use it.",
      draftUse: "Use as reply", draftBusy: "The AI is busy right now. Please try again in a minute.", draftFail: "Could not draft. Please try again.",
      draftPlain: "No AI wording for this one: these are the table's words." },
    ar: { title: "الموظفون", signIn: "تسجيل الدخول", email: "البريد الإلكتروني", password: "كلمة المرور", signingIn: "جارٍ تسجيل الدخول…",
      badLogin: "البريد الإلكتروني أو كلمة المرور غير صحيحة.", notOfficer: "هذا الحساب غير مُعدّ كحساب موظف في بنك غاف.", netFail: "تعذّر الوصول إلى قاعدة البيانات. يُرجى المحاولة مرة أخرى.",
      signOut: "تسجيل الخروج", results: "نتائج التحقق المبدئي", tickets: "الطلبات", who: "من يقرر", all: "الكل", refresh: "تحديث",
      date: "التاريخ", country: "الدولة", industry: "القطاع", account: "الحساب", outcome: "النتيجة", reason: "السبب", empty: "لا يوجد شيء بعد.",
      status: "الحالة", name: "الاسم", mail: "البريد الإلكتروني", question: "السؤال", why: "سبب التوقف", appAnswer: "ما قالته الأداة", source: "المصدر",
      reply: "الرد", saveReply: "حفظ الرد", saved: "تم الحفظ.", saveFail: "لم يُحفظ. يُرجى المحاولة مرة أخرى.", back: "العودة إلى التحقق المبدئي", lang: "اللغة",
      signedInAs: "تم الدخول باسم", loadFail: "تعذّر التحميل. يُرجى الضغط على «تحديث».",
      draftTitle: "صياغة طلب مستندات (ذكاء اصطناعي)", draftAsk: "أي مستندات؟ (مثل الرخصة التجارية وكشوف الحساب)", draftBtn: "صياغة", drafting: "جارٍ الصياغة…",
      draftNote: "صاغها الذكاء الاصطناعي (Gemini) من جدول document_rules فقط (Doc07 §3). قد يخطئ، فاقرأها قبل استخدامها.",
      draftUse: "استخدامها كرد", draftBusy: "الذكاء الاصطناعي مشغول الآن. يُرجى المحاولة بعد دقيقة.", draftFail: "تعذّرت الصياغة. يُرجى المحاولة مرة أخرى.",
      draftPlain: "لا صياغة بالذكاء الاصطناعي هنا: هذا نص الجداول." },
  };
  const OUTCOME = {
    "Looks complete": { tone: "pass", ar: "يبدو مكتملًا" },
    "Needs attention": { tone: "attention", ar: "يحتاج إلى مراجعة" },
    "With a person": { tone: "person", ar: "لدى موظف" },
  };
  const STATUS = { Open: "مفتوح", "In progress": "قيد المعالجة", Resolved: "تم الحل" };
  // Rows keep the label in the language the visitor used, so each filter option matches both.
  const WHO = [
    { en: "Compliance officer", ar: "مسؤول الامتثال" },
    { en: "Senior compliance officer", ar: "كبير مسؤولي الامتثال" },
    { en: "Relationship manager", ar: "مدير العلاقة" },
    { en: "Service officer", ar: "موظف خدمة" },
  ];
  const matchWho = (v, f) => !f || WHO.some((w) => w.en === f && (v === w.en || v === w.ar));

  const state = { lang: sessionStorage.getItem("ghaf-staff-lang") || "en", tab: "tickets", who: "", results: null, tickets: null, error: "" };

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
    return el;
  }
  const t = () => T[state.lang];
  const fmt = (d) => new Date(d).toLocaleString(state.lang === "ar" ? "ar-AE-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  const countryName = (code) => {
    if (!code) return "—";
    try { return new Intl.DisplayNames([state.lang], { type: "region" }).of(code) || code; } catch { return code; }
  };

  function header(signedIn) {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === "ar" ? "rtl" : "ltr";
    return h("header", { class: "top" },
      h("div", { class: "wrap top-row" },
        h("a", { href: "./", class: "logo", "aria-label": "Ghaf Bank" },
          h("span", { class: "wordmark" }, h("span", { class: "wm-en" }, h("b", {}, "ghaf"), " bank"), h("span", { class: "wm-ar", lang: "ar" }, "بنك الغاف"))),
        h("div", { class: "top-actions" },
          h("button", { type: "button", class: "btn btn-outline", "aria-label": `${t().lang}: ${state.lang === "en" ? "العربية" : "English"}`,
            onclick: () => { state.lang = state.lang === "en" ? "ar" : "en"; sessionStorage.setItem("ghaf-staff-lang", state.lang); render(); } },
            state.lang === "en" ? "العربية" : "English"),
          signedIn ? h("button", { type: "button", class: "btn btn-outline", onclick: async () => { await DB.signOut(); state.results = state.tickets = null; render(); } }, t().signOut) : null)),
      h("div", { class: "horizon" }));
  }

  // ---------- Sign in ----------
  function renderLogin(message) {
    const email = h("input", { id: "s-email", type: "email", autocomplete: "username", dir: "ltr", required: true });
    const pw = h("input", { id: "s-pw", type: "password", autocomplete: "current-password", dir: "ltr", required: true });
    const btn = h("button", { type: "submit", class: "btn btn-primary" }, t().signIn);
    const alert = h("p", { class: "form-alert", role: "alert" }, message || "");
    const form = h("form", { class: "staff-login card", onsubmit: async (e) => {
      e.preventDefault();
      alert.textContent = "";
      btn.disabled = true; btn.textContent = t().signingIn;
      try {
        await DB.signIn(email.value.trim(), pw.value);
        if (!(await DB.isOfficer())) { await DB.signOut(); return renderLogin(t().notOfficer); }
        render();
      } catch (err) {
        alert.textContent = err.status === 400 || err.status === 401 ? t().badLogin : t().netFail;
        btn.disabled = false; btn.textContent = t().signIn;
        pw.value = ""; pw.focus();
      }
    } },
      h("h1", {}, t().title),
      h("div", { class: "field" }, h("label", { for: "s-email" }, t().email), email),
      h("div", { class: "field" }, h("label", { for: "s-pw" }, t().password), pw),
      alert, btn,
      h("a", { href: "check.html", class: "staff-link" }, t().back));
    root.replaceChildren(header(false), h("main", { class: "wrap" }, form));
    email.focus();
  }

  // ---------- Dashboard ----------
  async function load() {
    state.error = "";
    try { [state.results, state.tickets] = await Promise.all([DB.results(), DB.tickets()]); }
    catch (err) {
      if (err.status === 401) { await DB.signOut(); return renderLogin(); }
      state.error = t().loadFail;
    }
    renderDash();
  }

  function renderDash() {
    const tabBtn = (id, label) => h("button", { type: "button", role: "tab", class: "tab", "aria-selected": state.tab === id ? "true" : "false",
      onclick: () => { state.tab = id; renderDash(); } }, label);
    const whoSel = h("select", { onchange: (e) => { state.who = e.target.value; renderDash(); } },
      h("option", { value: "" }, t().all), WHO.map((w) => h("option", { value: w.en, selected: state.who === w.en }, w[state.lang])));
    const body = state.error ? h("p", { class: "form-alert", role: "alert" }, state.error)
      : state.tab === "results" ? resultsTable() : ticketList();
    root.replaceChildren(header(true),
      h("main", { class: "wrap stack" },
        h("div", {}, h("h1", {}, t().title), h("p", { class: "muted" }, `${t().signedInAs} `, h("span", { dir: "ltr" }, DB.currentEmail() || ""))),
        h("div", { class: "tabs", role: "tablist" },
          tabBtn("tickets", `${t().tickets} (${(state.tickets || []).filter((x) => x.status !== "Resolved").length})`),
          tabBtn("results", t().results),
          h("button", { type: "button", class: "btn btn-quiet", onclick: load }, t().refresh),
          h("label", {}, t().who, whoSel)),
        h("section", { "aria-live": "polite" }, body)));
  }

  function resultsTable() {
    const rows = (state.results || []).filter((r) => matchWho(r.who_decides, state.who));
    if (!rows.length) return h("p", { class: "empty" }, t().empty);
    const tr = (map, v) => I.tr(map, v, state.lang);
    return h("div", { class: "table-wrap" }, h("table", {},
      h("thead", {}, h("tr", {}, [t().date, t().country, t().industry, t().account, t().outcome, t().who].map((x) => h("th", { scope: "col" }, x)))),
      h("tbody", {}, rows.map((r) => {
        const o = OUTCOME[r.outcome] || { tone: "", ar: r.outcome };
        return h("tr", {},
          h("td", { dir: "ltr" }, fmt(r.created_at)),
          h("td", {}, countryName(r.country)),
          h("td", {}, r.industry ? tr(I.industryAr, r.industry) : "—"),
          h("td", {}, r.account ? r.account.split(", ").map((a) => tr(I.accountAr, a)).join(state.lang === "ar" ? "، " : ", ") : "—"),
          h("td", {}, h("span", { class: `pill pill-${o.tone}` }, state.lang === "ar" ? o.ar : r.outcome)),
          h("td", {}, r.who_decides || "—", r.reason ? h("span", { class: "muted small", style: "display:block" }, r.reason) : null));
      }))));
  }

  function ticketList() {
    const rank = { Open: 0, "In progress": 1, Resolved: 2 };
    const list = (state.tickets || []).filter((x) => matchWho(x.who_decides, state.who))
      .sort((a, b) => (rank[a.status] ?? 3) - (rank[b.status] ?? 3) || new Date(b.created_at) - new Date(a.created_at));
    if (!list.length) return h("p", { class: "empty" }, t().empty);
    return h("div", { class: "stack" }, list.map(ticketCard));
  }

  function ticketCard(x) {
    const msg = h("span", { role: "status", class: "small" });
    const flash = (ok) => { msg.textContent = ok ? t().saved : t().saveFail; msg.style.color = ok ? "var(--pass)" : "var(--error)"; setTimeout(() => (msg.textContent = ""), 2000); };
    const save = async (patch) => {
      try { await DB.updateTicket(x.id, patch); Object.assign(x, patch); flash(true); }
      catch (err) { if (err.status === 401) { await DB.signOut(); return renderLogin(); } flash(false); }
    };
    const replyIn = h("textarea", { rows: "2", maxlength: "2000", "aria-label": `${t().reply} #${x.id}` });
    replyIn.value = x.reply || "";
    const row = (label, value, ltr) => h("p", {}, h("b", {}, `${label}: `), h("span", ltr ? { dir: "ltr" } : {}, value || "—"));
    return h("article", { class: "ticket" },
      h("div", { class: "ticket-head" },
        h("b", { dir: "ltr" }, `#${x.id}`),
        h("span", { class: "muted", dir: "ltr" }, fmt(x.created_at)),
        h("span", { class: "pill" }, x.language === "ar" ? "العربية" : "English"),
        h("label", {}, t().status,
          h("select", { onchange: (e) => save({ status: e.target.value }) },
            Object.keys(STATUS).map((s) => h("option", { value: s, selected: x.status === s }, state.lang === "ar" ? STATUS[s] : s))))),
      row(t().name, x.customer_name),
      row(t().mail, x.customer_email, true),
      row(t().question, x.question),
      row(t().who, x.who_decides),
      row(t().why, x.handover_reason),
      x.app_answer ? row(t().appAnswer, x.app_answer) : null,
      x.app_source ? row(t().source, x.app_source, true) : null,
      draftBox(x, replyIn),
      replyIn,
      h("div", { class: "actions" }, h("button", { type: "button", class: "btn btn-primary btn-small", onclick: () => save({ reply: replyIn.value.trim() || null }) }, t().saveReply), msg));
  }

  // AI document-request draft. The server picks the matching document_rules rows, Gemini words them, and strict
  // checks throw the wording away if it adds documents, numbers, prices or promises. Staff decide whether to use it.
  function draftBox(x, replyIn) {
    const ask = h("input", { type: "text", maxlength: "500", "aria-label": `${t().draftAsk} #${x.id}`, placeholder: t().draftAsk });
    const out = h("div", { class: "draft-out", "aria-live": "polite" });
    const btn = h("button", { type: "submit", class: "btn btn-outline btn-small" }, t().draftBtn);
    const form = h("form", { class: "draft-form", onsubmit: async (e) => {
      e.preventDefault();
      if (!ask.value.trim()) { ask.focus(); return; }
      btn.disabled = true; btn.textContent = t().drafting; out.replaceChildren();
      try {
        const r = await DB.draft(ask.value.trim(), x.id, "auto");
        const text = h("p", { class: "draft-text", dir: r.lang === "ar" ? "rtl" : "ltr" }, r.text);
        out.replaceChildren(text,
          h("p", { class: "muted small" }, r.ai ? t().draftNote : t().draftPlain),
          r.sources && r.sources.length ? h("p", { class: "muted small", dir: "ltr" }, r.sources.join(" · ")) : null,
          h("button", { type: "button", class: "btn btn-quiet btn-small", onclick: () => { replyIn.value = r.text; replyIn.focus(); } }, t().draftUse));
      } catch (err) {
        if (err.status === 401) { await DB.signOut(); return renderLogin(); }
        out.replaceChildren(h("p", { class: "form-alert", role: "alert" }, err.status === 503 || err.status === 429 ? t().draftBusy : t().draftFail));
      } finally { btn.disabled = false; btn.textContent = t().draftBtn; }
    } }, ask, btn);
    return h("details", { class: "draft" }, h("summary", {}, t().draftTitle), form, out);
  }

  async function render() {
    if (await DB.session()) {
      try {
        if (await DB.isOfficer()) { root.replaceChildren(header(true)); return load(); }
      } catch { /* fall through to sign-in */ }
      await DB.signOut();
    }
    renderLogin();
  }
  render();
})();
