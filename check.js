// /check: the eligibility pre-check (Lovable customer_.check.tsx, PreCheck.tsx and ResultPanel.tsx).
// The four rule tables decide (rules.js). The browser shows the answer at once; the server re-runs the same
// check and saves the result, so the stored outcome never comes from the browser.
(async function () {
  const { h, icon, I, DB, R, data } = window.Ghaf;
  const G = window.Ghaf;
  const SAMPLES = window.GhafSamples;
  const params = new URLSearchParams(location.search);
  const mode = ["another", "company"].includes(params.get("mode")) ? params.get("mode") : null;
  const me = await DB.me();
  const signedIn = me.role === "customer";
  if (signedIn) G.setPrefill({ name: me.name, email: me.email });
  let lockedName = null;
  if (mode === "another" && signedIn) { try { lockedName = (await DB.myLatestBusiness()) || null; } catch { lockedName = null; } }

  G.header({ actions: (l) => [
    G.hbtn({ href: signedIn ? "account.html" : "./", label: I.ui[l].home, iconName: "home" }),
    G.hbtn({ onclick: () => G.openTalk(null), label: I.ui[l].talk, iconName: "msg", primary: true }),
    signedIn ? G.hbtn({ onclick: () => G.signOutTo("customer.html"), label: I.ui[l].logout, iconName: "logout" }) : null,
  ] });

  const state = { form: R.emptyForm(), businessName: lockedName || "", chosen: null, errors: {}, result: null, checking: false, details: false, drawn: false };
  const ID = { businessName: "bn", incorporation: "inc", linked: "linked", industry: "ind", otherIndustry: "oind", businessType: "bt", accounts: "acc",
    amount: "amt", regulator: "reg", license: "lic", holdsBank: "hb", docType: "doc", issue: "iss", expiry: "exp" };
  const L = () => G.lang;
  const sortedCountries = () => [...data.countries].map((c) => [c.code, G.countryName(c.code)])
    .sort((a, b) => a[1].localeCompare(b[1], L() === "ar" ? "ar" : "en"));

  // ---------- Form ----------
  function fieldWrap(key, label, control, { full = false, note = null } = {}) {
    const u = I.ui[L()];
    const err = h("p", { class: "err", id: `${ID[key]}-err`, role: "alert", hidden: !state.errors[key] }, I.fieldErr[L()][key] || u.invalid);
    return h("div", { class: `field${full ? " full" : ""}`, "data-key": key },
      h("label", { for: ID[key] }, label), control, note, err);
  }
  const ariaErr = (key) => (state.errors[key] ? { "aria-invalid": "true", "aria-describedby": `${ID[key]}-err` } : {});
  function select(key, options, ph, extra = {}) {
    return h("select", { id: ID[key], class: "in", ...ariaErr(key), ...extra,
      onchange: extra.onchange || ((e) => { state.form[key] = e.target.value; changed(key); }) },
      h("option", { value: "" }, ph), options.map(([v, label]) => h("option", { value: v, selected: state.form[key] === v }, label)));
  }
  function changed(key) {
    if (state.errors[key]) {
      delete state.errors[key];
      const el = document.getElementById(ID[key]);
      el?.removeAttribute("aria-invalid"); el?.removeAttribute("aria-describedby");
      const err = document.getElementById(`${ID[key]}-err`); if (err) err.hidden = true;
    }
    if (state.result) { state.result = null; drawResult(); }
  }

  // Arabic-Indic (٠-٩) and Persian (۰-۹) digits typed on an Arabic keyboard become Western digits (Doc06 B3).
  const toLatin = (v) => v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6F0));
  function groupHead(n, title, src) {
    return h("div", { class: "group-head" }, h("span", { class: "num", "aria-hidden": "true" }, String(n)), h("h2", {}, title), h("span", { class: "src", dir: "ltr" }, src));
  }

  function buildForm() {
    const u = I.ui[L()], p = I.page[L()], f = state.form;
    // Group 1
    const locked = mode === "another" && !!lockedName;
    const bn = h("input", { id: "bn", class: "in", maxlength: "200", value: state.businessName, readonly: locked, "aria-describedby": locked ? "bn-note" : null,
      oninput: (e) => { state.businessName = e.target.value; if (state.result) { state.result = null; drawResult(); } } });
    const chipList = h("ul", { class: "chips", "aria-live": "polite" });
    const drawChips = () => chipList.replaceChildren(...f.linked.map((code) => h("li", { class: "chip" }, G.countryName(code),
      h("button", { type: "button", class: "chip-x", "aria-label": `${u.remove} ${G.countryName(code)}`,
        onclick: () => { f.linked = f.linked.filter((c) => c !== code); changed("linked"); drawChips(); document.getElementById("linked").focus(); } }, "×"))));
    drawChips();
    const linked = h("select", { id: "linked", class: "in", ...ariaErr("linked"), onchange: (e) => {
      const v = e.target.value; if (v && !f.linked.includes(v)) { f.linked = [...f.linked, v]; changed("linked"); drawChips(); } e.target.value = ""; } },
      h("option", { value: "" }, u.addCountry), sortedCountries().map(([c, n]) => h("option", { value: c }, n)));

    // Group 2
    const oind = h("input", { id: "oind", class: "in", maxlength: "200", value: f.otherIndustry, ...ariaErr("otherIndustry"),
      oninput: (e) => { f.otherIndustry = e.target.value; changed("otherIndustry"); } });
    const oindWrap = fieldWrap("otherIndustry", u.otherIndustryLabel, oind, { full: true });
    oindWrap.hidden = f.industry !== R.OTHER;
    const ind = select("industry", [...data.industries.map((i) => [i.industry, I.tr(I.industryAr, i.industry, L())]), [R.OTHER, u.otherIndustry]], u.choosePh,
      { onchange: (e) => { f.industry = e.target.value; changed("industry"); oindWrap.hidden = f.industry !== R.OTHER; if (!oindWrap.hidden) oind.focus(); } });
    const amtNote = h("p", { class: "hint", dir: "ltr" }, f.amount ? `AED ${Number(f.amount).toLocaleString("en-US")}` : "");
    const amt = h("input", { id: "amt", class: "in", inputmode: "numeric", dir: "ltr", maxlength: "15", value: f.amount, ...ariaErr("amount"),
      oninput: (e) => { const v = toLatin(e.target.value).replace(/[^0-9]/g, ""); e.target.value = v; f.amount = v; amtNote.textContent = v ? `AED ${Number(v).toLocaleString("en-US")}` : ""; changed("amount"); } });
    const accErr = h("p", { class: "err", id: "acc-err", role: "alert", hidden: !state.errors.accounts }, I.fieldErr[L()].accounts);
    const accounts = h("fieldset", { class: "field full", id: "acc", "data-key": "accounts", ...(state.errors.accounts ? { "aria-describedby": "acc-err" } : {}) },
      h("legend", {}, u.account),
      h("div", { class: "tiles" }, data.accounts.map((a) => h("label", { class: "tick" },
        h("input", { type: "checkbox", value: a.account, checked: f.accounts.includes(a.account),
          onchange: (e) => { f.accounts = e.target.checked ? [...f.accounts, a.account] : f.accounts.filter((x) => x !== a.account); changed("accounts"); } }),
        I.tr(I.accountAr, a.account, L())))), accErr);
    const hb = h("fieldset", { class: "field full", id: "hb", "data-key": "holdsBank" }, h("legend", {}, u.holdsBank),
      h("div", { class: "radios" }, [["yes", u.yes], ["no", u.no]].map(([v, label]) => h("label", { class: "radio-pill" },
        h("input", { type: "radio", name: "hb", value: v, checked: f.holdsBank === v, onchange: () => { f.holdsBank = v; changed("holdsBank"); } }), label))));

    // Group 3
    const doc = select("docType", data.documents.map((d) => [`${d.document_code}|${d.document_type}`, I.tr(I.documentAr, d.document_type, L())]), u.choosePh);
    const date = (key) => h("input", { id: ID[key], class: "in", type: "date", dir: "ltr", min: "2015-01-01", max: "2040-12-31", value: f[key], ...ariaErr(key),
      oninput: (e) => { f[key] = e.target.value; changed(key); } });

    const check = h("button", { type: "submit", class: "btn btn-primary", id: "check-btn" }, u.check);
    const form = h("form", { class: `card form-card${state.drawn ? "" : " rise"}`, style: "--d:100ms", novalidate: true, onsubmit: (e) => { e.preventDefault(); onCheck(); } },
      h("section", { class: "group" }, groupHead(1, p.group1, "Doc07 §2.2"),
        h("div", { class: "grid2" },
          fieldWrap("businessName", u.businessName, bn, { note: locked ? h("p", { class: "hint", id: "bn-note" }, p.lockedNote) : null }),
          fieldWrap("incorporation", u.incorporation, select("incorporation", sortedCountries(), u.choosePh)),
          fieldWrap("linked", u.linked, h("div", { style: "display:grid;gap:.4rem" }, linked, chipList), { full: true }))),
      h("section", { class: "group" }, groupHead(2, p.group2, "Doc07 §2.3–2.4"),
        h("div", { class: "grid2" },
          fieldWrap("industry", u.industry, ind), oindWrap,
          fieldWrap("businessType", u.businessType, select("businessType", R.BUSINESS_TYPES.map((b) => [b, I.tr(I.businessTypeAr, b, L())]), u.choosePh)),
          fieldWrap("amount", u.amount, amt, { note: amtNote }),
          accounts,
          fieldWrap("regulator", u.regulator, select("regulator", [...R.regulatorOptions(data).map((r) => [r, I.tr(I.regulatorAr, r, L())]), [R.OTHER, u.other]], u.choosePh)),
          fieldWrap("license", u.license, h("input", { id: "lic", class: "in", dir: "ltr", maxlength: "100", value: f.license, ...ariaErr("license"),
            oninput: (e) => { const v = toLatin(e.target.value); if (v !== e.target.value) e.target.value = v; f.license = v; changed("license"); } })),
          hb)),
      h("section", { class: "group" }, groupHead(3, p.group3, "Doc07 §3"),
        h("div", { class: "grid2" },
          fieldWrap("docType", u.docType, doc, { full: true }),
          fieldWrap("issue", u.issue, date("issue")),
          fieldWrap("expiry", u.expiry, date("expiry")))),
      h("div", { class: "form-foot" }, check, h("p", { class: "dim small" }, p.nothingHere)));
    return form;
  }

  // ---------- Result (ResultPanel) ----------
  const LABELS = {
    en: { answer: "Answer", next: "Next step", handover: "Hand-over", source: "Source", steps: "Steps", person: "For a person to check", ok: "Passes", not_met: "Not met",
      ask: "Needs information", handoverS: "Stopped: a person decides", person_s: "Person checks", skipped: "Not checked" },
    ar: { answer: "الإجابة", next: "الخطوة التالية", handover: "الإحالة", source: "المصدر", steps: "الخطوات", person: "يتحقق منه موظف", ok: "مستوفى", not_met: "غير مستوفى",
      ask: "معلومات ناقصة", handoverS: "توقف: يقرر موظف", person_s: "فحص موظف", skipped: "لم يُفحص" },
  };
  const unique = (a) => [...new Set(a)];
  function drawResult() {
    const aside = document.getElementById("result");
    if (!aside) return;
    const u = I.ui[L()], p = I.page[L()], lb = LABELS[L()], r = state.result;
    aside.classList.toggle("empty", !r);
    if (!r) {
      aside.replaceChildren(h("p", { class: "r-label" }, u.result),
        h("div", { class: "r-empty" }, h("span", { class: "tile" }, icon("clip")), h("p", { style: "font-weight:650" }, p.resultEmpty), h("p", { class: "dim small" }, p.resultEmptyText)));
      return;
    }
    const toneIcon = { pass: "check", info: "help", person: "user" }[r.badge.tone];
    const sub = r.who ? [r.who, (r.why || "").replace(/\.$/, "")].filter(Boolean).join(" · ") : r.handover;
    const marks = R.stepWorst(r.steps).map((s) => {
      if (!s) return "none";
      if (["ok", "skipped", "person"].includes(s.status)) return "ok";
      return s.status;
    });
    const markIcon = { ok: icon("check"), not_met: icon("x"), ask: icon("help"), handover: icon("arrowEnd"), none: "–" };
    const tables = unique(r.steps.map((s) => s.source.split(" — ")[0].split(" (")[0]));
    const detailsId = "r-details";
    const statusLabel = (s) => (s === "handover" ? lb.handoverS : s === "person" ? lb.person_s : lb[s]);
    const showToggle = r.steps.length || r.personChecks.length;
    const details = h("div", { class: `collapse${state.details ? " open" : ""}`, id: detailsId, inert: !state.details },
      h("div", {}, h("div", { class: "steps" },
        h("h3", { class: "h2", style: "font-size:.9rem;color:var(--glow)" }, lb.steps),
        r.steps.map((s) => h("div", { class: "step" },
          h("p", { style: "font-weight:600" }, `${s.title} — ${statusLabel(s.status)}`),
          h("ul", {}, s.lines.map((x) => h("li", {}, x))),
          h("p", { class: "s-src mono", dir: "ltr" }, s.source))),
        r.personChecks.length ? [h("h3", { class: "h2", style: "font-size:.9rem;color:var(--glow)" }, lb.person), h("ul", { class: "small", style: "margin:0;padding-inline-start:1.1rem" }, r.personChecks.map((x) => h("li", {}, x)))] : null)));
    const toggle = showToggle ? h("button", { type: "button", class: "btn btn-ghost btn-sm", "aria-expanded": state.details ? "true" : "false", "aria-controls": detailsId,
      onclick: () => { state.details = !state.details; details.classList.toggle("open", state.details); details.inert = !state.details;
        toggle.setAttribute("aria-expanded", state.details ? "true" : "false"); toggle.textContent = state.details ? u.hideDetails : u.showDetails; } },
      state.details ? u.hideDetails : u.showDetails) : null;
    aside.replaceChildren(h("p", { class: "r-label" }, u.result),
      h("section", { class: "result-panel", "aria-label": u.result, "aria-live": "polite" },
        h("div", { class: `status ${r.badge.tone}` }, h("span", { class: "ic" }, icon(toneIcon)),
          h("div", {}, h("b", {}, p.outcome[r.outcome]), h("p", {}, sub))),
        h("ol", { class: "tracker", "aria-label": p.tracker }, p.stepNames.map((n, i) => h("li", {},
          h("span", { class: `mk ${marks[i]}`, "aria-hidden": "true" }, markIcon[marks[i]]), n, h("span", { class: "visually-hidden" }, `: ${p.stepMark[marks[i]]}`)))),
        h("p", { class: "visually-hidden" }, r.summary),
        h("dl", { class: "kv" },
          h("div", {}, h("dt", {}, lb.answer), h("dd", {}, r.answer)),
          h("div", {}, h("dt", {}, lb.next), h("dd", {}, r.nextStep)),
          h("div", {}, h("dt", {}, lb.handover), h("dd", {}, r.handover)),
          h("div", {}, h("dt", {}, lb.source), h("dd", {}, tables.length ? tables.map((t) => h("code", { class: "src-chip", dir: "ltr" }, t)) : "—"))),
        h("div", { class: "r-actions" },
          r.badge.tone === "person" ? h("button", { type: "button", class: "btn btn-primary btn-sm", onclick: () => G.openTalk({ answer: `${r.answer} ${r.nextStep}`,
            source: unique(r.steps.map((s) => s.source.split(" — ")[0])).join(" · "), why: r.why || "", who: r.who || "" }) }, u.talk) : null,
          toggle),
        details));
  }

  // ---------- Check ----------
  function onCheck() {
    const errors = R.validateForm(state.form, data);
    if (Object.keys(errors).length) {
      state.errors = errors; state.result = null;
      drawAll();
      const first = Object.keys(ID).find((k) => errors[k]);
      for (const k of Object.keys(errors)) {
        const wrap = document.querySelector(`[data-key="${k}"]`);
        if (wrap) { wrap.classList.remove("shake"); void wrap.offsetWidth; wrap.classList.add("shake"); }
      }
      const el = document.getElementById(ID[first]);
      (el && el.tagName === "FIELDSET" ? el.querySelector("input") : el)?.focus();
      return;
    }
    state.checking = true;
    const btn = document.getElementById("check-btn");
    btn.disabled = true; btn.setAttribute("aria-busy", "true");
    btn.replaceChildren(h("span", { class: "spin", "aria-hidden": "true" }), I.ui[L()].checking);
    setTimeout(() => {
      state.result = R.runCheck(state.form, data, L(), (c) => G.countryName(c));
      state.details = false; state.checking = false;
      btn.disabled = false; btn.removeAttribute("aria-busy"); btn.textContent = I.ui[L()].check;
      drawResult();
      // The server re-runs the check and stores the result (errors are only logged).
      // An empty form (no country chosen) is not saved: there is nothing for staff to review.
      if (state.form.incorporation) DB.saveResult(state.form, state.businessName, L()).catch((e) => console.warn("result not saved", e));
      if (window.matchMedia("(max-width: 61.25rem)").matches) {
        const res = document.getElementById("result");
        res.scrollIntoView({ behavior: G.reduced() ? "auto" : "smooth", block: "start" });
        // Some browsers drop smooth scrolling; make sure the result ends up on screen.
        setTimeout(() => { if (Math.abs(res.getBoundingClientRect().top) > 160) res.scrollIntoView({ block: "start" }); }, 700);
      }
    }, 250);
  }

  // ---------- Page ----------
  function drawAll() {
    const u = I.ui[L()], p = I.page[L()];
    const banner = mode ? h("p", { role: "status", class: `banner${state.drawn ? "" : " rise"}` }, icon("clip"),
      mode === "another" ? (lockedName ? p.bannerAnother(lockedName) : p.bannerAnotherNone) : p.bannerCompany) : null;
    const samples = mode === "another" ? null : h("section", { class: state.drawn ? "" : "rise", style: "--d:60ms;display:grid;gap:.7rem" },
      h("h2", { class: "h2", style: "font-size:.92rem" }, u.samples),
      h("div", { class: "samples" }, SAMPLES.map((s, i) => {
        const f = s.form(L());
        return h("button", { type: "button", class: "sample", "aria-pressed": state.chosen === i ? "true" : "false", onclick: () => {
          state.chosen = i; state.form = s.form(L()); state.businessName = s.name[L()]; state.errors = {}; state.result = null;
          drawAll();
          const card = document.querySelector(".form-card");
          card.classList.add("flash"); setTimeout(() => card.classList.remove("flash"), 300);
        } }, h("span", { class: "tile" }, icon("building")),
          h("span", {}, h("b", {}, s.name[L()]), h("span", { class: "sub" },
            `${I.tr(I.businessTypeAr, f.businessType, L())} · ${f.industry === R.OTHER ? f.otherIndustry : I.tr(I.industryAr, f.industry, L())}`)));
      })));
    document.getElementById("main").replaceChildren(h("div", { class: "page" },
      banner,
      h("div", { class: state.drawn ? "" : "rise", style: "display:grid;gap:.8rem;justify-items:start" },
        h("p", { class: "eyebrow" }, p.eyebrowCheck),
        h("h1", { class: "h1" }, u.title),
        h("p", { class: "lead" }, u.intro),
        h("p", { class: "ai-pill" }, p.aiPill)),
      samples,
      h("div", { class: "check-grid" }, buildForm(),
        h("aside", { id: "result", class: `card result-aside${state.drawn ? "" : " rise"}`, style: "--d:140ms" }))));
    drawResult();
    state.drawn = true;
  }
  drawAll();
  // A language change clears the result (it is worded in the old language) and redraws the form.
  G.onLang(() => { state.result = null; drawAll(); });
  G.mountChat();
})();
