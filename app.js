// Screen for the eligibility pre-check. Plain JavaScript, no build step, no AI, no server.
(function () {
  const I = window.GhafI18n;
  const R = window.GhafRules;
  const data = window.GHAF_DATA;
  const samples = window.GhafSamples;
  const root = document.getElementById("app");

  const C = window.GhafChat;
  const chatItems = C.buildIndex(data);
  const state = { lang: null, form: R.emptyForm(), errors: {}, result: null,
    chat: { open: false, hint: true, msgs: null, topic: null } };

  // Adds a class that starts a one-off CSS animation, then takes it away so it can play again later.
  function playOnce(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth; // restart the animation if it was already running
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  // Tiny element helper: h("p", { class: "x" }, "text", child).
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "html") el.innerHTML = v; // only used for the static logo SVG below
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
    return el;
  }

  // The ghaf mark (crown, canopy, gold horizon, roots) drawn from the brand sheet, with the wordmark.
  const MARK = `<svg viewBox="0 0 64 64" width="40" height="40" aria-hidden="true" focusable="false">
    <path d="M22 20a10 8 0 0 1 20 0z" fill="#5E9B6A"/>
    <path d="M12 27c4-6 10-7 20-7s16 1 20 7z" fill="#1E4D3B"/>
    <rect x="15" y="33" width="34" height="2.6" rx="1.3" fill="#B8893E"/>
    <path d="M32 27v31M32 46l-9 9M32 46l9 9" stroke="#1E4D3B" stroke-width="2.6" stroke-linecap="round" fill="none"/>
  </svg>`;
  function logo(lang) {
    return h("div", { class: "logo", role: "img", "aria-label": lang === "ar" ? "بنك الغاف" : "Ghaf Bank" },
      h("span", { html: MARK }),
      h("span", { class: "wordmark", "aria-hidden": "true" },
        h("span", { class: "wm-en" }, h("b", {}, "ghaf"), " bank"),
        h("span", { class: "wm-ar", lang: "ar" }, "بنك الغاف")));
  }

  function setDoc(lang) {
    document.documentElement.lang = lang || "en";
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = lang === "ar" ? "التحقق المبدئي من الأهلية | بنك غاف" : "Eligibility pre-check | Ghaf Bank";
  }

  // ---------- Language choice: the two opening lines from CLAUDE.md, then English or Arabic. ----------
  function renderChoice() {
    setDoc(null);
    root.replaceChildren(
      h("main", { class: "choice" },
        logo("en"),
        h("h1", { class: "visually-hidden" }, "Ghaf Bank eligibility pre-check"),
        h("p", { class: "opening" }, I.opening.en),
        h("p", { class: "opening", lang: "ar", dir: "rtl" }, I.opening.ar),
        h("div", { class: "choice-buttons" },
          h("button", { type: "button", class: "btn btn-primary", onclick: () => choose("en") }, "English"),
          h("button", { type: "button", class: "btn btn-primary", lang: "ar", onclick: () => choose("ar") }, "العربية")),
        h("a", { class: "staff-link", href: "staff.html" }, "Staff sign-in · ", h("span", { lang: "ar" }, "دخول الموظفين"))));
    root.querySelector("button").focus();
  }

  function choose(lang) {
    state.lang = lang;
    state.result = null;
    renderApp();
    playOnce(root, "entering", 800);
    document.getElementById("title").focus({ preventScroll: true });
  }

  // ---------- Main screen ----------
  function countryList(lang) {
    const names = new Intl.DisplayNames([lang], { type: "region" });
    return data.countries
      .map((c) => ({ code: c.code, name: lang === "ar" ? names.of(c.code) || c.country : c.country }))
      .sort((a, b) => a.name.localeCompare(b.name, lang));
  }

  function renderApp() {
    const lang = state.lang;
    const t = I.ui[lang];
    setDoc(lang);
    const countries = countryList(lang);
    const countryName = (code) => (countries.find((c) => c.code === code) || {}).name || code;
    const f = state.form;

    const err = (key) => state.errors[key];
    const errText = (key) => (err(key) ? h("p", { class: "field-error", id: `${key}-err` }, t[err(key)] || t.invalid) : null);
    const aria = (key) => ({ "aria-invalid": err(key) ? "true" : null, "aria-describedby": err(key) ? `${key}-err` : null });

    // Any change clears the old result, so a result never describes answers that were since edited.
    const changed = (key) => {
      delete state.errors[key];
      if (state.result) { state.result = null; renderResult(); }
      const box = document.getElementById(`${key}-field`);
      if (box) { box.classList.remove("has-error"); box.querySelector(".field-error")?.remove(); }
    };
    const bind = (key) => ({ oninput: (e) => { f[key] = e.target.value; changed(key); } });

    const select = (key, options, extra) =>
      h("select", { id: key, name: key, ...aria(key), ...bind(key), ...(extra || {}) },
        h("option", { value: "" }, t.choosePh),
        options.map(([value, label]) => h("option", { value, selected: f[key] === value }, label)));

    const field = (key, label, control, extra) =>
      h("div", { class: `field${err(key) ? " has-error" : ""}`, id: `${key}-field` },
        h("label", { for: key }, label), control, extra || null, errText(key));

    // Linked countries: a picker plus removable chips.
    const chips = h("ul", { class: "chips", "aria-label": t.linked });
    const drawChips = () => {
      chips.replaceChildren(...f.linked.map((code) =>
        h("li", { class: "chip" }, countryName(code),
          h("button", { type: "button", class: "chip-x", "aria-label": `${t.remove} ${countryName(code)}`,
            onclick: () => { f.linked = f.linked.filter((x) => x !== code); changed("linked"); drawChips(); picker.focus(); } }, "×"))));
    };
    const picker = h("select", { id: "linked", ...aria("linked"),
      onchange: (e) => { const v = e.target.value; if (v && !f.linked.includes(v)) { f.linked.push(v); changed("linked"); drawChips(); } e.target.value = ""; } },
      h("option", { value: "" }, t.addCountry), countries.map((c) => h("option", { value: c.code }, c.name)));
    drawChips();

    const otherInd = h("input", { id: "otherIndustry", type: "text", autocomplete: "off", placeholder: t.otherIndustryLabel,
      "aria-label": t.otherIndustryLabel, value: f.otherIndustry, hidden: f.industry !== R.OTHER, ...aria("otherIndustry"), ...bind("otherIndustry") });
    const industrySel = select("industry",
      [...data.industries.map((i) => [i.industry, I.tr(I.industryAr, i.industry, lang)]), [R.OTHER, t.otherIndustry]],
      { oninput: (e) => { f.industry = e.target.value; changed("industry"); otherInd.hidden = f.industry !== R.OTHER; if (!otherInd.hidden) otherInd.focus(); } });

    const accounts = h("fieldset", { class: `field${err("accounts") ? " has-error" : ""}`, id: "accounts-field" },
      h("legend", {}, t.account),
      data.accounts.map((a) => h("label", { class: "check" },
        h("input", { type: "checkbox", name: "accounts", value: a.account, checked: f.accounts.includes(a.account),
          onchange: (e) => { f.accounts = e.target.checked ? [...f.accounts, a.account] : f.accounts.filter((x) => x !== a.account); changed("accounts"); } }),
        I.tr(I.accountAr, a.account, lang))),
      errText("accounts"));

    const holdsBank = h("fieldset", { class: "field" },
      h("legend", {}, t.holdsBank),
      h("div", { class: "row" }, ["yes", "no"].map((v) => h("label", { class: "check" },
        h("input", { type: "radio", name: "holdsBank", value: v, checked: f.holdsBank === v, onchange: () => { f.holdsBank = v; changed("holdsBank"); } }),
        t[v]))));

    const form = h("form", { class: "card form-grid", novalidate: true, onsubmit: (e) => { e.preventDefault(); onCheck(countryName); } },
      field("incorporation", t.incorporation, select("incorporation", countries.map((c) => [c.code, c.name]))),
      field("linked", t.linked, picker, chips),
      field("industry", t.industry, industrySel, otherInd),
      field("businessType", t.businessType, select("businessType", R.BUSINESS_TYPES.map((b) => [b, I.tr(I.businessTypeAr, b, lang)]))),
      accounts,
      field("amount", t.amount, h("input", { id: "amount", type: "text", inputmode: "numeric", dir: "ltr", autocomplete: "off", value: f.amount, ...aria("amount"),
        oninput: (e) => { e.target.value = e.target.value.replace(/[^0-9]/g, ""); f.amount = e.target.value; changed("amount"); } })),
      field("regulator", t.regulator, select("regulator", [...R.regulatorOptions(data).map((r) => [r, I.tr(I.regulatorAr, r, lang)]), [R.OTHER, t.other]])),
      field("license", t.license, h("input", { id: "license", type: "text", dir: "ltr", autocomplete: "off", value: f.license, ...aria("license"), ...bind("license") })),
      holdsBank,
      field("docType", t.docType, select("docType", data.documents.map((d) => [`${d.document_code}|${d.document_type}`, I.tr(I.documentAr, d.document_type, lang)]))),
      field("issue", t.issue, h("input", { id: "issue", type: "date", dir: "ltr", value: f.issue, ...aria("issue"), ...bind("issue") })),
      field("expiry", t.expiry, h("input", { id: "expiry", type: "date", dir: "ltr", value: f.expiry, ...aria("expiry"), ...bind("expiry") })),
      h("div", { class: "actions" },
        h("button", { type: "submit", class: "btn btn-primary" }, t.check),
        h("button", { type: "button", class: "btn btn-quiet", onclick: () => { state.form = R.emptyForm(); state.errors = {}; state.result = null; renderApp(); document.getElementById("incorporation").focus(); } }, t.reset)),
      h("p", { class: "form-alert", id: "form-alert", role: "alert" }));

    const sampleButtons = h("div", { class: "samples" }, samples.map((s) =>
      h("button", { type: "button", class: "sample", onclick: () => { state.form = s.form(lang); state.errors = {}; state.result = null; renderApp(); playOnce(document.querySelector(".form-grid"), "filled", 600); document.getElementById("check-btn")?.focus({ preventScroll: true }); } },
        h("span", { class: "sample-name" }, s.name[lang]),
        h("span", { class: "sample-expect" }, s.expect[lang]))));

    root.replaceChildren(
      h("header", { class: "top" },
        h("div", { class: "wrap top-row" }, h("a", { href: "./", class: "home-link", "aria-label": lang === "ar" ? "الصفحة الرئيسية لبنك غاف" : "Ghaf Bank home" }, logo(lang)),
          h("div", { class: "top-actions" },
            h("button", { type: "button", class: "btn btn-primary btn-small", onclick: () => openTalk(null) }, t.talk),
            h("button", { type: "button", class: "btn btn-outline", lang: lang === "en" ? "ar" : "en",
              "aria-label": `${t.language}: ${t.switchTo}`,
              onclick: () => { state.lang = lang === "en" ? "ar" : "en"; state.result = null; state.chat.msgs = null; renderApp(); } }, t.switchTo))),
        h("div", { class: "horizon" })),
      h("main", { class: "wrap stack" },
        h("div", {},
          h("h1", { id: "title", tabindex: "-1" }, t.title),
          h("p", { class: "muted" }, t.intro),
          h("p", { class: "note" }, t.noAI)),
        h("section", { "aria-labelledby": "samples-h" }, h("h2", { id: "samples-h" }, t.samples), sampleButtons),
        form,
        h("section", { id: "result", "aria-live": "polite", "aria-label": t.result })),
      h("div", { id: "chat", class: "chat-dock" }));
    form.querySelector('button[type="submit"]').id = "check-btn";
    renderResult();
    renderChat();
  }

  // ---------- Talk to a person: shows the hand-over summary (CLAUDE.md: question, language, answer with sources, why). ----------
  function openTalk(ctx) {
    const lang = state.lang;
    const t = I.ui[lang];
    const who = ctx ? ctx.who : t.serviceOfficer;
    const lines = [
      [t.handoverWho, who],
      [t.handoverWhy, ctx ? ctx.why : t.handoverNone],
      ...(ctx && ctx.question ? [[t.question, ctx.question]] : []),
      ...(ctx && ctx.answer ? [[t.handoverAnswer, ctx.answer]] : []),
      ...(ctx && ctx.source ? [[t.source, ctx.source]] : []),
      [t.handoverLang, lang === "ar" ? "العربية" : "English"],
    ];
    // The ticket form: name and e-mail for the reply, and the question. The summary above goes with it.
    const fld = (id, label, control) => h("div", { class: "field", id: `${id}-field` }, h("label", { for: id }, label), control);
    const nameIn = h("input", { id: "t-name", type: "text", autocomplete: "name", maxlength: "100" });
    const emailIn = h("input", { id: "t-email", type: "email", autocomplete: "email", dir: "ltr", maxlength: "200" });
    const qIn = h("textarea", { id: "t-q", rows: "3", maxlength: "1000" });
    qIn.value = (ctx && ctx.question) || "";
    const status = h("p", { class: "form-alert", role: "alert" });
    const sendBtn = h("button", { type: "submit", class: "btn btn-primary" }, t.sendTicket);
    const markBad = (input, msg) => {
      const f = input.closest(".field");
      f.classList.add("has-error");
      input.setAttribute("aria-invalid", "true");
      f.append(h("p", { class: "field-error" }, msg));
      playOnce(f, "nudge", 300);
    };
    const form = h("form", { class: "talk-form", novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      form.querySelectorAll(".field-error").forEach((x) => x.remove());
      form.querySelectorAll(".has-error").forEach((x) => x.classList.remove("has-error"));
      form.querySelectorAll("[aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid"));
      status.textContent = "";
      const name = nameIn.value.trim(), email = emailIn.value.trim(), question = qIn.value.trim();
      const bad = [];
      if (!name) bad.push([nameIn, t.badName]);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad.push([emailIn, t.badEmail]);
      if (!question) bad.push([qIn, t.badQuestion]);
      if (bad.length) { bad.forEach(([i, m]) => markBad(i, m)); bad[0][0].focus(); return; }
      sendBtn.disabled = true; sendBtn.textContent = t.sending;
      try {
        const ref = await window.GhafDB.createTicket({ question, language: lang, name, email,
          who, why: ctx ? ctx.why : t.handoverNone, answer: ctx && ctx.answer, source: ctx && ctx.source });
        form.replaceWith(h("div", { class: "sent", role: "status", tabindex: "-1" },
          h("p", { class: "sent-ref" }, `${t.sent}${ref}`), h("p", {}, t.sentNext),
          h("div", { class: "actions" }, h("button", { type: "button", class: "btn btn-outline", onclick: () => dlg.close() }, t.close))));
        dlg.querySelector(".sent").focus();
      } catch (err) {
        console.error("ticket", err);
        status.textContent = t.sendFail;
        sendBtn.disabled = false; sendBtn.textContent = t.sendTicket;
      }
    } },
      fld("t-name", t.yourName, nameIn),
      fld("t-email", t.yourEmail, emailIn),
      fld("t-q", t.yourQuestion, qIn),
      h("p", { class: "muted small" }, t.ticketNote),
      status,
      h("div", { class: "actions" }, sendBtn,
        h("button", { type: "button", class: "btn btn-outline", onclick: () => dlg.close() }, t.close)));
    const dlg = h("dialog", { class: "talk", "aria-labelledby": "talk-h", dir: lang === "ar" ? "rtl" : "ltr" },
      h("h2", { id: "talk-h" }, t.handoverTitle),
      h("p", {}, t.handoverIntro),
      h("dl", {}, lines.map(([k, v]) => h("div", { class: "kv" }, h("dt", {}, k), h("dd", {}, v)))),
      form);
    const opener = document.activeElement;
    dlg.addEventListener("close", () => { dlg.remove(); if (opener && opener.isConnected) opener.focus(); });
    document.body.append(dlg);
    dlg.showModal();
    nameIn.focus();
  }

  // Saves each finished check for staff (no names or e-mail). A failure never affects the visitor.
  function saveResult(r) {
    const f = state.form;
    const outcome = { pass: "Looks complete", attention: "Needs attention", person: "With a person" }[r.state.tone];
    window.GhafDB.saveResult({
      country: f.incorporation || null,
      industry: (f.industry === R.OTHER ? f.otherIndustry.trim() : f.industry) || null,
      account: f.accounts.join(", ") || null,
      outcome, who_decides: r.who || null, reason: r.why || null, language: state.lang,
    }).catch((err) => console.warn("result not saved", err));
  }

  // ---------- Rule-based chat (no AI) ----------
  function renderChat() {
    const dock = document.getElementById("chat");
    if (!dock) return;
    const lang = state.lang;
    const t = I.ui[lang];
    const ch = state.chat;
    if (!ch.msgs) ch.msgs = [{ from: "bot", text: t.chatGreet }];
    const push = (me, reply) => { const m = { from: "bot", text: reply.text, reply, question: me }; ch.msgs.push({ from: "me", text: me }, m); ch.topic = null; renderChat(); focusInput(); return m; };
    // The rules answer at once. Pure table answers are then sent (as facts, not the typed question) to Gemini for
    // friendlier wording; the server only returns it if every strict check passes, otherwise the rule text stays.
    const ask = (q) => {
      if (!q.trim()) return;
      const reply = C.answer(q, chatItems, lang);
      const m = push(q.trim(), reply);
      if (!reply.names || !reply.names.length || !window.GhafDB) return;
      const msgs = ch.msgs;
      m.wording = true; renderChat();
      window.GhafDB.word(q.trim(), lang)
        .then((r) => { if (r && r.ai && r.text) { m.text = r.text; m.ai = true; } })
        .catch(() => { /* AI busy or offline: the rule answer stays */ })
        .finally(() => { m.wording = false; if (ch.msgs === msgs) renderChat(); });
    };
    const focusInput = () => document.getElementById("chat-q")?.focus();

    // Only messages added since the last draw animate in; the panel only grows in when it was just opened.
    const seen = ch.seen || 0;
    const opening = ch.open && !ch.wasOpen;
    ch.seen = ch.msgs.length;
    ch.wasOpen = ch.open;
    const msgEls = ch.msgs.map((m, i) => {
      const r = m.reply;
      return h("div", { class: `msg msg-${m.from}${i >= seen && i > 0 ? " new" : ""}` },
        h("p", {}, m.text),
        m.wording ? h("p", { class: "ai-tag ai-working" }, t.aiWorking) : m.ai ? h("p", { class: "ai-tag" }, t.aiTag) : null,
        r && r.suggestions ? h("div", { class: "chip-row" }, r.suggestions.map((s) => h("button", { type: "button", class: "mini",
          onclick: () => { const it = chatItems.find((x) => x.kind === s.kind && x.key === s.key); push(s.label, it ? C.answerItem(it, lang) : C.fallback(lang)); } }, s.label))) : null,
        r && r.handover ? h("button", { type: "button", class: "btn btn-primary btn-small",
          onclick: () => openTalk({ ...r.handover, answer: r.text, question: m.question }) }, t.talk) : null,
        r && r.topics ? h("div", {},
          h("div", { class: "chip-row" }, C.TOPICS.map((tp) => h("button", { type: "button", class: "mini", "aria-expanded": ch.topic === `${i}${tp.id}` ? "true" : "false",
            onclick: () => { ch.topic = ch.topic === `${i}${tp.id}` ? null : `${i}${tp.id}`; renderChat(); } }, tp.label[lang]))),
          C.TOPICS.filter((tp) => ch.topic === `${i}${tp.id}`).map((tp) => h("div", { class: "topic-qs" },
            tp.qs.map((x) => h("button", { type: "button", class: "link", onclick: () => ask(x[lang]) }, x[lang]))))) : null);
    });
    const log = h("div", { class: "chat-log", role: "log", "aria-live": "polite" }, msgEls);
    const input = h("input", { id: "chat-q", type: "text", maxlength: "300", autocomplete: "off", "aria-label": t.question });
    const panel = ch.open ? h("section", { class: `chat-panel${opening ? " opening" : ""}`, "aria-labelledby": "chat-h", dir: lang === "ar" ? "rtl" : "ltr" },
      h("div", { class: "chat-head" },
        h("h2", { id: "chat-h" }, t.chatTitle),
        h("button", { type: "button", class: "chat-x", "aria-label": t.close, onclick: () => { ch.open = false; renderChat(); document.getElementById("chat-fab")?.focus(); } }, "×")),
      h("p", { class: "chat-note" }, t.chatNote),
      log,
      h("form", { class: "chat-form", onsubmit: (e) => { e.preventDefault(); ask(input.value); } }, input, h("button", { type: "submit", class: "btn btn-primary btn-small" }, t.send)),
      h("div", { class: "chat-foot" },
        h("button", { type: "button", class: "link", onclick: () => { ch.msgs = null; renderChat(); focusInput(); } }, t.clearChat),
        h("button", { type: "button", class: "link", onclick: () => openTalk(null) }, t.talk))) : null;
    const hint = !ch.open && ch.hint ? h("div", { class: "chat-hint" },
      h("button", { type: "button", class: "link", onclick: () => { ch.open = true; ch.hint = false; renderChat(); focusInput(); } }, t.chatGreet),
      h("button", { type: "button", class: "chat-x", "aria-label": t.close, onclick: () => { ch.hint = false; renderChat(); } }, "×")) : null;
    const fab = h("button", { type: "button", id: "chat-fab", class: "chat-fab", "aria-label": t.openChat, "aria-expanded": ch.open ? "true" : "false",
      onclick: () => { ch.open = !ch.open; ch.hint = false; renderChat(); if (ch.open) focusInput(); } },
      h("span", { html: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>' }));
    dock.replaceChildren(...[panel, hint, fab].filter(Boolean));
    log.scrollTop = log.scrollHeight;
  }

  function onCheck(countryName) {
    const t = I.ui[state.lang];
    state.errors = R.validateForm(state.form, data);
    if (Object.keys(state.errors).length) {
      state.result = null;
      renderApp();
      document.getElementById("form-alert").textContent = t.fixErrors;
      document.querySelectorAll(".field.has-error").forEach((f) => playOnce(f, "nudge", 300));
      document.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    state.result = R.runCheck(state.form, data, state.lang, countryName);
    saveResult(state.result);
    renderResult();
    const box = document.getElementById("result");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  const ICON = {
    pass: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12.5l2.5 2.5L16 9.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    attention: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3l10 18H2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10v5M12 18v.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    person: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  };

  function renderResult() {
    const box = document.getElementById("result");
    if (!box) return;
    const r = state.result;
    if (!r) { box.replaceChildren(); box.hidden = true; return; }
    box.hidden = false;
    const t = I.ui[state.lang];
    const statusWord = (s) => (s === "handover" ? t.handoverS : t[s]);
    const row = (label, value, ltr) => h("div", { class: "kv" }, h("dt", {}, label), h("dd", ltr ? { dir: "ltr" } : {}, value));
    box.replaceChildren(
      h("div", { class: "card result" },
        h("div", { class: "result-head" },
          h("h2", {}, t.result),
          h("span", { class: `state state-${r.state.tone}` }, h("span", { html: ICON[r.state.tone] }), r.state.text)),
        h("dl", {},
          row(t.answer, r.answer),
          row(t.next, r.nextStep),
          row(t.handover, r.handover),
          row(t.source, r.sources.length ? r.sources.map((s) => s.split(" — ")[0]).join(" · ") : "—", true)),
        h("p", { class: "summary" }, r.summary),
        r.outcome === "handover" ? h("button", { type: "button", class: "btn btn-primary btn-small",
          onclick: () => openTalk({ who: r.who, why: r.why, answer: `${r.answer} ${r.nextStep}`, source: r.sources.map((s) => s.split(" — ")[0]).join(" · ") }) }, t.talk) : null,
        r.steps.length || r.personChecks.length
          ? h("details", {},
              h("summary", {}, t.steps),
              r.steps.map((s) => h("div", { class: "step" },
                h("p", { class: "step-title" }, `${s.title} — ${statusWord(s.status)}`),
                h("ul", {}, s.lines.map((x) => h("li", {}, x))),
                h("p", { class: "step-source", dir: "ltr" }, s.source))),
              r.personChecks.length ? h("div", { class: "step" },
                h("p", { class: "step-title" }, t.person),
                h("ul", {}, r.personChecks.map((x) => h("li", {}, x)))) : null)
          : null));
  }

  renderChoice();
})();
