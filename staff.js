// Staff dashboard (Lovable employee.tsx + DocDraftCard.tsx): pre-check results with compliance decisions,
// tickets with status and reply, the "Who decides" filter, the AI document-request draft, and the chat matching view.
// Little motion here on purpose: press feedback and short fades only.
(async function () {
  const { h, icon, I, DB, data } = window.Ghaf;
  const G = window.Ghaf;
  const me = await DB.me();
  if (me.role !== "staff" && me.role !== "decision_owner") { location.replace("login.html?role=employee"); return; }
  const owner = me.role === "decision_owner";

  G.header({
    roleTag: (l) => (owner ? I.page[l].ownerTag : I.page[l].staffTag),
    actions: (l) => [
      owner ? h("a", { class: "hbtn desk-only", href: "activity.html", "aria-label": I.page[l].activity }, icon("scroll"), h("span", { class: "lbl" }, I.page[l].activity)) : null,
      G.hbtn({ onclick: () => G.signOutTo("./"), label: I.ui[l].logout, iconName: "logout" }),
    ],
  });

  const D = {
    en: { rec: "Record compliance decision", accept: "Accept", refuse: "Refuse", open: "Open", close: "Close", last: "Decision", none: "No decision recorded", reason: "Reason", lang: "Language",
      whoLabel: "Who decides", all: "All", visitor: "Visitor", name: "Name", email: "Email", loadError: "Could not load the data. Please reload the page.",
      actFail: "That did not work. Please try again.", query: "Admin chat test", ask: "Ask",
      aiTitle: "AI assistant (Gemini)", aiOn: "On", aiOff: "Off", turnOff: "Switch the AI off", turnOn: "Switch the AI on",
      aiHelpOn: "Gemini words chat answers and drafts replies to applicants. Every fact still comes from the rule tables and the staff request.",
      aiHelpOff: "The AI is off. The chat answers from the rule tables only, and AI drafts are paused.",
      aiOwnerOnly: "Only a decision owner can switch the AI on or off.", changedBy: "Last changed by" },
    ar: { rec: "تسجيل قرار الامتثال", accept: "قبول", refuse: "رفض", open: "فتح", close: "إغلاق", last: "القرار", none: "لم يُسجَّل قرار", reason: "السبب", lang: "اللغة",
      whoLabel: "من يقرر", all: "الكل", visitor: "زائر", name: "الاسم", email: "البريد الإلكتروني", loadError: "تعذّر تحميل البيانات. يُرجى إعادة تحميل الصفحة.",
      actFail: "لم تنجح العملية. يُرجى المحاولة مرة أخرى.", query: "اختبار المحادثة للمسؤول", ask: "سؤال",
      aiTitle: "مساعد الذكاء الاصطناعي (Gemini)", aiOn: "يعمل", aiOff: "متوقف", turnOff: "إيقاف الذكاء الاصطناعي", turnOn: "تشغيل الذكاء الاصطناعي",
      aiHelpOn: "يصوغ Gemini إجابات المحادثة ويكتب مسودات الردود على مقدمي الطلبات. تأتي كل معلومة من جداول القواعد وطلب الموظف.",
      aiHelpOff: "الذكاء الاصطناعي متوقف. تجيب المحادثة من جداول القواعد فقط، وتتوقف مسودات الذكاء الاصطناعي.",
      aiOwnerOnly: "يستطيع صاحب القرار فقط تشغيل الذكاء الاصطناعي أو إيقافه.", changedBy: "آخر تغيير بواسطة" },
  };
  const TONE = { Passes: "pass", "Needs information": "warn", "Some rules not met yet": "warn", "A person decides": "person" };
  // Rows store the label in the language the applicant used, so each filter option matches both.
  const WHO = [
    { en: "Compliance officer", ar: "مسؤول الامتثال" }, { en: "Senior compliance officer", ar: "كبير مسؤولي الامتثال" },
    { en: "Relationship manager", ar: "مدير العلاقة" }, { en: "Service officer", ar: "موظف خدمة" },
  ];
  const matchWho = (who, f) => f === "" || WHO.some((w) => w.en === f && (who === w.en || who === w.ar));
  const L = () => G.lang;
  const d = () => D[L()];
  const whoLabel = (who) => { const w = WHO.find((x) => x.en === who || x.ar === who); return w ? w[L()] : (who || "—"); };

  const state = { tab: "results", who: "", admin: false, results: null, tickets: null, decisions: [], err: { results: false, tickets: false }, open: new Set(), replyFill: null };

  let ai = null, aiBusy = false, aiMsg = "";
  async function loadAI() { try { ai = await DB.aiSetting(); } catch { ai = null; } }
  // The AI off switch (Session 8 guardrails): decision owners flip it; staff see its state.
  function aiCard() {
    const on = !!(ai && ai.ai_enabled);
    const sw = owner ? h("button", { type: "button", class: `btn btn-sm ${on ? "btn-danger" : "btn-leaf"}`, role: "switch", "aria-checked": on ? "true" : "false", disabled: aiBusy || !ai,
      onclick: async () => {
        aiBusy = true; aiMsg = ""; draw();
        try { await DB.setAI(!on); await loadAI(); }
        catch (e) { if (e.status === 401) return location.replace("login.html?role=employee"); aiMsg = d().actFail; }
        aiBusy = false; draw();
      } }, aiBusy ? h("span", { class: "spin", "aria-hidden": "true" }) : null, on ? d().turnOff : d().turnOn) : null;
    return h("section", { class: "card pad ai-card", "aria-labelledby": "ai-title" },
      h("div", { style: "display:flex;flex-wrap:wrap;align-items:center;gap:.6rem 1rem" },
        h("h2", { id: "ai-title", class: "h2" }, d().aiTitle),
        h("span", { class: `st ${ai ? (on ? "pass" : "warn") : "muted"}`, role: "status" }, ai ? (on ? d().aiOn : d().aiOff) : "—"),
        h("span", { style: "margin-inline-start:auto" }, sw)),
      h("p", { class: "dim small", style: "margin-top:.5rem" }, on ? d().aiHelpOn : d().aiHelpOff),
      ai && ai.updated_by_email ? h("p", { class: "hint", style: "margin-top:.25rem" }, `${d().changedBy} `, h("span", { dir: "ltr" }, `${ai.updated_by_email} · ${G.fmtDate(ai.updated_at)}`)) : null,
      !owner ? h("p", { class: "hint", style: "margin-top:.25rem" }, d().aiOwnerOnly) : null,
      aiMsg ? h("p", { class: "err", role: "alert" }, aiMsg) : null);
  }

  async function loadResults() {
    try { [state.results, state.decisions] = await Promise.all([DB.results(), DB.decisions()]); state.err.results = false; }
    catch (e) { if (e.status === 401) return location.replace("login.html?role=employee"); state.err.results = true; }
  }
  async function loadTickets() {
    try { state.tickets = await DB.tickets(); state.err.tickets = false; }
    catch (e) { if (e.status === 401) return location.replace("login.html?role=employee"); state.err.tickets = true; }
  }

  // Empty lists say why they are empty and what to do (with a way out when a filter hides everything).
  function emptyState(kind) {
    const e = I.emptyText[L()];
    if (state.who) return h("p", { class: "dim empty" }, `${e.filtered} `,
      h("button", { type: "button", class: "link", onclick: () => { state.who = ""; draw(); } }, e.showAll));
    return h("p", { class: "dim empty" }, e[kind]);
  }

  // ---------- Results ----------
  function resultsView() {
    const a = I.appText[L()];
    if (state.err.results) return h("p", { class: "err", role: "alert" }, d().loadError);
    if (!state.results) return h("p", { class: "dim", role: "status" }, I.ui[L()].loading);
    const rows = state.results.filter((r) => matchWho(r.who_decides, state.who));
    if (!rows.length) return emptyState("results");
    const latest = (id) => state.decisions.find((x) => x.precheck_result_id === id);
    const body = [];
    for (const r of rows) {
      const open = state.open.has(r.id);
      body.push(h("tr", { class: "row" },
        h("td", {}, r.business_name || "—"),
        h("td", {}, G.countryName(r.country)),
        h("td", {}, r.industry ? I.tr(I.industryAr, r.industry, L()) : "—"),
        h("td", {}, r.account ? r.account.split(", ").map((x) => I.tr(I.accountAr, x, L())).join(L() === "ar" ? "، " : ", ") : "—"),
        h("td", {}, h("span", { class: `st ${TONE[r.outcome] || "muted"}` }, I.tr(I.outcomeAr, r.outcome, L()))),
        h("td", {}, whoLabel(r.who_decides), r.reason ? h("span", { class: "dim xs", style: "display:block" }, r.reason) : null),
        h("td", { dir: "ltr", style: "white-space:nowrap" }, G.fmtDate(r.created_at)),
        h("td", {}, h("button", { type: "button", id: `open-${r.id}`, class: "btn btn-ghost btn-sm", "aria-expanded": open ? "true" : "false",
          onclick: () => {
            if (open) state.open.delete(r.id);
            else { state.open.add(r.id); DB.log("open_result", { result: r.id }, `Opened result: ${r.outcome}${r.who_decides ? ` – ${r.who_decides}` : ""}`).catch(() => {}); }
            draw();
          } }, open ? d().close : d().open))));
      if (open) {
        const dec = latest(r.id);
        const msg = h("span", { role: "status", class: "small" });
        const decide = async (choice, btn) => {
          btn.disabled = true;
          try { await DB.recordDecision(r.id, choice); state.decisions = await DB.decisions(); draw(); }
          catch { msg.className = "fail-msg"; msg.textContent = d().actFail; btn.disabled = false; }
        };
        const accept = h("button", { type: "button", class: "btn btn-leaf btn-sm" }, d().accept);
        const refuse = h("button", { type: "button", class: "btn btn-danger btn-sm" }, d().refuse);
        accept.onclick = () => decide("Accept", accept);
        refuse.onclick = () => decide("Refuse", refuse);
        body.push(h("tr", { class: "detail fade-in" }, h("td", { colspan: "8" }, h("div", { style: "display:grid;gap:.55rem" },
          h("p", {}, h("b", {}, `${d().reason}: `), r.reason || "—", " · ", h("b", {}, `${d().lang}: `), r.language),
          h("p", {}, h("b", {}, `${d().last}: `), dec ? [dec.decision === "Accept" ? d().accept : d().refuse, " · ", h("span", { dir: "ltr" }, `${dec.decided_by_email} · ${G.fmtDate(dec.created_at)}`)] : d().none),
          owner ? h("div", { style: "display:flex;flex-wrap:wrap;align-items:center;gap:.5rem" }, h("b", { style: "color:var(--glow)" }, `${d().rec}:`), accept, refuse, msg) : null))));
      }
    }
    return h("div", { class: "card table-wrap" }, h("table", { class: "t" },
      h("thead", {}, h("tr", {}, [a.business, a.country, a.industry, a.account, a.outcome, a.who, a.date, ""].map((x) => h("th", { scope: "col" }, x)))),
      h("tbody", {}, body)));
  }

  // ---------- Tickets ----------
  function ticketsView() {
    const a = I.appText[L()];
    if (state.err.tickets) return h("p", { class: "err", role: "alert" }, d().loadError);
    if (!state.tickets) return h("p", { class: "dim", role: "status" }, I.ui[L()].loading);
    const rank = { Open: 0, "In progress": 1, Resolved: 2 };
    const list = state.tickets.filter((t) => matchWho(t.who_decides, state.who)).sort((x, y) => (rank[x.status] ?? 3) - (rank[y.status] ?? 3));
    if (!list.length) return emptyState("tickets");
    return h("div", { class: "stack" }, list.map((t) => {
      const msg = h("span", { role: "status" });
      const flash = (ok) => { msg.className = ok ? "saved-msg" : "fail-msg"; msg.textContent = ok ? a.saved : d().actFail; if (ok) setTimeout(() => { msg.textContent = ""; }, 1500); };
      const reply = h("textarea", { class: "in", id: `reply-${t.id}`, rows: "2", maxlength: "2000", "aria-label": `${a.reply} #${t.id}`, placeholder: a.reply });
      reply.value = state.replyFill && state.replyFill.id === t.id ? state.replyFill.text : (t.reply || "");
      const save = async (patch) => {
        try {
          await DB.updateTicket(t.id, patch); Object.assign(t, patch); flash(true);
          // The database blanks phone numbers and e-mails in replies: show what was actually stored.
          if ("reply" in patch) { const fresh = (await DB.tickets()).find((x) => x.id === t.id); if (fresh) { t.reply = fresh.reply; reply.value = fresh.reply || ""; } }
        }
        catch (e) { if (e.status === 401) return location.replace("login.html?role=employee"); flash(false); }
      };
      return h("article", { class: "card tk" },
        h("div", { class: "tk-head" },
          h("b", { class: "k", dir: "ltr" }, `#${t.id}`),
          h("span", { class: "dim small" }, `${a.customerCol}: `, t.user_id ? h("span", { dir: "ltr", class: "mono" }, t.user_id.slice(0, 8)) : d().visitor),
          h("span", { class: "dim small", dir: "ltr" }, G.fmtDate(t.created_at)),
          h("label", { class: "end" }, a.status, h("select", { class: "in", onchange: (e) => save({ status: e.target.value }) },
            ["Open", "In progress", "Resolved"].map((s) => h("option", { value: s, selected: t.status === s }, I.tr(I.statusAr, s, L())))))),
        h("p", {}, h("b", { class: "k" }, `${d().name}: `), t.customer_name || "—", " · ", h("b", { class: "k" }, `${d().email}: `), h("span", { dir: "ltr" }, t.customer_email || "—")),
        h("p", {}, h("b", { class: "k" }, `${a.question}: `), t.question),
        h("p", {}, h("b", { class: "k" }, `${a.why}: `), t.handover_reason || "—"),
        h("p", {}, h("b", { class: "k" }, `${a.who}: `), whoLabel(t.who_decides)),
        t.app_answer ? h("p", { class: "dim" }, h("b", { class: "k" }, `${a.appAnswer}: `), t.app_answer, " ", t.app_source ? h("span", { dir: "ltr" }, `(${t.app_source})`) : null) : null,
        reply,
        h("div", { style: "display:flex;align-items:center;gap:.6rem" }, h("button", { type: "button", class: "btn btn-primary btn-sm", onclick: () => save({ reply: reply.value.trim() || null }) }, a.saveReply), msg));
    }));
  }

  // ---------- AI document-request draft ----------
  const ds = { pick: "", lang: "auto", request: "", busy: false, out: null, error: "" };
  function draftCard() {
    const t = I.draftText[L()];
    const pick = h("select", { id: "draft-pick", class: "in", onchange: (e) => { ds.pick = e.target.value; } },
      h("option", { value: "" }, t.none),
      h("optgroup", { label: t.ticketGroup }, (state.tickets || []).map((x) => h("option", { value: `t:${x.id}`, selected: ds.pick === `t:${x.id}` }, `#${x.id} · ${x.question.slice(0, 60)}`))),
      h("optgroup", { label: t.resultGroup }, (state.results || []).map((x) => h("option", { value: `r:${x.id}`, selected: ds.pick === `r:${x.id}` }, `${x.id.slice(0, 8)} · ${x.business_name || "—"}`))));
    const langSel = h("select", { id: "draft-lang", class: "in", onchange: (e) => { ds.lang = e.target.value; } },
      [["auto", t.auto], ["en", t.en], ["ar", t.ar]].map(([v, l]) => h("option", { value: v, selected: ds.lang === v }, l)));
    const count = h("p", { class: "hint", id: "draft-count", dir: "ltr", style: "text-align:end" }, `${ds.request.length}/500`);
    const req = h("textarea", { id: "draft-req", class: "in", rows: "2", maxlength: "500", placeholder: t.placeholder, "aria-describedby": "draft-count",
      oninput: (e) => { ds.request = e.target.value; count.textContent = `${e.target.value.length}/500`; } });
    req.value = ds.request;
    const submit = h("button", { type: "submit", class: "btn btn-primary btn-sm", disabled: ds.busy, "aria-busy": ds.busy ? "true" : null },
      ds.busy ? [h("span", { class: "spin", "aria-hidden": "true" }), t.drafting] : t.draft);
    const form = h("form", { class: "draft-grid", style: "margin-top:1rem", onsubmit: async (e) => {
      e.preventDefault();
      ds.error = "";
      if (!ds.request.trim()) { ds.error = t.empty; draw(); document.getElementById("draft-req")?.focus(); return; }
      ds.busy = true; ds.out = null; draw();
      const [kind, id] = ds.pick ? [ds.pick.slice(0, 1), ds.pick.slice(2)] : [null, null];
      try {
        ds.out = await DB.draft({ request: ds.request.trim(), ticketId: kind === "t" ? Number(id) : null, resultId: kind === "r" ? id : null, lang: ds.lang, pageLang: L() });
        ds.out.ticketId = kind === "t" ? Number(id) : null;
      } catch (err) {
        if (err.status === 401) return location.replace("login.html?role=employee");
        ds.error = err.status === 403 ? t.notStaff : err.status === 404 ? t.notFound : err.message === "ai_off" ? t.aiOff : err.status === 503 || err.status === 429 ? t.busy : t.failed;
      }
      ds.busy = false; draw();
    } },
      h("div", { class: "field" }, h("label", { for: "draft-pick" }, t.pick), pick),
      h("div", { class: "field" }, h("label", { for: "draft-lang" }, t.language), langSel),
      h("div", { class: "field full" }, h("label", { for: "draft-req" }, t.request), req, count),
      h("div", { class: "full", style: "display:flex;flex-wrap:wrap;align-items:center;gap:.6rem" }, submit, ds.error ? h("p", { class: "err", role: "alert" }, ds.error) : null));
    let out = null;
    if (ds.out) {
      const o = ds.out;
      const text = h("textarea", { class: "in", id: "draft-text", rows: "8", dir: o.lang === "ar" ? "rtl" : "ltr" });
      text.value = o.text;
      const copyMsg = h("span", { role: "status" });
      out = h("div", { class: "draft-out fade-in" },
        h("label", { for: "draft-text", style: "font-weight:600;font-size:.88rem" }, t.result), text,
        h("p", { class: "hint" }, o.kind === "reply" ? (o.ai ? t.replyAiNote : t.replyPlainNote) : o.ai ? t.aiNote : t.safeNote),
        h("p", { class: "small" }, h("b", {}, `${t.source} `), o.sources && o.sources.length ? o.sources.map((s) => h("code", { class: "src-chip", dir: "ltr" }, s)) : "—"),
        h("div", { style: "display:flex;flex-wrap:wrap;align-items:center;gap:.5rem" },
          h("button", { type: "button", class: "btn btn-ghost btn-sm", onclick: async () => {
            try { await navigator.clipboard.writeText(text.value); copyMsg.className = "saved-msg"; copyMsg.textContent = t.copied; setTimeout(() => { copyMsg.textContent = ""; }, 1500); }
            catch { copyMsg.className = "fail-msg"; copyMsg.textContent = t.copyFail; }
          } }, t.copy),
          h("button", { type: "button", class: "btn btn-ghost btn-sm", disabled: !o.ticketId, onclick: () => {
            state.tab = "tickets"; state.who = ""; state.replyFill = { id: o.ticketId, text: text.value }; draw();
            const box = document.getElementById(`reply-${o.ticketId}`);
            if (box) { box.scrollIntoView({ behavior: G.reduced() ? "auto" : "smooth", block: "center" }); box.focus(); }
            state.replyFill = null;
          } }, t.use), copyMsg),
        h("p", { class: "hint" }, o.ticketId ? t.useHint : t.needTicket));
    }
    return h("section", { class: "card pad", "aria-labelledby": "draft-title" },
      h("div", { style: "display:flex;gap:.8rem;align-items:flex-start" }, h("span", { class: "tile" }, icon("spark")),
        h("div", { style: "display:grid;gap:.25rem" }, h("h2", { id: "draft-title", class: "h2" }, t.title), h("p", { class: "dim small" }, t.intro))),
      form, out);
  }

  // ---------- Admin: chat matching ----------
  const C = window.GhafChat, items = C.buildIndex(data);
  const as = { q: "", out: null };
  function adminPanel() {
    const input = h("input", { class: "in", id: "admin-q", maxlength: "500", "aria-label": d().query, value: as.q, oninput: (e) => { as.q = e.target.value; } });
    const r = as.out;
    return h("aside", { class: "card pad", style: "border-color:var(--gold);display:grid;gap:.7rem;align-content:start" },
      h("h2", { class: "h2" }, d().query),
      h("form", { style: "display:flex;gap:.5rem", onsubmit: (e) => { e.preventDefault(); if (as.q.trim()) { as.out = C.answer(as.q.trim(), items, /[؀-ۿ]/.test(as.q) ? "ar" : L()); draw(); } } },
        input, h("button", { type: "submit", class: "btn btn-primary btn-sm" }, d().ask)),
      r ? h("div", { class: "fade-in", style: "display:grid;gap:.5rem" }, h("p", { class: "small", style: "white-space:pre-line" }, r.text),
        h("pre", { class: "mono xs", dir: "ltr", style: "white-space:pre-wrap;margin:0;padding:.6rem;border-radius:8px;background:var(--panel-2)" },
          `query: ${as.q}\ntable rows matched: ${(r.names || []).join(", ") || "none"}\nhand-over: ${r.handover ? `${r.handover.who} (${r.handover.source})` : "none"}\nsuggestions: ${(r.suggestions || []).map((s) => s.label).join(", ") || "none"}`)) : null);
  }

  // ---------- Page ----------
  function draw() {
    const a = I.appText[L()], p = I.page[L()];
    const focusId = document.activeElement && document.activeElement.id;
    const tab = (id, label) => h("button", { type: "button", role: "tab", id: `tab-${id}`, class: "tab", "aria-selected": state.tab === id ? "true" : "false", onclick: () => { state.tab = id; draw(); } }, label);
    const whoSel = h("select", { class: "in", id: "who-sel", onchange: (e) => {
      state.who = e.target.value;
      DB.log("filter", { who_decides: state.who || "All", tab: state.tab }, `Filter: ${state.who || "All"}`).catch(() => {});
      draw();
    } }, h("option", { value: "" }, d().all), WHO.map((w) => h("option", { value: w.en, selected: state.who === w.en }, w[L()])));
    const content = h("section", { "aria-live": "polite" }, state.tab === "results" ? resultsView() : ticketsView());
    document.getElementById("main").replaceChildren(h("div", { class: "page", style: "gap:1rem" },
      h("h1", { class: "visually-hidden" }, p.staffTag),
      h("div", { class: "phone-only" }, h("span", { class: "role-tag" }, owner ? p.ownerTag : p.staffTag), owner ? h("a", { class: "link", href: "activity.html" }, p.activity) : null),
      h("div", { class: "toolbar" }, h("div", { role: "tablist", style: "display:flex;gap:.5rem" }, tab("results", a.results), tab("tickets", a.tickets)),
        h("label", {}, d().whoLabel, whoSel),
        h("label", { class: "end" }, h("input", { type: "checkbox", id: "admin-box", checked: state.admin, style: "accent-color:var(--leaf);width:18px;height:18px",
          onchange: (e) => { state.admin = e.target.checked; draw(); } }), a.admin)),
      aiCard(),
      draftCard(),
      state.admin ? h("div", { class: "admin-grid" }, content, adminPanel()) : content));
    if (focusId) document.getElementById(focusId)?.focus();
  }
  draw();
  G.onLang(draw);
  await Promise.all([loadResults(), loadTickets(), loadAI()]);
  draw();
})();
