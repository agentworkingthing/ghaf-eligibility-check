// Eligibility check: deterministic, decided only by the four reference tables. No AI.
// Steps in order: country, industry, account, documents. Stops at the first hand-over.
// Port of the Lovable app's src/lib/eligibility.ts (latest). Runs in the browser for the answer and
// again on the server (the "assistant" Edge Function) before a result is saved, so the browser never picks the outcome.
(function (root) {
  const { tr, accountAr, documentAr, industryAr, validConditionAr, businessTypeAr } = root.GhafI18n;

  const SRC = {
    country: "eligibility_countries (country, group, open_account, receive_payments_from, send_payments_to, basis) — Doc07 §2.2, App. A",
    industry: "eligibility_industries (industry, status) — Doc07 §2.3, App. B",
    account: "account_rules (account, who_can_hold, monthly_amount_over_aed, can_open_alone, must_open_with, needs_from_form, accepted_regulators) — Doc07 §2.4; Doc01 §1.2, §2.2, §3.2",
    document: "document_rules (document_type, who_sends, valid_condition, min_days_before_expiry, issued_within_months) — Doc07 §3",
  };

  const L = (lang, en, ar) => (lang === "ar" ? ar : en);
  const num = (n) => n.toLocaleString("en-US"); // Western digits in both languages (Doc06 B3).

  function parseDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((s || "").trim());
    if (!m) return null;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.getUTCMonth() === Number(m[2]) - 1 ? d : null;
  }
  // "Today" is the calendar day in Dubai (Asia/Dubai), in the browser and on the server alike, as UTC midnight.
  function dubaiDay(d) {
    const [y, m, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit" })
      .format(d).split("-").map(Number);
    return Date.UTC(y || 1970, (m || 1) - 1, day || 1);
  }
  // The same day `months` months earlier, clamped to the month end (31 Aug minus 6 months is 28/29 Feb, not 3 Mar).
  function monthsBefore(dayMs, months) {
    const d = new Date(dayMs);
    const total = d.getUTCFullYear() * 12 + d.getUTCMonth() - months;
    const y = Math.floor(total / 12), m = total - y * 12;
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last)));
  }
  const fmt = (d) => d.toISOString().slice(0, 10);

  // Lowercase and fold Arabic letter forms, so typed text compares with the patterns below.
  const normText = (s) => s.toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
  const flat = (s) => ` ${normText(s).replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim()} `;

  // Keyword list for typed industry text: [words typed, row if not licensed, row if licensed].
  const HINTS = [
    [/casin[o0]|kasino|gambl|betting|\bbets?\b|lotter|poker|sportsbook|bookmaker|\bbookie|roulette|blackjack|slot machine|wager|قمار|كازينو|مراهن|يانصيب/, "Gambling, betting and lotteries", "Gambling, betting and lotteries"],
    [/crypto|bitcoin|\bbtc\b|ethereum|\beth\b|altcoin|\bdefi\b|stable ?coins?|\bweb ?3\b|virtual asset|\bnft|blockchain|\btokens?\b|عملات رقميه|عملات مشفره|اصول افتراضيه/, "Virtual asset services without a license", "Licensed virtual asset firms"],
    [/weapon|\barms\b|ammunition|\bammo\b|munitions?|firearm|\bguns?\b|military|defen[cs]e (contractor|supplier|manufactur)|اسلحه|ذخيره/, "Weapons, ammunition and military equipment", "Weapons, ammunition and military equipment"],
    [/cannabis|marijuana|\bweed\b|\bcbd\b|\bthc\b|hemp(?! (clothing|clothes|fabric|textiles?|rope|bags?|apparel|paper))|حشيش|قنب/, "Cannabis and products made from it", "Cannabis and products made from it"],
    [/adult entertainment|adult content|adult (films?|videos?|movies?|website)|porn|escort|strip club|\bxxx\b|sex shop|onlyfans|cam site|اباحي/, "Adult entertainment", "Adult entertainment"],
    [/gift ?cards?|prepaid cards?|بطاقات الهدايا|بطاقات مدفوعه/, "Resale of prepaid cards and gift cards", "Resale of prepaid cards and gift cards"],
    [/software keys?|game accounts?|steam keys?|game keys?|cd keys?/, "Resale of software keys and online game accounts", "Resale of software keys and online game accounts"],
    [/counterfeit|replica|knock-?off|مقلد/, "Counterfeit goods", "Counterfeit goods"],
    [/pyramid|multi-?level|\bmlm\b|ponzi|network marketing|هرمي/, "Pyramid and multi-level marketing schemes", "Pyramid and multi-level marketing schemes"],
    [/binary option|trading signal|forex signal|copy trading|social trading|signal group/, "Trading schemes sold to the public, such as binary options and paid trading signals", "Trading schemes sold to the public, such as binary options and paid trading signals"],
    [/wildlife|ivory|exotic animal/, "Trade in protected wildlife and wildlife products", "Trade in protected wildlife and wildlife products"],
    [/shell compan|no business activity/, "Shell companies with no business activity", "Shell companies with no business activity"],
    [/bearer share/, "Companies with bearer shares", "Companies with bearer shares"],
    [/political part(y|ies)|political campaign|election campaign|حزب/, "Political parties and campaign organizations", "Political parties and campaign organizations"],
    [/\bgold\b(?!('|’| )?s? ?gyms?\b)|silver|platinum|precious|diamond|gemstone|ذهب|فضه|الماس/, "Dealers in gold, precious metals and precious stones", "Dealers in gold, precious metals and precious stones"],
    [/jewel|watches|watch (dealer|trading|shop|retail|resell)|luxury|rolex|patek|audemars|hublot|cartier|مجوهرات|ساعات/, "Dealers in watches, jewelry and other luxury goods", "Dealers in watches, jewelry and other luxury goods"],
    [/remittance|money exchange|money changer|currency (exchange|changer)|foreign exchange|exchange house|money transfer|hawala|صراف|حواله|تحويل الاموال/, "Money exchange, remittance or payment services without a license", "Licensed money exchange and remittance firms"],
    [/payments? (providers?|gateways?|apps?|processing|processors?|services?|platforms?|compan(y|ies)|firms?|institutions?|aggregators?|facilitators?|solutions?)\b|\bpsp\b|fintech|e-?wallet|digital wallet|mobile wallet|stored value|(مزود|مزودي|بوابه|بوابات|خدمات|شركه|شركات|تطبيق|منصه) (ال)?(مدفوعات|دفع)|محفظه/, "Money exchange, remittance or payment services without a license", "Licensed payment and stored value firms"],
    [/crowdfund|lending platform|money lend(ing|ers?)|payday (loans?|lend(ing|ers?))|loan shark|microloan|loan compan(y|ies)|p2p lending|peer-?to-?peer lending|تمويل جماعي|اقراض/, "Crowdfunding or lending platforms without a license", "Licensed crowdfunding and lending platforms"],
    [/investment fund|hedge fund|صندوق استثمار/, "Investment funds", "Investment funds"],
    [/brokerage(?! of propert)|asset manag|fund manag|investment firm|wealth manag|\bforex\b|\bfx trading\b|وساطه ماليه|شركه استثمار/, "Investment or brokerage services without a license", "Licensed investment firms, brokers and asset managers"],
    [/charit|non-?profit|\bngo\b|fundrais|donation|zakat|زكاه|تبرع|خيري/, "Charities and fundraising without a license", "Licensed charities and non-profit organizations"],
    [/medicine|pharma|drug|دواء|ادويه|صيدل/, "Sale of medicines without a license", "Wholesale of medicines"],
    [/tobacco|vape|vaping|cigar|shisha|e-?cig|تبغ|دخان|شيشه/, "Tobacco and vaping products", "Tobacco and vaping products"],
    [/real estate|propert(y|ies) (developer|development|broker|agency|agent|management)|brokerage of propert|عقار/, "Real estate brokers and developers", "Real estate brokers and developers"],
    [/used (cars?|vehicles?)|second[- ]?hand (cars?|vehicles?)|pre[- ]?owned (cars?|vehicles?)|\b(cars?|vehicles?) (selling|sales|sell|trading|trade|dealing|dealer\w*)( of)? (used|second[- ]?hand)\b|سيارات مستعمله|السيارات المستعمله/, "Used vehicle dealers", "Used vehicle dealers"],
    [/shipping compan(y|ies)|ship ?own|vessel|freight shipping|maritime|شحن بحري|سفن/, "Shipping companies and ship owners", "Shipping companies and ship owners"],
    [/(?<!(olive|palm|essential|cooking|vegetable|coconut|sunflower|edible|motor|engine) )\boil (and gas )?trad|crude|petroleum|\bgrain|commodit|metals? trad|\b(trad\w*|import\w*|export\w*|suppl\w*|deal\w*)( in| of)? (oil|fuel|diesel|gas|lng|lpg|steel|copper|alumin\w*|metals?|iron ore|wheat|rice|grains?|sugar)\b(?! (cylinders?|bottles?|canisters?|stoves?|cookers?|heaters?|appliances?|stations?))|(?<!(olive|palm|essential|cooking|vegetable|coconut|sunflower|edible|motor|engine) )\b(oil|fuel|diesel|gas|lng|lpg|steel|copper|alumin\w*|metals?|iron ore|wheat|rice|sugar) (trad\w*|import\w*|export\w*|suppl\w*|deal\w*)|نفط|حبوب|سلع/, "Commodity traders, such as oil, metals and grain", "Commodity traders, such as oil, metals and grain"],
    [/art galler(y|ies)|art dealers?|antique|auction|تحف|مزاد/, "Art, antiques and auction houses", "Art, antiques and auction houses"],
    [/law firm|lawyer|legal (services|consult|firm|practice)|^legal$|accounting|accountan|\baudit(ing|ors?)?\b|company formation|corporate services|محاماه|محاسب/, "Legal, accounting and company formation services", "Legal, accounting and company formation services"],
    [/cash business|cash-?based|mostly cash|\bpawn/, "Businesses that receive most of their income in cash", "Businesses that receive most of their income in cash"],
  ];

  // Typed text -> one industry row: the full industry name (English or Arabic), else the keyword list.
  // "licensed" picks the licensed row; the word "license" alone never selects an industry.
  function matchIndustryText(text, data) {
    const hay = flat(text);
    let best = null, bestLen = 0;
    for (const i of data.industries)
      for (const n of [i.industry, industryAr[i.industry]]) {
        if (!n) continue;
        const term = flat(n).trim();
        if (term.length > bestLen && hay.includes(` ${term} `)) { best = i; bestLen = term.length; }
      }
    if (best) return { row: best };
    const typed = normText(text).trim();
    const spaced = flat(text).trim(); // hyphens and other marks as spaces: "real-estate" reads as "real estate"
    const lic = /licen[cs]ed|مرخص/.test(typed) && !/without (a )?licen|unlicen|\bno licen|\bnot (yet )?licen[cs]ed|غير مرخص|بدون ترخيص/.test(spaced);
    for (const [re, plainRow, licRow] of HINTS) {
      if (!re.test(typed) && !re.test(spaced)) continue;
      const row = data.industries.find((i) => i.industry === (lic ? licRow : plainRow));
      if (row) return { row };
    }
    return null;
  }

  function industryCase(row) {
    return {
      financial: !!row && /^Licensed (money|payment|virtual|investment|crowdfunding)/.test(row.industry),
      fund: !!row && row.industry === "Investment funds",
      higherRisk: !!row && row.status === "Higher risk",
    };
  }

  // Documents to send, chosen by who_sends. Rows sharing a document_code (ADR) are alternatives: send one.
  function documentsFor(data, c, lang) {
    const appliesTo = (who) => {
      switch (who) {
        case "Every applicant": return true;
        case "Every applicant that holds a bank account": return c.holdsBank;
        case "Businesses incorporated outside the UAE": return c.outsideUAE;
        case "Licensed financial firms": return c.financial;
        case "Licensed financial firms and investment funds": return c.financial || c.fund;
        case "Investment funds": return c.fund;
        case "Businesses in a higher-risk industry": return c.higherRisk;
        default: return false;
      }
    };
    const byCode = new Map();
    for (const d of data.documents.filter((x) => appliesTo(x.who_sends)))
      byCode.set(d.document_code, [...(byCode.get(d.document_code) || []), tr(documentAr, d.document_type, lang)]);
    return [...byCode.values()].map((names) => {
      const pre = names[0].includes(": ") ? `${names[0].split(": ")[0]}: ` : "";
      const same = pre !== "" && names.every((n) => n.startsWith(pre));
      return same ? pre + names.map((n) => n.slice(pre.length)).join(L(lang, " or ", " أو ")) : names.join(L(lang, " or ", " أو "));
    });
  }

  function runSteps(form, data, lang, countryName, today) {
    const steps = [];
    const t = { country: L(lang, "1. Country", "1. الدولة"), industry: L(lang, "2. Industry", "2. القطاع"), account: L(lang, "3. Account", "3. الحساب"), document: L(lang, "4. Document", "4. المستند") };
    const SCO = L(lang, "Senior compliance officer", "كبير مسؤولي الامتثال");
    const CO = L(lang, "Compliance officer", "مسؤول الامتثال");
    const none = L(lang, "None.", "لا يوجد.");

    // Missing facts: ask, never assume.
    const industryValue = form.industry === OTHER ? form.otherIndustry.trim() : form.industry;
    const missing = [];
    if (!form.incorporation) missing.push(L(lang, "the country of incorporation", "بلد التأسيس"));
    if (!industryValue) missing.push(L(lang, "the industry", "القطاع"));
    if (form.accounts.length === 0) missing.push(L(lang, "the account wanted", "الحساب المطلوب"));
    if (missing.length) {
      return {
        outcome: "ask", steps, personChecks: [], handover: none,
        answer: L(lang,
          `I need ${missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}` : missing[0]} before I can check.`,
          `أحتاج إلى ${missing.length > 1 ? `${missing.slice(0, -1).join("، ")} و${missing[missing.length - 1]}` : missing[0]} قبل التحقق.`),
        nextStep: L(lang, "Fill in the missing fields, then press Check again.", "يُرجى إكمال الحقول الناقصة ثم الضغط على «التحقق» مرة أخرى."),
      };
    }

    const stop = (step, who, why) => {
      steps.push(step);
      return {
        outcome: "handover", steps, personChecks: [],
        answer: L(lang, `The policy needs a person to decide this: ${why}`, `تتطلب السياسة أن يتخذ موظف القرار: ${why}`),
        nextStep: L(lang, `A ${who.toLowerCase()} will review the application.`, `سيراجع ${who} الطلب.`),
        handover: `${who} — ${why}`, who, why,
      };
    };
    const docCase = (row) => ({ holdsBank: form.holdsBank === "yes", outsideUAE: form.incorporation !== "AE", ...industryCase(row) });
    // A higher-risk industry still stops for a person, but the applicant sees which documents to send.
    const stopWithDocs = (step, who, why, row, extra = {}) => {
      const r = stop(step, who, why);
      const docs = documentsFor(data, { ...docCase(row), ...extra }, lang);
      steps.push({ title: L(lang, "Documents to send", "المستندات المطلوبة"), status: "person", lines: docs, source: SRC.document });
      return { ...r, nextStep: `${r.nextStep} ${L(lang, `Documents to send: ${docs.join("; ")}.`, `المستندات المطلوبة: ${docs.join("؛ ")}.`)}` };
    };

    // 1. Country
    const byCode = new Map(data.countries.map((c) => [c.code, c]));
    const inc = byCode.get(form.incorporation);
    const incName = countryName(form.incorporation);
    if (!inc)
      return stop({ title: t.country, status: "handover", lines: [L(lang, `${incName} is not in the table.`, `${incName} غير موجودة في الجدول.`)], source: SRC.country },
        CO, L(lang, `the country of incorporation, ${incName}, is not in the table.`, `بلد التأسيس، ${incName}، غير موجود في الجدول.`));
    const incLine = L(lang,
      `Incorporated in ${incName}: Group ${inc.group}, open account ${inc.open_account}. Basis: ${inc.basis}.`,
      `التأسيس في ${incName}: المجموعة ${inc.group}، فتح حساب: ${inc.open_account === "Yes" ? "نعم" : "لا"}.`);
    if (inc.code === "KW" || /senior compliance officer/i.test(inc.basis || ""))
      return stop({ title: t.country, status: "handover", lines: [incLine], source: SRC.country },
        SCO, L(lang, `a senior compliance officer decides on each new account for a business incorporated in ${incName}.`, `يقرر كبير مسؤولي الامتثال بشأن كل حساب جديد لشركة مؤسسة في ${incName}.`));
    if (inc.group !== "A")
      return stop({ title: t.country, status: "handover", lines: [incLine], source: SRC.country },
        CO, L(lang, `${incName} is in Group ${inc.group}, where the table says an account cannot be opened.`, `${incName} في المجموعة ${inc.group}، ولا يسمح الجدول بفتح حساب لها.`));
    const countryLines = [incLine];
    const yn = (v) => (v === "Yes" ? "نعم" : v === "No" ? "لا" : (v || "—"));
    for (const code of form.linked) {
      const c = byCode.get(code);
      const n = countryName(code);
      if (!c)
        return stop({ title: t.country, status: "handover", lines: [...countryLines, L(lang, `${n} is not in the table.`, `${n} غير موجودة في الجدول.`)], source: SRC.country },
          CO, L(lang, `${n} (office, owner, customer or supplier) is not in the table.`, `${n} (مكتب أو مالك أو عميل أو مورد) غير موجودة في الجدول.`));
      const line = L(lang,
        `${n}: Group ${c.group}; receive payments from ${c.receive_payments_from}, send payments to ${c.send_payments_to}.`,
        `${n}: المجموعة ${c.group}؛ استلام المدفوعات: ${yn(c.receive_payments_from)}؛ إرسالها: ${yn(c.send_payments_to)}.`);
      if (c.group === "D")
        return stop({ title: t.country, status: "handover", lines: [...countryLines, line], source: SRC.country },
          CO, L(lang, `${n} (office, owner, customer or supplier) is in Group D. Basis: ${c.basis}.`, `${n} (مكتب أو مالك أو عميل أو مورد) في المجموعة D.`));
      countryLines.push(line);
    }
    steps.push({ title: t.country, status: "ok", lines: countryLines, source: SRC.country });

    // 2. Industry
    const ind = form.industry === OTHER ? undefined : data.industries.find((i) => i.industry === form.industry);
    const indName = form.industry === OTHER ? industryValue : tr(industryAr, form.industry, lang);
    // "Other" typed by hand: if it looks like a listed industry, a person decides. Never pass it silently.
    if (form.industry === OTHER) {
      const m = matchIndustryText(industryValue, data);
      if (m) {
        const row = m.row;
        const rn = tr(industryAr, row.industry, lang);
        const step = { title: t.industry, status: "handover",
          lines: [L(lang, `"${industryValue}" looks like "${row.industry}" (${row.status}).`, `«${industryValue}» يشبه «${rn}» في الجدول.`)], source: SRC.industry };
        const why = L(lang, `the industry typed, "${industryValue}", looks like "${row.industry}" in the table, so a person checks it.`,
          `القطاع المكتوب «${industryValue}» يشبه «${rn}» في الجدول، لذا يتحقق منه موظف.`);
        return row.status === "Refused" ? stop(step, CO, why) : stopWithDocs(step, SCO, why, row);
      }
    }
    if (ind && ind.status === "Refused")
      return stop({ title: t.industry, status: "handover", lines: [L(lang, `${indName}: Refused.`, `${indName}: مرفوض في الجدول.`)], source: SRC.industry },
        CO, L(lang, `the table lists ${indName} as an industry Ghaf does not accept.`, `يدرج الجدول «${indName}» ضمن القطاعات التي لا يقبلها بنك غاف.`));
    // The business type says licensed financial firm or fund: the table lists those as higher risk (Doc07 §2.3).
    const typeFin = form.businessType === "Licensed payment or financial firm", typeFund = form.businessType === "Investment fund or asset manager";
    if ((typeFin || typeFund) && !(ind && ind.status === "Higher risk")) {
      const bt = tr(businessTypeAr, form.businessType, lang);
      return stopWithDocs({ title: t.industry, status: "handover", lines: [L(lang, `Business type: ${form.businessType}. Licensed financial firms and investment funds are higher risk in the table.`,
        `نوع الشركة: ${bt}. الشركات المالية المرخّصة وصناديق الاستثمار عالية المخاطر في الجدول.`)], source: SRC.industry },
        SCO, L(lang, `the business type given, "${form.businessType}", is a higher-risk industry in the table.`, `نوع الشركة المذكور «${bt}» من القطاعات عالية المخاطر في الجدول.`),
        ind, { higherRisk: true, financial: typeFin, fund: typeFund });
    }
    if (ind && ind.status === "Higher risk")
      return stopWithDocs({ title: t.industry, status: "handover", lines: [L(lang, `${indName}: Higher risk.`, `${indName}: عالي المخاطر.`)], source: SRC.industry },
        SCO, L(lang, `the table lists ${indName} as a higher-risk industry.`, `يدرج الجدول «${indName}» ضمن القطاعات عالية المخاطر.`), ind);
    steps.push({ title: t.industry, status: "ok",
      lines: [L(lang, `${indName} is not on the table, so standard conditions apply.`, `«${indName}» غير موجود في الجدول، لذا تنطبق الشروط العادية.`)], source: SRC.industry });

    // 3. Account. Only businesses past step 2 reach here, so none is a licensed financial firm or fund.
    const { financial: isFinancialFirm, fund: isFund } = industryCase(ind);
    const amount = form.amount ? Number(form.amount) : null;
    const accLines = [], unmet = [];
    let askAmount = false, personRegulator = false;
    for (const name of form.accounts) {
      const rule = data.accounts.find((a) => a.account === name);
      const an = tr(accountAr, name, lang);
      if (!rule) { unmet.push(L(lang, `${an} is not in the table.`, `${an} غير موجود في الجدول.`)); continue; }
      const problems = [];
      if (/licensed financial firm/i.test(rule.who_can_hold || "")) {
        const limit = rule.monthly_amount_over_aed;
        const overLimit = limit != null && amount != null && amount > limit;
        if (limit != null && amount == null && !isFinancialFirm) askAmount = true;
        else if (!isFinancialFirm && !overLimit)
          problems.push(limit != null
            ? L(lang, `held by a licensed financial firm, or a business receiving or sending more than AED ${num(limit)} a month; the amount given is AED ${num(amount || 0)}.`,
                `تحمله شركة مالية مرخّصة، أو شركة تستلم أو ترسل أكثر من ${num(limit)} درهم شهريًا؛ المبلغ المذكور ${num(amount || 0)} درهم.`)
            : L(lang, "held only by a licensed financial firm; the industry given is not one.", "لا تحمله إلا شركة مالية مرخّصة، والقطاع المذكور ليس كذلك."));
      }
      if (rule.must_open_with) {
        const partners = rule.must_open_with.split(/\s+or\s+/i).map((s) => s.trim());
        const aloneOk = /investment fund/i.test(rule.can_open_alone || "") && isFund;
        if (!aloneOk && !partners.some((p) => form.accounts.includes(p)))
          problems.push(L(lang, `must be opened with a ${partners.join(" or a ")}.`, `يجب فتحه مع ${partners.map((p) => tr(accountAr, p, lang)).join(" أو ")}.`));
      }
      if (rule.needs_from_form && /regulator/i.test(rule.needs_from_form)) {
        if (!form.regulator.trim() || !form.license.trim())
          problems.push(L(lang, "needs the regulator and license number from the form.", "يتطلب ذكر الجهة الرقابية ورقم الترخيص في النموذج."));
        else {
          const accepted = (rule.accepted_regulators || "").split(";").map((s) => s.trim().toLowerCase());
          if (/^the /i.test(form.regulator.trim()) && accepted.includes(form.regulator.trim().toLowerCase())) personRegulator = true;
          else if (!accepted.includes(form.regulator.trim().toLowerCase()))
            problems.push(L(lang, "the regulator given is not in accepted_regulators; a person checks it and that the license is valid.",
              "الجهة الرقابية المذكورة ليست ضمن القائمة المقبولة؛ يتحقق موظف منها ومن سريان الترخيص."));
        }
      }
      if (problems.length) unmet.push(`${an}: ${problems.map((p) => p.replace(/\.$/, "")).join("; ")}.`);
      else accLines.push(L(lang, `${an}: meets who_can_hold, must_open_with and needs_from_form.`, `${an}: يستوفي شروط الجدول.`));
    }
    if (askAmount) {
      steps.push({ title: t.account, status: "ask", lines: accLines, source: SRC.account });
      return {
        outcome: "ask", steps, personChecks: [], handover: none,
        answer: L(lang, "I need the expected monthly amount to check the Treasury account.", "أحتاج إلى المبلغ الشهري المتوقع للتحقق من حساب الخزينة."),
        nextStep: L(lang, "Enter the expected monthly amount in AED, then press Check again.", "يُرجى إدخال المبلغ الشهري المتوقع بالدرهم ثم الضغط على «التحقق» مرة أخرى."),
      };
    }
    steps.push({ title: t.account, status: unmet.length ? "not_met" : "ok", lines: [...accLines, ...unmet], source: SRC.account });

    // 4. Documents. List the ones to send, chosen by who_sends, then check the one given.
    const toSendNames = documentsFor(data, docCase(ind), lang);
    steps.push({ title: L(lang, "4. Documents to send", "4. المستندات المطلوبة"), status: "ok", lines: toSendNames, source: SRC.document });
    const personChecks = [];
    if (personRegulator)
      personChecks.push(L(lang, "Regulator: a person confirms the financial regulator and that it is in a Group A country.",
        "الجهة الرقابية: يتأكد موظف من الجهة الرقابية المالية وأنها في دولة من المجموعة A."));
    const docIssues = [];
    if (!form.docType) {
      steps.push({ title: t.document + L(lang, " check", ""), status: "skipped",
        lines: [L(lang, "No document type given, so no document was checked.", "لم يُذكر نوع مستند، لذا لم يُفحص أي مستند.")], source: SRC.document });
    } else {
      const [code, type] = form.docType.split("|");
      const doc = data.documents.find((d) => d.document_code === code && d.document_type === type);
      if (doc) {
        const dn = tr(documentAr, doc.document_type, lang);
        const lines = [];
        const now = dubaiDay(today);
        let docShort = "";
        if (doc.min_days_before_expiry != null) {
          const exp = parseDate(form.expiry);
          if (!exp) {
            docShort = docShort || L(lang, "date missing", "تاريخ ناقص");
            docIssues.push(L(lang, "Expiry date missing or not in YYYY-MM-DD form.", "تاريخ الانتهاء ناقص أو ليس بصيغة YYYY-MM-DD."));
          } else {
            const days = Math.round((exp.getTime() - now) / 86400000);
            const need = doc.min_days_before_expiry;
            const ok = need === 0 ? days >= 0 : days >= need;
            if (!ok) docShort = docShort || (days < 0 ? L(lang, "expired", "منتهي") : L(lang, "expires too soon", "قريب الانتهاء"));
            (ok ? lines : docIssues).push(L(lang,
              `Expiry ${fmt(exp)}: ${days} days from today; needs ${need === 0 ? "not expired" : `${need} days or more`}.`,
              `الانتهاء ${fmt(exp)}: بعد ${days} يومًا من اليوم؛ المطلوب ${need === 0 ? "ألا يكون منتهيًا" : `${need} يومًا أو أكثر`}.`));
          }
        }
        // Any document: an issue date after today cannot be right, even when the table sets no issue-date limit.
        if (doc.issued_within_months == null && form.issue) {
          const iss = parseDate(form.issue);
          if (iss && iss.getTime() > now) {
            docShort = docShort || L(lang, "future date", "تاريخ مستقبلي");
            docIssues.push(L(lang, `Issued ${fmt(iss)}: that is after today. A document cannot be issued after the day it is sent.`,
              `صدر في ${fmt(iss)}: وهذا بعد اليوم. لا يمكن أن يصدر المستند بعد يوم إرساله.`));
          }
        }
        if (doc.issued_within_months != null) {
          const iss = parseDate(form.issue);
          if (!iss) {
            docShort = docShort || L(lang, "date missing", "تاريخ ناقص");
            docIssues.push(L(lang, "Issue date missing or not in YYYY-MM-DD form.", "تاريخ الإصدار ناقص أو ليس بصيغة YYYY-MM-DD."));
          } else {
            const limit = monthsBefore(now, doc.issued_within_months);
            const future = iss.getTime() > now;
            const ok = iss.getTime() >= limit.getTime() && !future;
            if (!ok) docShort = docShort || (future ? L(lang, "future date", "تاريخ مستقبلي") : L(lang, "too old", "قديم"));
            if (future) docIssues.push(L(lang,
              `Issued ${fmt(iss)}: that is after today. The issue date must be today or earlier, and on or after ${fmt(limit)}.`,
              `صدر في ${fmt(iss)}: وهذا بعد اليوم. يجب أن يكون تاريخ الإصدار اليوم أو قبله، وفي ${fmt(limit)} أو بعده.`));
            else (ok ? lines : docIssues).push(L(lang,
              `Issued ${fmt(iss)}; must be issued within ${doc.issued_within_months} months before today (on or after ${fmt(limit)}).`,
              `صدر في ${fmt(iss)}؛ يجب أن يصدر خلال ${doc.issued_within_months} ${doc.issued_within_months >= 3 && doc.issued_within_months <= 10 ? "أشهر" : "شهرًا"} قبل اليوم (في ${fmt(limit)} أو بعده).`));
          }
        }
        if (doc.min_days_before_expiry == null && doc.issued_within_months == null)
          lines.push(L(lang, "The table sets no date check for this document.", "لا يحدد الجدول أي فحص للتواريخ لهذا المستند."));
        if (doc.valid_condition) personChecks.push(L(lang, `Valid: ${doc.valid_condition}`, `ساري: ${tr(validConditionAr, doc.valid_condition, "ar")}`));
        personChecks.push(
          L(lang, "Readable: every page is clear and complete.", "مقروء: كل الصفحات واضحة وكاملة."),
          L(lang, "Current: the dates pass the checks above on the day it is sent.", "حديث: التواريخ تجتاز الفحوص أعلاه في يوم الإرسال."),
          L(lang, `The right document: it is the ${doc.document_type.toLowerCase()}.`, `المستند الصحيح: هو ${dn}.`));
        steps.push({ title: t.document + L(lang, " check", ""), status: docIssues.length ? "not_met" : "ok", lines: [dn, ...lines, ...docIssues], source: SRC.document, short: docShort || undefined });
      }
    }

    const problems = [...unmet, ...docIssues];
    if (problems.length)
      return {
        outcome: "not_met", steps, personChecks, handover: none,
        answer: L(lang, "The country and industry pass the table, but some rules are not met yet.", "الدولة والقطاع يستوفيان الجدول، لكن بعض الشروط لم تُستوفَ بعد."),
        nextStep: L(lang, `Fix these and check again: ${problems.join(" ")}`, `يُرجى تصحيح ما يلي ثم التحقق مرة أخرى: ${problems.join(" ")}`),
      };
    return {
      outcome: "continue", steps, personChecks, handover: none,
      answer: L(lang, "Nothing in the tables stops this application at this stage. A compliance officer makes the decision after review.",
        "لا شيء في الجداول يوقف هذا الطلب في هذه المرحلة. يتخذ مسؤول الامتثال القرار بعد المراجعة."),
      nextStep: L(lang,
        `Continue with the application and send: ${toSendNames.join("; ")}. A person checks each one against four rules: readable, valid, current, the right document.`,
        `يمكن متابعة الطلب وإرسال: ${toSendNames.join("؛ ")}. يتحقق موظف من كل مستند وفق أربع قواعد: مقروء، ساري، حديث، المستند الصحيح.`),
    };
  }

  function runCheck(form, data, lang, countryName, today) {
    const { who, why, ...r } = runSteps(form, data, lang, countryName, today || new Date());
    const badge = r.outcome === "handover"
      ? { tone: "person", text: L(lang, `A person decides: ${who} – ${(why || "").replace(/\.$/, "")}`, `يقرر موظف: ${who} – ${(why || "").replace(/\.$/, "")}`) }
      : r.outcome === "continue"
        ? { tone: "pass", text: L(lang, "Passes", "مستوفى") }
        : { tone: "info", text: r.outcome === "not_met" ? L(lang, "Some rules not met yet", "بعض الشروط غير مستوفاة بعد") : L(lang, "Needs information", "معلومات ناقصة") };
    return { ...r, who: r.outcome === "handover" ? who : undefined, why: r.outcome === "handover" ? why : undefined, badge, summary: stepSummary(r.steps, lang) };
  }

  // The worst status of each of the four steps (country, industry, account, documents), or null when
  // the check never reached it. Drives the summary line and the result tracker.
  function stepWorst(steps) {
    const rank = { ok: 0, skipped: 0, person: 0, ask: 1, not_met: 2, handover: 3 };
    return [1, 2, 3, 4].map((n) => {
      const group = steps.filter((s) => s.title.startsWith(`${n}.`));
      return group.length ? group.reduce((a, b) => (rank[b.status] > rank[a.status] ? b : a)) : null;
    });
  }

  // One line per step, e.g. "Country ✓ · Industry ✓ · Account ✓ · Documents ✗ expired".
  function stepSummary(steps, lang) {
    const names = [L(lang, "Country", "الدولة"), L(lang, "Industry", "القطاع"), L(lang, "Account", "الحساب"), L(lang, "Documents", "المستندات")];
    const marks = stepWorst(steps);
    return names.map((name, i) => {
      const worst = marks[i];
      if (!worst) return `${name} –`;
      const mark = worst.status === "handover" ? `${L(lang, "→", "←")} ${L(lang, "a person decides", "يقرر موظف")}`
        : worst.status === "not_met" ? `✗${worst.short ? ` ${worst.short}` : ""}`
        : worst.status === "ask" ? "?" : "✓";
      return `${name} ${mark}`;
    }).join(" · ");
  }

  // Doc08 §2.5 business types. Stored in English; labels in i18n.
  const BUSINESS_TYPES = ["Trading or services company", "Technology or online commerce company", "Licensed payment or financial firm", "Investment fund or asset manager", "Other"];
  const OTHER = "__other";

  // Regulators named in account_rules.accepted_regulators, in table order.
  function regulatorOptions(data) {
    const out = [];
    for (const a of data.accounts)
      for (const r of (a.accepted_regulators || "").split(";")) {
        const v = r.trim();
        if (v && !out.includes(v)) out.push(v);
      }
    return out;
  }

  // Input validation. Empty optional fields are not invalid; the check asks for missing facts.
  // An invalid value is never replaced with a default option.
  function validateForm(form, data) {
    const e = {};
    if (form.incorporation && !data.countries.some((c) => c.code === form.incorporation)) e.incorporation = true;
    if (form.linked.some((c) => !data.countries.some((x) => x.code === c))) e.linked = true;
    if (form.industry && form.industry !== OTHER && !data.industries.some((i) => i.industry === form.industry)) e.industry = true;
    if (form.industry === OTHER && form.otherIndustry.trim()) {
      const letters = (form.otherIndustry.match(/\p{L}/gu) || []).length;
      if (letters < 3) e.otherIndustry = true;
    }
    if (form.businessType && !BUSINESS_TYPES.includes(form.businessType)) e.businessType = true;
    if (form.accounts.some((a) => !data.accounts.some((x) => x.account === a))) e.accounts = true;
    if (form.amount && !/^[0-9]+$/.test(form.amount)) e.amount = true;
    if (form.regulator && form.regulator !== OTHER && !regulatorOptions(data).includes(form.regulator)) e.regulator = true;
    if (form.license && !/^[\p{L}0-9-]+$/u.test(form.license)) e.license = true;
    if (form.docType && !data.documents.some((d) => `${d.document_code}|${d.document_type}` === form.docType)) e.docType = true;
    const iss = form.issue ? parseDate(form.issue) : null;
    const exp = form.expiry ? parseDate(form.expiry) : null;
    if (form.issue && !iss) e.issue = true;
    if (form.expiry && !exp) e.expiry = true;
    if (iss && exp && exp.getTime() < iss.getTime()) e.expiry = true;
    return e;
  }

  // Contact details on a "Talk to a person" ticket. The database repeats these checks in create_ticket().
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function validateContact(name, email) {
    const n = name.trim(), e = email.trim(), out = {};
    if (!n || n.length > 100) out.name = true;
    if (!e || e.length > 200 || !EMAIL_RE.test(e)) out.email = true;
    return out;
  }

  const emptyForm = () => ({ incorporation: "", linked: [], industry: "", otherIndustry: "", businessType: "", accounts: [],
    amount: "", regulator: "", license: "", holdsBank: "", docType: "", issue: "", expiry: "" });

  // Stored outcome labels (precheck_results.outcome), as in the Lovable app.
  const OUTCOME_LABEL = { continue: "Passes", handover: "A person decides", not_met: "Some rules not met yet", ask: "Needs information" };

  root.GhafRules = { OTHER, BUSINESS_TYPES, OUTCOME_LABEL, EMAIL_RE, emptyForm, regulatorOptions, validateForm, validateContact,
    runCheck, stepWorst, stepSummary, matchIndustryText, documentsFor, industryCase, parseDate, dubaiDay, monthsBefore, normText };
})(typeof window !== "undefined" ? window : globalThis);
