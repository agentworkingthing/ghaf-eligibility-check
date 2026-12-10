// Eligibility check: decided only by the four rule tables. No AI.
// Follows the eligibility-check skill: country, industry, account, documents, in order.
// Stops at the first hand-over and says who decides (CLAUDE.md "Stop and hand over").
window.GhafRules = (function () {
  const { tr, accountAr, documentAr, industryAr, validConditionAr } = window.GhafI18n;

  const SRC = {
    country: "eligibility_countries (country, group, open_account, receive_payments_from, send_payments_to, basis) — Doc07 §2.2, App. A",
    industry: "eligibility_industries (industry, status) — Doc07 §2.3, App. B",
    account: "account_rules (account, who_can_hold, monthly_amount_over_aed, can_open_alone, must_open_with, needs_from_form, accepted_regulators) — Doc07 §2.4; Doc01 §1.2, §2.2, §3.2",
    document: "document_rules (document_type, who_sends, valid_condition, min_days_before_expiry, issued_within_months) — Doc07 §3",
  };

  const OTHER = "__other";
  const BUSINESS_TYPES = [
    "Trading or services company",
    "Technology or online commerce company",
    "Licensed payment or financial firm",
    "Investment fund or asset manager",
    "Other",
  ];

  const emptyForm = () => ({
    incorporation: "", linked: [], industry: "", otherIndustry: "", businessType: "", accounts: [],
    amount: "", regulator: "", license: "", holdsBank: "", docType: "", issue: "", expiry: "",
  });

  const L = (lang, en, ar) => (lang === "ar" ? ar : en);
  const num = (n) => n.toLocaleString("en-US"); // Western digits in both languages (Doc06 B3).

  function parseDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((s || "").trim());
    if (!m) return null;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCMonth() === +m[2] - 1 ? d : null;
  }
  const dayUTC = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const fmt = (d) => d.toISOString().slice(0, 10);

  function regulatorOptions(data) {
    const out = [];
    for (const a of data.accounts) for (const r of (a.accepted_regulators || "").split(";")) {
      const v = r.trim();
      if (v && !out.includes(v)) out.push(v);
    }
    return out;
  }

  // Input check. Empty fields are not errors: the check asks for missing facts instead.
  function validateForm(form, data) {
    const e = {};
    const has = (list, pred) => list.some(pred);
    if (form.incorporation && !has(data.countries, (c) => c.code === form.incorporation)) e.incorporation = "invalid";
    if (form.linked.some((c) => !has(data.countries, (x) => x.code === c))) e.linked = "invalid";
    if (form.industry && form.industry !== OTHER && !has(data.industries, (i) => i.industry === form.industry)) e.industry = "invalid";
    if (form.industry === OTHER && form.otherIndustry.trim() && (form.otherIndustry.match(/\p{L}/gu) || []).length < 3) e.otherIndustry = "invalid";
    if (form.businessType && !BUSINESS_TYPES.includes(form.businessType)) e.businessType = "invalid";
    if (form.accounts.some((a) => !has(data.accounts, (x) => x.account === a))) e.accounts = "invalid";
    if (form.amount && !/^[0-9]+$/.test(form.amount)) e.amount = "invalid";
    if (form.regulator && form.regulator !== OTHER && !regulatorOptions(data).includes(form.regulator)) e.regulator = "invalid";
    if (form.license && !/^[\p{L}0-9-]+$/u.test(form.license)) e.license = "invalid";
    if (form.docType && !has(data.documents, (d) => `${d.document_code}|${d.document_type}` === form.docType)) e.docType = "invalid";
    const iss = form.issue ? parseDate(form.issue) : null;
    const exp = form.expiry ? parseDate(form.expiry) : null;
    if (form.issue && !iss) e.issue = "invalid";
    if (form.expiry && !exp) e.expiry = "invalid";
    if (iss && exp && exp < iss) e.expiry = "expiryBeforeIssue";
    return e;
  }

  function runSteps(form, data, lang, countryName, today) {
    const steps = [];
    const t = { country: L(lang, "1. Country", "1. الدولة"), industry: L(lang, "2. Industry", "2. القطاع"), account: L(lang, "3. Account", "3. الحساب") };
    const SCO = L(lang, "Senior compliance officer", "كبير مسؤولي الامتثال");
    const CO = L(lang, "Compliance officer", "مسؤول الامتثال");
    const none = L(lang, "None.", "لا يوجد.");

    // Missing facts: ask, never assume (CLAUDE.md "How to answer"; skill "Input").
    const industryValue = form.industry === OTHER ? form.otherIndustry.trim() : form.industry;
    const missing = [];
    if (!form.incorporation) missing.push(L(lang, "the country of incorporation", "بلد التأسيس"));
    if (!industryValue) missing.push(L(lang, "the industry", "القطاع"));
    if (form.accounts.length === 0) missing.push(L(lang, "the account wanted", "الحساب المطلوب"));
    if (missing.length) {
      return {
        outcome: "ask", steps, personChecks: [], handover: none,
        answer: L(lang, `I need ${missing.join(", ")} before I can check.`, `أحتاج إلى ${missing.join("، ")} قبل التحقق.`),
        nextStep: L(lang, "Fill in the missing fields, then press Check again.", "يُرجى إكمال الحقول الناقصة ثم الضغط على «التحقق» مرة أخرى."),
      };
    }

    const stop = (step, who, why) => {
      steps.push(step);
      return {
        outcome: "handover", steps, personChecks: [], who, why,
        answer: L(lang, `The policy needs a person to decide this: ${why}`, `تتطلب السياسة أن يقرر موظف في هذا: ${why}`),
        nextStep: L(lang, `A ${who.toLowerCase()} will review the application. You can ask for a person at any time.`, `سيراجع ${who} الطلب. ويمكن طلب التحدث إلى موظف في أي وقت.`),
        handover: `${who} — ${why}`,
      };
    };

    // 1. Country (eligibility_countries).
    const byCode = new Map(data.countries.map((c) => [c.code, c]));
    const inc = byCode.get(form.incorporation);
    const incName = countryName(form.incorporation);
    if (!inc) return stop({ title: t.country, status: "handover", lines: [L(lang, `${incName} is not in the table.`, `${incName} غير موجودة في الجدول.`)], source: SRC.country }, CO, L(lang, `the country of incorporation, ${incName}, is not in the table.`, `بلد التأسيس، ${incName}، غير موجود في الجدول.`));
    const yn = (v) => L(lang, v, v === "Yes" ? "نعم" : "لا");
    const incLine = L(lang, `Incorporated in ${incName}: Group ${inc.group}, open account ${inc.open_account}. Basis: ${inc.basis}.`, `التأسيس في ${incName}: المجموعة ${inc.group}، فتح حساب: ${yn(inc.open_account)}.`);
    // Kuwait: the table's basis says a senior compliance officer approves each new account (Doc07 App. A).
    if (/senior compliance officer/i.test(inc.basis || "")) {
      return stop({ title: t.country, status: "handover", lines: [incLine], source: SRC.country }, SCO, L(lang, `a senior compliance officer approves each new account for a business incorporated in ${incName}.`, `يوافق كبير مسؤولي الامتثال على كل حساب جديد لشركة مؤسسة في ${incName}.`));
    }
    if (inc.group !== "A") {
      return stop({ title: t.country, status: "handover", lines: [incLine], source: SRC.country }, CO, L(lang, `${incName} is in Group ${inc.group}, where the table says Ghaf does not open an account.`, `${incName} في المجموعة ${inc.group}، ولا يسمح الجدول بفتح حساب لها.`));
    }
    const countryLines = [incLine];
    for (const code of form.linked) {
      const c = byCode.get(code);
      const n = countryName(code);
      if (!c) return stop({ title: t.country, status: "handover", lines: [...countryLines, L(lang, `${n} is not in the table.`, `${n} غير موجودة في الجدول.`)], source: SRC.country }, CO, L(lang, `${n} (office, owner, customer or supplier) is not in the table.`, `${n} (مكتب أو مالك أو عميل أو مورد) غير موجودة في الجدول.`));
      const line = L(lang, `${n}: Group ${c.group}; receive payments from ${c.receive_payments_from}, send payments to ${c.send_payments_to}.`, `${n}: المجموعة ${c.group}؛ استلام المدفوعات منها: ${yn(c.receive_payments_from)}، إرسال المدفوعات إليها: ${yn(c.send_payments_to)}.`);
      if (c.group === "D") return stop({ title: t.country, status: "handover", lines: [...countryLines, line], source: SRC.country }, CO, L(lang, `${n} (office, owner, customer or supplier) is in Group D. Basis: ${c.basis}.`, `${n} (مكتب أو مالك أو عميل أو مورد) في المجموعة D.`));
      countryLines.push(line);
    }
    steps.push({ title: t.country, status: "ok", lines: countryLines, source: SRC.country });

    // 2. Industry (eligibility_industries). Not on the table = standard conditions (Doc07 §2.3).
    const ind = form.industry === OTHER ? undefined : data.industries.find((i) => i.industry === form.industry);
    const indName = form.industry === OTHER ? industryValue : tr(industryAr, form.industry, lang);
    if (ind && ind.status === "Refused") return stop({ title: t.industry, status: "handover", lines: [L(lang, `${indName}: Refused.`, `${indName}: مرفوض في الجدول.`)], source: SRC.industry }, CO, L(lang, `the table lists ${indName} as an industry Ghaf does not accept.`, `يدرج الجدول «${indName}» ضمن القطاعات التي لا يقبلها بنك غاف.`));
    if (ind && ind.status === "Higher risk") return stop({ title: t.industry, status: "handover", lines: [L(lang, `${indName}: Higher risk.`, `${indName}: مرتفع المخاطر.`)], source: SRC.industry }, SCO, L(lang, `the table lists ${indName} as a higher-risk industry.`, `يدرج الجدول «${indName}» ضمن القطاعات مرتفعة المخاطر.`));
    steps.push({ title: t.industry, status: "ok", lines: [L(lang, `${indName} is not on the table, so standard conditions apply.`, `«${indName}» غير موجود في الجدول، لذا تنطبق الشروط العادية.`)], source: SRC.industry });

    // 3. Account (account_rules). Licensed financial firms and funds are Higher risk, so they stopped at step 2.
    const isFinancialFirm = !!ind && /^Licensed (money|payment|virtual|investment|crowdfunding)/.test(ind.industry);
    const isFund = !!ind && ind.industry === "Investment funds";
    const amount = form.amount ? Number(form.amount) : null;
    const accLines = [];
    const unmet = [];
    let askAmount = false;
    let personRegulator = false;
    for (const name of form.accounts) {
      const rule = data.accounts.find((a) => a.account === name);
      const an = tr(accountAr, name, lang);
      if (!rule) { unmet.push(L(lang, `${an} is not in the table.`, `${an} غير موجود في الجدول.`)); continue; }
      const problems = [];
      if (/licensed financial firm/i.test(rule.who_can_hold || "")) {
        const limit = rule.monthly_amount_over_aed;
        const overLimit = limit != null && amount != null && amount > limit;
        if (limit != null && amount == null && !isFinancialFirm) askAmount = true;
        else if (!isFinancialFirm && !overLimit) {
          problems.push(limit != null
            ? L(lang, `held by a licensed financial firm, or a business receiving or sending more than AED ${num(limit)} a month; the amount given is AED ${num(amount || 0)}.`, `تحمله شركة مالية مرخّصة، أو شركة تستلم أو ترسل أكثر من ${num(limit)} درهم شهريًا؛ المبلغ المذكور ${num(amount || 0)} درهم.`)
            : L(lang, "held only by a licensed financial firm; the industry given is not one.", "لا تحمله إلا شركة مالية مرخّصة، والقطاع المذكور ليس كذلك."));
        }
      }
      if (rule.must_open_with) {
        const partners = rule.must_open_with.split(/\s+or\s+/i).map((s) => s.trim());
        const aloneOk = /investment fund/i.test(rule.can_open_alone || "") && isFund;
        if (!aloneOk && !partners.some((p) => form.accounts.includes(p))) {
          problems.push(L(lang, `must be opened with a ${partners.join(" or a ")}.`, `يجب فتحه مع ${partners.map((p) => tr(accountAr, p, lang)).join(" أو ")}.`));
        }
      }
      if (rule.needs_from_form && /regulator/i.test(rule.needs_from_form)) {
        const reg = form.regulator.trim();
        if (!reg || !form.license.trim()) problems.push(L(lang, "needs the regulator and license number from the form.", "يتطلب ذكر الجهة الرقابية ورقم الترخيص في النموذج."));
        else {
          const accepted = (rule.accepted_regulators || "").split(";").map((s) => s.trim().toLowerCase());
          if (/^the /i.test(reg) && accepted.includes(reg.toLowerCase())) personRegulator = true;
          else if (!accepted.includes(reg.toLowerCase())) problems.push(L(lang, "the regulator given is not in accepted_regulators; a person checks it and that the license is valid.", "الجهة الرقابية المذكورة ليست ضمن القائمة المقبولة؛ يتحقق موظف منها ومن سريان الترخيص."));
        }
      }
      if (problems.length) unmet.push(`${an}: ${problems.join(" ")}`);
      else accLines.push(L(lang, `${an}: meets who_can_hold, must_open_with and needs_from_form.`, `${an}: يستوفي شروط الجدول.`));
    }
    if (askAmount) {
      steps.push({ title: t.account, status: "ask", lines: accLines, source: SRC.account });
      return { outcome: "ask", steps, personChecks: [], handover: none,
        answer: L(lang, "I need the expected monthly amount to check the Treasury account.", "أحتاج إلى المبلغ الشهري المتوقع للتحقق من حساب الخزينة."),
        nextStep: L(lang, "Enter the expected monthly amount in AED, then press Check again.", "يُرجى إدخال المبلغ الشهري المتوقع بالدرهم ثم الضغط على «التحقق» مرة أخرى.") };
    }
    steps.push({ title: t.account, status: unmet.length ? "not_met" : "ok", lines: [...accLines, ...unmet], source: SRC.account });

    // 4. Documents (document_rules): list them by who_sends, then check the one given.
    const appliesTo = (who) => {
      switch (who) {
        case "Every applicant": return true;
        case "Every applicant that holds a bank account": return form.holdsBank === "yes";
        case "Businesses incorporated outside the UAE": return form.incorporation !== "AE";
        case "Licensed financial firms": return isFinancialFirm;
        case "Licensed financial firms and investment funds": return isFinancialFirm || isFund;
        case "Investment funds": return isFund;
        case "Businesses in a higher-risk industry": return !!ind && ind.status === "Higher risk";
        default: return false;
      }
    };
    const toSend = data.documents.filter((d) => appliesTo(d.who_sends));
    // Rows sharing a document_code (ADR: tenancy contract or utility bill) are alternatives: send one.
    const byCodeDocs = new Map();
    for (const d of toSend) byCodeDocs.set(d.document_code, [...(byCodeDocs.get(d.document_code) || []), tr(documentAr, d.document_type, lang)]);
    const toSendNames = [...byCodeDocs.values()].map((names) => names.join(L(lang, " or ", " أو ")));
    const docLines = [...toSendNames];
    if (form.holdsBank === "") docLines.push(L(lang, "Bank statements are needed only if the business holds a bank account; that question is not answered.", "كشوف الحساب مطلوبة فقط إذا كان لدى الشركة حساب مصرفي، ولم تتم الإجابة عن هذا السؤال."));
    steps.push({ title: L(lang, "4. Documents to send", "4. المستندات المطلوبة"), status: "ok", lines: docLines, source: SRC.document });

    const personChecks = [];
    if (personRegulator) personChecks.push(L(lang, "Regulator: a person confirms the financial regulator and that it is in a Group A country.", "الجهة الرقابية: يتأكد موظف من الجهة الرقابية المالية وأنها في دولة من المجموعة A."));
    const docIssues = [];
    const checkTitle = L(lang, "4. Document check", "4. فحص المستند");
    if (!form.docType) {
      steps.push({ title: checkTitle, status: "skipped", lines: [L(lang, "No document chosen, so no document was checked.", "لم يُختر أي مستند، لذا لم يُفحص أي مستند.")], source: SRC.document });
    } else {
      const [code, type] = form.docType.split("|");
      const doc = data.documents.find((d) => d.document_code === code && d.document_type === type);
      const dn = tr(documentAr, doc.document_type, lang);
      const lines = [];
      const now = dayUTC(today);
      let short = "";
      if (doc.min_days_before_expiry != null) {
        const exp = parseDate(form.expiry);
        if (!exp) { short = short || L(lang, "date missing", "تاريخ ناقص"); docIssues.push(L(lang, "The expiry date is missing.", "تاريخ الانتهاء ناقص.")); }
        else {
          const days = Math.round((exp.getTime() - now) / 86400000);
          const need = doc.min_days_before_expiry;
          const ok = need === 0 ? days >= 0 : days >= need;
          if (!ok) short = short || (days < 0 ? L(lang, "expired", "منتهي") : L(lang, "expires too soon", "قريب الانتهاء"));
          (ok ? lines : docIssues).push(L(lang, `Expiry ${fmt(exp)}: ${days} days from today; needs ${need === 0 ? "not expired" : `${need} days or more`}.`, `الانتهاء ${fmt(exp)}: بعد ${days} يومًا من اليوم؛ المطلوب ${need === 0 ? "ألا يكون منتهيًا" : `${need} يومًا أو أكثر`}.`));
        }
      }
      if (doc.issued_within_months != null) {
        const iss = parseDate(form.issue);
        if (!iss) { short = short || L(lang, "date missing", "تاريخ ناقص"); docIssues.push(L(lang, "The issue date is missing.", "تاريخ الإصدار ناقص.")); }
        else {
          const limit = new Date(now);
          limit.setUTCMonth(limit.getUTCMonth() - doc.issued_within_months);
          const ok = iss.getTime() >= limit.getTime() && iss.getTime() <= now;
          if (!ok) short = short || L(lang, "too old", "قديم");
          (ok ? lines : docIssues).push(L(lang, `Issued ${fmt(iss)}; must be issued within ${doc.issued_within_months} months before today (on or after ${fmt(limit)}).`, `صدر في ${fmt(iss)}؛ يجب أن يصدر خلال ${doc.issued_within_months} شهرًا قبل اليوم (في ${fmt(limit)} أو بعده).`));
        }
      }
      if (doc.min_days_before_expiry == null && doc.issued_within_months == null) lines.push(L(lang, "The table sets no date check for this document.", "لا يحدد الجدول أي فحص للتواريخ لهذا المستند."));
      if (doc.valid_condition) personChecks.push(L(lang, `Valid: ${doc.valid_condition}.`, `ساري: ${tr(validConditionAr, doc.valid_condition, "ar")}.`));
      personChecks.push(
        L(lang, "Readable: every page is included, the whole page is visible, every word and number can be read.", "مقروء: كل الصفحات موجودة، والصفحة ظاهرة بالكامل، وكل كلمة ورقم واضح."),
        L(lang, "Current: the dates pass the checks above on the day it is sent.", "حديث: التواريخ تجتاز الفحوص أعلاه في يوم الإرسال."),
        L(lang, `The right document: it is the ${doc.document_type.toLowerCase()}, the business name matches the form, and it is in Arabic or English or has a certified translation.`, `المستند الصحيح: هو ${dn}، واسم الشركة مطابق للنموذج، وهو بالعربية أو الإنجليزية أو مع ترجمة معتمدة.`),
      );
      steps.push({ title: checkTitle, status: docIssues.length ? "not_met" : "ok", lines: [dn, ...lines, ...docIssues], source: SRC.document, short });
    }

    const problems = [...unmet, ...docIssues];
    if (problems.length) {
      return { outcome: "not_met", steps, personChecks, handover: none,
        answer: L(lang, "The country and industry pass the tables, but some rules are not met yet.", "الدولة والقطاع يستوفيان الجداول، لكن بعض الشروط لم تُستوفَ بعد."),
        nextStep: L(lang, `Fix these and check again: ${problems.join(" ")}`, `يُرجى تصحيح ما يلي ثم التحقق مرة أخرى: ${problems.join(" ")}`) };
    }
    return { outcome: "continue", steps, personChecks, handover: none,
      answer: L(lang, "Nothing in the tables stops this application at this stage. A compliance officer makes the decision after review.", "لا شيء في الجداول يوقف هذا الطلب في هذه المرحلة. يتخذ مسؤول الامتثال القرار بعد المراجعة."),
      nextStep: L(lang, `Continue with the application and send: ${toSendNames.join("; ")}. A person checks each one against four rules: readable, valid, current, the right document.`, `يمكن متابعة الطلب وإرسال: ${toSendNames.join("؛ ")}. يتحقق موظف من كل مستند وفق أربع قواعد: مقروء، ساري، حديث، المستند الصحيح.`) };
  }

  // One line per step, e.g. "Country ✓ · Industry ✓ · Account ✓ · Documents ✗ expired".
  function stepSummary(steps, lang) {
    const names = [L(lang, "Country", "الدولة"), L(lang, "Industry", "القطاع"), L(lang, "Account", "الحساب"), L(lang, "Documents", "المستندات")];
    const rank = { ok: 0, skipped: 0, ask: 1, not_met: 2, handover: 3 };
    return names.map((name, i) => {
      const group = steps.filter((s) => s.title.startsWith(`${i + 1}.`));
      if (!group.length) return `${name} –`;
      const worst = group.reduce((a, b) => (rank[b.status] > rank[a.status] ? b : a));
      const mark = worst.status === "handover" ? `✗ ${L(lang, "a person decides", "يقرر موظف")}`
        : worst.status === "not_met" ? `✗${worst.short ? ` ${worst.short}` : ""}`
        : worst.status === "ask" ? "?" : "✓";
      return `${name} ${mark}`;
    }).join(" · ");
  }

  // The three result states from the palette, each with its own word and icon (never colour alone).
  function runCheck(form, data, lang, countryName, today) {
    const r = runSteps(form, data, lang, countryName, today || new Date());
    const state = r.outcome === "handover"
      ? { tone: "person", text: L(lang, `With a person: ${r.who}`, `لدى موظف: ${r.who}`) }
      : r.outcome === "continue"
        ? { tone: "pass", text: L(lang, "Looks complete", "يبدو مكتملًا") }
        : { tone: "attention", text: L(lang, "Needs attention", "يحتاج إلى مراجعة") };
    const sources = [...new Set(r.steps.map((s) => s.source))];
    return { ...r, state, sources, summary: stepSummary(r.steps, lang) };
  }

  return { OTHER, BUSINESS_TYPES, emptyForm, regulatorOptions, validateForm, runCheck, parseDate };
})();
