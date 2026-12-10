// Screen for the eligibility pre-check. Plain JavaScript, no build step, no AI, no server.
(function () {
  const I = window.GhafI18n;
  const R = window.GhafRules;
  const data = window.GHAF_DATA;
  const samples = window.GhafSamples;
  const root = document.getElementById("app");

  const state = { lang: null, form: R.emptyForm(), errors: {}, result: null };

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
          h("button", { type: "button", class: "btn btn-primary", lang: "ar", onclick: () => choose("ar") }, "العربية"))));
    root.querySelector("button").focus();
  }

  function choose(lang) {
    state.lang = lang;
    state.result = null;
    renderApp();
    document.getElementById("title").focus();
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
      h("button", { type: "button", class: "sample", onclick: () => { state.form = s.form(lang); state.errors = {}; state.result = null; renderApp(); document.getElementById("check-btn")?.focus(); } },
        h("span", { class: "sample-name" }, s.name[lang]),
        h("span", { class: "sample-expect" }, s.expect[lang]))));

    root.replaceChildren(
      h("header", { class: "top" },
        h("div", { class: "wrap top-row" }, logo(lang),
          h("button", { type: "button", class: "btn btn-outline", lang: lang === "en" ? "ar" : "en",
            "aria-label": `${t.language}: ${t.switchTo}`,
            onclick: () => { state.lang = lang === "en" ? "ar" : "en"; state.result = null; renderApp(); } }, t.switchTo)),
        h("div", { class: "horizon" })),
      h("main", { class: "wrap stack" },
        h("div", {},
          h("h1", { id: "title", tabindex: "-1" }, t.title),
          h("p", { class: "muted" }, t.intro),
          h("p", { class: "note" }, t.noAI)),
        h("section", { "aria-labelledby": "samples-h" }, h("h2", { id: "samples-h" }, t.samples), sampleButtons),
        form,
        h("section", { id: "result", "aria-live": "polite", "aria-label": t.result })));
    form.querySelector('button[type="submit"]').id = "check-btn";
    renderResult();
  }

  function onCheck(countryName) {
    const t = I.ui[state.lang];
    state.errors = R.validateForm(state.form, data);
    if (Object.keys(state.errors).length) {
      state.result = null;
      renderApp();
      document.getElementById("form-alert").textContent = t.fixErrors;
      document.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    state.result = R.runCheck(state.form, data, state.lang, countryName);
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
