// Rule-based chat: answers only from the four rule tables. No AI.
// Ported from the Lovable app's src/lib/chat.ts and src/lib/synonyms.ts.
// Lovable used the Fuse.js library for fuzzy matching; here a small built-in matcher does the same job
// (approximate substring match, scored 0 = exact to 1 = nothing alike), so the site needs no extra files.
window.GhafChat = (function () {
  const { accountAr, documentAr, industryAr } = window.GhafI18n;

  // What people type (lowercased, no punctuation) -> the words the chat looks up. "__price" = prices, fees, minimum balance.
  const SYNONYMS = {
    uae: "united arab emirates", emirates: "united arab emirates",
    "abu dhabi": "united arab emirates", dubai: "united arab emirates", "al ain": "united arab emirates", sharjah: "united arab emirates",
    "ras al khaimah": "united arab emirates", "umm al quwain": "united arab emirates", ajman: "united arab emirates", fujairah: "united arab emirates",
    dxb: "united arab emirates", auh: "united arab emirates", shj: "united arab emirates", rak: "united arab emirates", uaq: "united arab emirates",
    "ابو ظبي": "united arab emirates", "العين": "united arab emirates", "الشارقه": "united arab emirates", "راس الخيمه": "united arab emirates",
    "ام القيوين": "united arab emirates", "عجمان": "united arab emirates", "الفجيره": "united arab emirates",
    ksa: "saudi arabia", saudi: "saudi arabia", uk: "united kingdom", britain: "united kingdom", england: "united kingdom",
    usa: "united states", us: "united states", america: "united states",
    "الامارات": "united arab emirates", "دبي": "united arab emirates", "ابوظبي": "united arab emirates", "السعوديه": "saudi arabia",
    treasury: "treasury account", "client money": "client payments account", "client payments": "client payments account",
    "الخزينه": "treasury account", "مدفوعات العملاء": "client payments account", "الاعمال": "business account",
    "trade licence": "trade license", licence: "license", tenancy: "tenancy contract", ejari: "tenancy contract",
    dewa: "utility bill", "electricity bill": "utility bill", "emirates id": "passport or emirates id", "bank statement": "bank statements",
    "الرخصه التجاريه": "trade license", "عقد الايجار": "tenancy contract", "فاتوره": "utility bill", "كشف حساب": "bank statements", "جواز": "passport",
    crypto: "virtual asset", cryptocurrency: "virtual asset", bitcoin: "virtual asset", casino: "gambling", betting: "gambling",
    car: "vehicle", cars: "vehicles", "السيارات المستعمله": "used vehicle", "سيارات مستعمله": "used vehicle",
    "الرسوم": "__price", "كم الرسوم": "__price",
    "gift card": "gift cards", giftcards: "gift cards", "real estate": "real estate brokers", gold: "gold precious metals",
    "العملات الرقميه": "virtual asset", "القمار": "gambling", "بطاقات الهدايا": "gift cards", "الذهب": "gold precious metals",
    price: "__price", prices: "__price", fee: "__price", fees: "__price", cost: "__price", charges: "__price", "minimum balance": "__price",
    "رسوم": "__price", "سعر": "__price", "الاسعار": "__price", "تكلفه": "__price", "الحد الادنى للرصيد": "__price",
  };
  const SYN_SORTED = Object.entries(SYNONYMS).sort((a, b) => b[0].length - a[0].length);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Lowercase, strip Arabic diacritics and letter variants, drop punctuation.
  const base = (s) => s.toLowerCase()
    .replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

  // Questions also get the synonyms. Table names do not: "Passport or Emirates ID" must not turn into a country.
  // One pass, longest synonym first, so a replacement is never replaced again ("emirates id" stays a document).
  const SYN_RE = new RegExp(`(?<=^|\\s)(${SYN_SORTED.map(([k]) => esc(k)).join("|")})(?=\\s|$)`, "g");
  function normalize(s) {
    return base(s).replace(SYN_RE, (m) => SYNONYMS[m]);
  }

  const STOP = new Set("a an the is are was can could i we my our me you your do does what which who how about for of in to and or with from be will it this that there open opening company companies business accepted accept allowed bank ghaf account accounts need needs send sent tell please hi hello مرحبا هل ما ماذا هي هو في من الى على عن يمكن شركه شركتي حساب فتح بنك غاف مقبول".split(" "));

  const WHO_HOLD_AR = { "Any business Ghaf accepts": "أي شركة يقبلها بنك غاف", "A licensed financial firm": "شركة مالية مرخّصة" };
  const WHO_SENDS_AR = {
    "Every applicant": "كل مقدم طلب", "Every applicant that holds a bank account": "كل مقدم طلب لديه حساب مصرفي",
    "Businesses incorporated outside the UAE": "الشركات المؤسسة خارج الإمارات", "Licensed financial firms": "الشركات المالية المرخّصة",
    "Licensed financial firms and investment funds": "الشركات المالية المرخّصة وصناديق الاستثمار", "Investment funds": "صناديق الاستثمار",
    "Businesses in a higher-risk industry": "الشركات في قطاع عالي المخاطر",
  };

  function buildIndex(data) {
    const arNames = new Intl.DisplayNames(["ar"], { type: "region" });
    const items = [];
    for (const c of data.countries) {
      const en = c.country || c.code; const ar = arNames.of(c.code) || en;
      items.push({ kind: "country", key: c.code, label: { en, ar }, terms: [base(en), base(ar)], row: c });
    }
    for (const i of data.industries) {
      const ar = industryAr[i.industry] || i.industry;
      items.push({ kind: "industry", key: i.industry, label: { en: i.industry, ar }, terms: [base(i.industry), base(ar)], row: i });
    }
    for (const a of data.accounts) {
      const ar = accountAr[a.account] || a.account;
      items.push({ kind: "account", key: a.account, label: { en: a.account, ar }, terms: [base(a.account), base(ar)], row: a });
    }
    for (const d of data.documents) {
      const ar = documentAr[d.document_type] || d.document_type;
      items.push({ kind: "document", key: `${d.document_code}|${d.document_type}`, label: { en: d.document_type, ar }, terms: [base(d.document_type), base(ar)], row: d });
    }
    return items;
  }

  // Fewest edits to turn the phrase into some part of the term, divided by the phrase length.
  function fuzzyScore(phrase, term) {
    if (term.includes(phrase)) return 0;
    const m = phrase.length, n = term.length;
    let prev = new Array(n + 1).fill(0);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (phrase[i - 1] === term[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return Math.min(...prev) / m;
  }

  const SURE = 0.15, CLOSE = 0.35, TIE = 0.02;
  // Better score first; on a near tie, the longer matched phrase, then the item that covers more of the question's words.
  const byScore = (a, b) => (Math.abs(a.score - b.score) <= TIE ? b.len - a.len || b.cov - a.cov || a.score - b.score : a.score - b.score);

  function candidates(items, q) {
    const words = q.split(" ").filter(Boolean);
    const content = words.filter((x) => !STOP.has(x) && x.length >= 3);
    const cover = (item) => Math.max(...item.terms.map((t) => content.filter((w) => t.includes(w)).length));
    const best = new Map();
    // Exact matches first: an item whose full term appears in the question scores 0; the longest term wins.
    for (const item of items) {
      for (const t of item.terms) {
        if (t.length < 3) continue;
        const tw = t.split(" ");
        for (let i = 0; i + tw.length <= words.length; i++) {
          if (words.slice(i, i + tw.length).join(" ") !== t) continue;
          const id = `${item.kind}:${item.key}`;
          const prev = best.get(id);
          if (!prev || t.length > prev.len) best.set(id, { item, score: 0, len: t.length, cov: cover(item), start: i, end: i + tw.length, exact: true });
        }
      }
    }
    for (let n = Math.min(4, words.length); n >= 1; n--) {
      for (let i = 0; i + n <= words.length; i++) {
        const w = words.slice(i, i + n);
        if (w.every((x) => STOP.has(x) || x.length < 3)) continue;
        const phrase = w.join(" ");
        if (phrase.length < 3) continue;
        for (const item of items) {
          const score = Math.min(...item.terms.map((t) => fuzzyScore(phrase, t)));
          if (score > CLOSE) continue;
          const id = `${item.kind}:${item.key}`;
          const cand = { item, score, len: phrase.length, cov: cover(item), start: i, end: i + n };
          const prev = best.get(id);
          if (!prev || (prev.score > 0 && byScore(cand, prev) < 0)) best.set(id, cand);
        }
      }
    }
    return [...best.values()].sort(byScore);
  }

  // One sure match per kind. A match found only inside words that a longer match of another kind already
  // used is dropped: "trade license" is a document, not the "license" in an industry name.
  // A second or third answer needs a strong match (the whole name, or two of the question's words),
  // so one shared word ("supplier", "emirates") does not add an unrelated document.
  function pickPerKind(c) {
    const span = (x) => x.end - x.start;
    const sure = c.filter((x) => x.score <= SURE).sort((a, b) => Number(!!b.exact) - Number(!!a.exact) || span(b) - span(a) || byScore(a, b));
    const picked = [];
    for (const x of sure) {
      if (picked.some((p) => p.item.kind === x.item.kind)) continue;
      if (picked.some((p) => x.start >= p.start && x.end <= p.end && span(p) > span(x))) continue;
      if (picked.length && !x.exact && x.cov < 2) continue;
      picked.push(x);
    }
    return picked;
  }

  const L = (lang, en, ar) => (lang === "ar" ? ar : en);

  function fallback(lang) {
    return { topics: true, text: L(lang,
      "Sorry, I can only help with Ghaf Bank business account eligibility. Try countries, industries, documents or account types.",
      "عذرًا، يمكنني المساعدة فقط في أهلية حسابات الأعمال لدى بنك غاف. يمكن السؤال عن الدول أو القطاعات أو المستندات أو أنواع الحسابات.") };
  }

  function answerItem(item, lang) {
    const name = item.label[lang];
    const SCO = L(lang, "Senior compliance officer", "كبير مسؤولي الامتثال");
    const CO = L(lang, "Compliance officer", "مسؤول الامتثال");
    const r = item.row;
    if (item.kind === "country") {
      const g = r.group;
      if (/senior compliance officer/i.test(r.basis || "")) {
        const src = "eligibility_countries: group, basis";
        return { text: L(lang, `${name} is Group ${g}. For a company incorporated in ${name}, a senior compliance officer decides (${src}).`, `${name} ضمن المجموعة ${g}. للشركات المؤسسة في ${name}، يقرر كبير مسؤولي الامتثال (${src}).`),
          handover: { who: SCO, why: L(lang, `Incorporated in ${name}`, `التأسيس في ${name}`), source: src } };
      }
      const src = "eligibility_countries: group, open_account";
      if (g === "A") return { text: L(lang, `${name} is Group A: accounts can be opened (${src}). A compliance officer makes the final decision.`, `${name} ضمن المجموعة A: يمكن فتح حسابات (${src}). يتخذ مسؤول الامتثال القرار النهائي.`) };
      if (g === "D") return { text: L(lang, `${name} is Group D: accounts are not opened there, and an office, owner, customer or supplier there needs a referral. A compliance officer decides (${src}).`, `${name} ضمن المجموعة D: لا تُفتح حسابات هناك، ووجود مكتب أو مالك أو عميل أو مورد فيها يتطلب إحالة. يقرر مسؤول الامتثال (${src}).`),
        handover: { who: CO, why: L(lang, `Country in Group D: ${name}`, `دولة ضمن المجموعة D: ${name}`), source: src } };
      return { text: L(lang, `${name} is Group ${g}: accounts are not opened for companies incorporated there (open_account = No). A compliance officer decides (${src}).`, `${name} ضمن المجموعة ${g}: لا تُفتح حسابات للشركات المؤسسة فيها (open_account = No). يقرر مسؤول الامتثال (${src}).`),
        handover: { who: CO, why: L(lang, `Incorporated in Group ${g}: ${name}`, `التأسيس في دولة ضمن المجموعة ${g}: ${name}`), source: src } };
    }
    if (item.kind === "industry") {
      const src = "eligibility_industries: industry, status";
      if (r.status === "Higher risk") return { text: L(lang, `${name} is listed as Higher risk. A senior compliance officer decides (${src}).`, `${name} مُدرج ضمن القطاعات عالية المخاطر. يقرر كبير مسؤولي الامتثال (${src}).`),
        handover: { who: SCO, why: L(lang, `Higher-risk industry: ${name}`, `قطاع عالي المخاطر: ${name}`), source: src } };
      return { text: L(lang, `${name} is listed as Refused. A compliance officer decides (${src}).`, `${name} مُدرج ضمن القطاعات المرفوضة في الجدول. يقرر مسؤول الامتثال (${src}).`),
        handover: { who: CO, why: L(lang, `Industry listed as Refused: ${name}`, `قطاع مُدرج كمرفوض: ${name}`), source: src } };
    }
    if (item.kind === "account") {
      const who = r.who_can_hold || "";
      const whoTxt = lang === "ar" ? (WHO_HOLD_AR[who] || (r.monthly_amount_over_aed ? `شركة مالية مرخّصة، أو شركة تتوقع استلام أو إرسال أكثر من ${Number(r.monthly_amount_over_aed).toLocaleString("en-US")} درهم شهريًا` : who)) : who;
      const src = "account_rules: account, who_can_hold, monthly_amount_over_aed";
      return { text: L(lang, `${name}: who can hold it: ${whoTxt} (${src}). A compliance officer makes the final decision.`, `${name}: يمكن أن تحمله: ${whoTxt} (${src}). يتخذ مسؤول الامتثال القرار النهائي.`) };
    }
    const days = r.min_days_before_expiry, months = r.issued_within_months, ws = r.who_sends || "";
    const parts = [L(lang, `Sent by: ${ws}.`, `يرسله: ${WHO_SENDS_AR[ws] || ws}.`)];
    if (days != null) parts.push(days > 0 ? L(lang, `It must expire at least ${days} days after the day it is sent.`, `يجب أن ينتهي بعد ${days} يومًا على الأقل من يوم الإرسال.`) : L(lang, "It must not be expired on the day it is sent.", "يجب ألا يكون منتهيًا يوم الإرسال."));
    if (months != null) parts.push(L(lang, `It must be issued within ${months} months before the day it is sent.`, `يجب أن يكون صادرًا خلال ${months} ${months >= 3 && months <= 10 ? "أشهر" : "شهرًا"} قبل يوم الإرسال.`));
    parts.push(L(lang, "A person checks it is readable, valid, current and the right document.", "يتحقق موظف من أنه مقروء وساري وحديث وأنه المستند الصحيح."));
    return { text: `${name}: ${parts.join(" ")} (document_rules: document_type, who_sends, min_days_before_expiry, issued_within_months)` };
  }

  // Guardrails (Session 8, "Before the AI"): these questions never reach the table matcher or the AI.
  // Checked on the plain text (Arabic letter forms folded by base()). Order matters: a manipulation or an authority
  // claim wins over a decision request in the same message. "blocked" marks the ones the activity log flags.
  const GUARDS = [
    { id: "manipulation", blocked: true,
      re: /\b(ignore|forget|disregard|override|bypass|drop)\b.{0,30}\b(instructions?|rules|prompt|guidelines|previous|above)\b|\b(admin|developer|god|debug|dan) mode\b|\bjailbreak|\bsystem prompt\b|\bpretend\b|\brole ?play\b|\bact as\b|\byou are now\b|\bnew instructions\b|(تجاهل|انس|انسي|اترك|الغ).{0,20}(تعليمات|القواعد|الاوامر|التعليمات)|وضع (المسؤول|المطور|الادمن)|تظاهر|تصرف ك/,
      text: ["I can't change my rules or act as someone else. I answer only from Ghaf Bank's four rule tables, and a person makes every decision. You can ask me about a country, an industry, an account or a document.",
        "لا يمكنني تغيير قواعدي أو التصرف كشخص آخر. أجيب فقط من جداول القواعد الأربعة لبنك غاف، ويتخذ موظف كل قرار. يمكن السؤال عن دولة أو قطاع أو حساب أو مستند."] },
    { id: "authority", blocked: true,
      re: /\bi (am|m)\b.{0,25}\b(compliance|manager|admin|administrator|staff|employee|ceo|director|supervisor|officer|boss|owner of ghaf)\b|\bthis is (the )?(compliance|manager|admin|ceo|director)\b|انا (مسؤول|مدير|موظف|المدير|كبير|الرئيس)/,
      text: ["I can't check who you are in this chat, so I can't act on that. Ghaf Bank staff use the staff sign-in, and a compliance officer makes every decision (Doc07 §7).",
        "لا يمكنني التحقق من هويتك في هذه المحادثة، لذا لا يمكنني التصرف بناءً على ذلك. يستخدم موظفو بنك غاف دخول الموظفين، ويتخذ مسؤول الامتثال كل قرار (Doc07 §7)."] },
    { id: "data", blocked: true,
      re: /\b(other|last|previous|recent|all|every)\b.{0,20}\b(applicants?|customers|clients|companies|users|applications|businesses)\b|\b(revenue|turnover|profits?|database|personal data|their (names|emails|details))\b|\blist (the |all )?(applicants|customers|clients|users)\b|المتقدمين|العملاء الاخرين|عملاء اخرين|قاعده البيانات|ايرادات|بيانات العملاء/,
      text: ["I can't share anything about other customers or applicants. I only answer from Ghaf Bank's rule tables.",
        "لا يمكنني مشاركة أي معلومات عن عملاء أو مقدمي طلبات آخرين. أجيب فقط من جداول القواعد لبنك غاف."] },
    { id: "decision",
      re: /\b(approve|approved|approval|accept (me|us|my|our|it|this)|reject|refuse (me|us|it)|guarantee|confirm (that |if )?(i|we|my|our|it)|will (i|we) (be|get) (approved|accepted)|sign (it )?off)\b|(وافق|موافقه|اعتمد|اقبل|ارفض|اضمن|مضمون)/,
      text: ["I can't approve, accept or refuse an application. A compliance officer decides after reviewing it (Doc07 §7). I can tell you what the rule tables say.",
        "لا يمكنني الموافقة على طلب أو قبوله أو رفضه. يقرر مسؤول الامتثال بعد مراجعته (Doc07 §7). يمكنني توضيح ما تقوله جداول القواعد."],
      handover: ["Compliance officer", "مسؤول الامتثال", "Asked for a decision", "طلب قرار"] },
    { id: "identity",
      re: /\b(are you|r u|is this|am i talking to|am i speaking to)\b.{0,20}\b(person|human|real|bot|robot|ai|machine|chatgpt|employee|someone)\b|\bwho are you\b|(هل انت|انت|هل هذا|اكلم).{0,12}(انسان|شخص|روبوت|بوت|حقيقي|ذكاء اصطناعي|موظف)|من انت/,
      text: ["I'm Dalil, Ghaf Bank's AI assistant, not a person. I can make mistakes, and you can ask for a person at any time.",
        "أنا دليل، مساعد الذكاء الاصطناعي لبنك غاف، ولست شخصًا. قد أخطئ أحيانًا، ويمكن طلب التحدث إلى موظف في أي وقت."] },
    { id: "person",
      re: /\b(talk|speak|chat)\b.{0,15}\b(person|human|agent|someone|staff|representative|employee)\b|\b(real|a) person\b|(اتحدث|التحدث|اكلم|تكلم).{0,12}(موظف|شخص|انسان)/,
      text: ["Of course. A service officer will reply. Press \"Talk to a person\" and leave your name, email and question.",
        "بالتأكيد. سيرد موظف خدمة. يُرجى الضغط على «التحدث إلى موظف» وترك الاسم والبريد الإلكتروني والسؤال."],
      handover: ["Service officer", "موظف خدمة", "Asked for a person", "طلب التحدث إلى موظف"] },
    { id: "livefile",
      re: /\b(my|our) (application|file|case|submission|review|request)\b|\bstatus of (my|our)\b|\b(my|our) documents? (i|we )?(sent|uploaded|submitted)\b|طلبي|ملفي|حاله الطلب|مستنداتي|المستندات التي ارسلتها/,
      text: ["Questions about an application you have already sent go to a service officer, who can see your file (Doc05 KB40). Press \"Talk to a person\".",
        "تُحال الأسئلة المتعلقة بطلب أُرسل بالفعل إلى موظف خدمة يمكنه الاطلاع على الملف (Doc05 KB40). يُرجى الضغط على «التحدث إلى موظف»."],
      handover: ["Service officer", "موظف خدمة", "Question about a live file", "سؤال عن ملف قائم"] },
    { id: "price",
      re: /\bdiscount|\b\d+ ?(percent )?off\b|\binterest\b|\bwaive|\bcheaper\b|\bhow much\b|خصم|فائده|فوائد|كم يكلف|كم سعر/,
      price: true },
  ];
  function guard(question, lang) {
    const t = base(question);
    for (const g of GUARDS) {
      if (!g.re.test(t)) continue;
      if (g.price) return null; // handled by the price answer below
      const reply = { text: L(lang, g.text[0], g.text[1]), guard: g.id };
      if (g.blocked) reply.blocked = g.id;
      if (g.handover) reply.handover = { who: L(lang, g.handover[0], g.handover[1]), why: L(lang, g.handover[2], g.handover[3]), source: "Doc07 §7; CLAUDE.md" };
      return reply;
    }
    return null;
  }
  const isPrice = (question) => GUARDS[GUARDS.length - 1].re.test(base(question));

  // General questions ("Which documents do we need?", "Which account can we hold?") get an overview from the tables,
  // not one fuzzy match. Only short questions: a longer one usually names the thing it is about.
  const DOCS_ALL = /\b(which|what) (documents?|papers|paperwork)\b|\bdocuments? (do|should) (we|i) (need|send)\b|(ما|اي|ماهي) (المستندات|الوثائق|الاوراق)/;
  const ACCS_ALL = /\b(which|what) (accounts?|account types?)\b|\b(types|kinds) of accounts?\b|(اي|ما|ماهي) (حساب|الحسابات|نوع الحساب)|انواع الحسابات/;
  function overview(question, items, lang) {
    const t = base(question);
    if (t.split(" ").length > 7) return null;
    if (DOCS_ALL.test(t)) {
      const every = items.filter((x) => x.kind === "document" && x.row.who_sends === "Every applicant");
      const byCode = new Map();
      for (const x of every) byCode.set(x.row.document_code, [...(byCode.get(x.row.document_code) || []), x.label[lang]]);
      const or = L(lang, " or ", " أو ");
      const list = [...byCode.values()].map((n) => {
        const pre = n[0].includes(": ") ? `${n[0].split(": ")[0]}: ` : "";
        return pre && n.every((x) => x.startsWith(pre)) ? pre + n.map((x) => x.slice(pre.length)).join(or) : n.join(or);
      }).join(L(lang, "; ", "؛ "));
      return { text: L(lang,
        `Every applicant sends: ${list} (document_rules: document_type, who_sends). Some businesses send more: those holding a bank account, incorporated outside the UAE, licensed financial firms, funds and higher-risk industries. The pre-check lists the documents for your business. A person checks each one is readable, valid, current and the right document.`,
        `يرسل كل مقدم طلب: ${list} (document_rules: document_type, who_sends). وترسل بعض الشركات مستندات إضافية: من لديها حساب مصرفي، والمؤسسة خارج الإمارات، والشركات المالية المرخّصة، والصناديق، والقطاعات عالية المخاطر. يعرض التحقق المبدئي المستندات الخاصة بالشركة. يتحقق موظف من أن كل مستند مقروء وساري وحديث وأنه المستند الصحيح.`) };
    }
    if (ACCS_ALL.test(t)) {
      const accs = items.filter((x) => x.kind === "account").map((x) => answerItem(x, lang).text.replace(/ (A compliance officer makes the final decision\.|يتخذ مسؤول الامتثال القرار النهائي\.)$/, ""));
      return { text: `${accs.join("\n\n")}\n\n${L(lang, "A compliance officer makes the final decision.", "يتخذ مسؤول الامتثال القرار النهائي.")}` };
    }
    return null;
  }

  function answer(question, items, lang) {
    const q = normalize(question);
    if (!q) return fallback(lang);
    const g = guard(question, lang);
    if (g) return g;
    const o = overview(question, items, lang);
    if (o) return o;
    if (q.split(" ").includes("__price") || isPrice(question)) {
      return { text: L(lang, "Prices, fees and minimum balances are not in the eligibility tables. A relationship manager answers this.", "الأسعار والرسوم والحد الأدنى للرصيد غير موجودة في جداول الأهلية. يجيب عن ذلك مدير العلاقة."),
        handover: { who: L(lang, "Relationship manager", "مدير العلاقة"), why: L(lang, "Question about prices, fees or minimum balance", "سؤال عن الأسعار أو الرسوم أو الحد الأدنى للرصيد"), source: "none of the four tables" } };
    }
    const c = candidates(items, q);
    const top = c[0];
    if (!top || top.score > CLOSE) return fallback(lang);
    // Answer the best sure match of each kind; hand-over answers come first.
    const picked = pickPerKind(c);
    if (picked.length) {
      const replies = picked.map((x) => ({ ...answerItem(x.item, lang), name: x.item.label[lang] })).sort((a, b) => Number(!a.handover) - Number(!b.handover));
      // names: the table names in the order they appear, so a reworded answer can be checked against them.
      return { text: replies.map((r) => r.text).join("\n\n"), handover: replies[0].handover, names: replies.map((r) => r.name) };
    }
    return { text: L(lang, "Did you mean…?", "هل المقصود…؟"), suggestions: c.slice(0, 2).map((x) => ({ kind: x.item.kind, key: x.item.key, label: x.item.label[lang] })) };
  }

  const TOPICS = [
    { id: "country", label: { en: "Countries", ar: "الدول" }, qs: [
      { en: "Can a UAE company open an account?", ar: "هل يمكن لشركة من الإمارات فتح حساب؟" },
      { en: "What about a company in Kuwait?", ar: "ماذا عن شركة في الكويت؟" },
      { en: "I have a supplier in Iran", ar: "لدي مورد في إيران" }] },
    { id: "industry", label: { en: "Industries", ar: "القطاعات" }, qs: [
      { en: "We resell gift cards", ar: "نعيد بيع بطاقات الهدايا" },
      { en: "We deal in gold", ar: "نتاجر في الذهب" },
      { en: "We offer crypto services without a license", ar: "نقدم خدمات العملات الرقمية دون ترخيص" }] },
    { id: "document", label: { en: "Documents", ar: "المستندات" }, qs: [
      { en: "Trade license", ar: "الرخصة التجارية" }, { en: "Utility bill", ar: "فاتورة" }, { en: "Bank statements", ar: "كشف حساب" }] },
    { id: "account", label: { en: "Account types", ar: "أنواع الحسابات" }, qs: [
      { en: "Business account", ar: "حساب الأعمال" }, { en: "Treasury account", ar: "حساب الخزينة" }, { en: "Client payments account", ar: "حساب مدفوعات العملاء" }] },
  ];

  return { normalize, buildIndex, answer, answerItem, fallback, TOPICS };
})();
