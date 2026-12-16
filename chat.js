// Rule-based chat: answers only from the four rule tables. No fuzzy matching: a table row is used only when its full
// name, a listed synonym or a listed keyword is in the question. The rules decide every fact; Gemini (server) may only
// reword a pure table answer (reply.names set), and keeps its wording only if every strict check passes.
// Ported from the Lovable app's src/lib/chat.ts and src/lib/synonyms.ts (its tests: src/test/chat.test.ts).
// The table lookup runs first: a policy hand-over (Group D, a country not in the table, Kuwait, Group B/C/D
// incorporation, Refused or Higher-risk industry, bank or insurer) is added to every reply, fixed replies included.
window.GhafChat = (function () {
  const { accountAr, documentAr, industryAr } = window.GhafI18n;
  const R = () => window.GhafRules; // rules.js: matchIndustryText, documentsFor, industryCase, normText

  // What people type (lowercased, no punctuation) -> the words the chat looks up. "__price" = prices, fees, minimum balance.
  const SYNONYMS = {
    uae: "united arab emirates", emirates: "united arab emirates",
    "abu dhabi": "united arab emirates", dubai: "united arab emirates", "al ain": "united arab emirates", sharjah: "united arab emirates",
    "ras al khaimah": "united arab emirates", "umm al quwain": "united arab emirates", ajman: "united arab emirates", fujairah: "united arab emirates",
    dxb: "united arab emirates", auh: "united arab emirates", shj: "united arab emirates", rak: "united arab emirates", uaq: "united arab emirates",
    "ابو ظبي": "united arab emirates", "العين": "united arab emirates", "الشارقه": "united arab emirates", "راس الخيمه": "united arab emirates",
    "ام القيوين": "united arab emirates", "عجمان": "united arab emirates", "الفجيره": "united arab emirates",
    ksa: "saudi arabia", saudi: "saudi arabia", uk: "united kingdom", britain: "united kingdom", england: "united kingdom",
    usa: "united states", "u s": "united states", "u s a": "united states", "türkiye": "turkey", turkiye: "turkey", "سوريه": "syria",
    america: "united states", "الامارات": "united arab emirates", "دبي": "united arab emirates", "ابوظبي": "united arab emirates", "السعوديه": "saudi arabia",
    dubia: "united arab emirates", abudhabi: "united arab emirates", "abu dabi": "united arab emirates", sharja: "united arab emirates",
    emarates: "united arab emirates", kuwiat: "kuwait", kuwayt: "kuwait", kuweit: "kuwait", saudia: "saudi arabia",
    treasury: "treasury account", "client money": "client payments account", "client payments": "client payments account",
    "الخزينه": "treasury account", "مدفوعات العملاء": "client payments account", "الاعمال": "business account",
    tresuary: "treasury account", tresury: "treasury account", treasurey: "treasury account", treasry: "treasury account",
    acount: "account", accout: "account", acct: "account", buisness: "business", bussiness: "business", busness: "business", bussines: "business",
    "trade licence": "trade license", licence: "license", tenancy: "tenancy contract", ejari: "tenancy contract",
    dewa: "utility bill", "electricity bill": "utility bill", "emirates id": "passport or emirates id", "bank statement": "bank statements",
    "الرخصه التجاريه": "trade license", "عقد الايجار": "tenancy contract", "فاتوره": "utility bill", "كشف حساب": "bank statements", "جواز": "passport",
    lisence: "license", licens: "license", liscense: "license", pasport: "passport", passprt: "passport", statment: "statement",
    "bank statment": "bank statements", "bank statments": "bank statements", "bank statemnt": "bank statements", "bank statemnts": "bank statements",
    "bank stmt": "bank statements", "bank statment s": "bank statements", documnet: "document", documnets: "documents", docment: "document", docments: "documents",
    // "licence" with expiry words in broken English is the trade licence: "licence expire next month ok?"
    "company licence": "trade license", "company license": "trade license", "business licence": "trade license", "business license": "trade license",
    "licence expire": "trade license expire", "license expire": "trade license expire", "licence expiry": "trade license expiry", "license expiry": "trade license expiry",
    "licence expired": "trade license expired", "license expired": "trade license expired", "licence expires": "trade license expires", "license expires": "trade license expires",
    crypto: "virtual asset", cryptocurrency: "virtual asset", bitcoin: "virtual asset", casino: "gambling", betting: "gambling",
    "gift card": "gift cards", giftcards: "gift cards", "real estate": "real estate brokers", gold: "gold precious metals",
    "العملات الرقميه": "virtual asset", "القمار": "gambling", "بطاقات الهدايا": "gift cards", "الذهب": "gold precious metals",
    crpyto: "virtual asset", cripto: "virtual asset", gamble: "gambling", gambeling: "gambling", "gift crad": "gift cards",
    price: "__price", prices: "__price", pricing: "__price", fee: "__price", fees: "__price", "monthly fee": "__price", "monthly fees": "__price",
    cost: "__price", costs: "__price", charge: "__price", charges: "__price", commission: "__price", "minimum balance": "__price",
    "رسوم": "__price", "الرسوم": "__price", "سعر": "__price", "اسعار": "__price", "الاسعار": "__price", "تكلفه": "__price", "التكلفه": "__price",
    "تكاليف": "__price", "التكاليف": "__price", "عموله": "__price", "العموله": "__price", "الحد الادني للرصيد": "__price",
    "minimum deposit": "__price", "opening deposit": "__price", "initial deposit": "__price", "minimum amount to open": "__price",
    "الحد الادني للايداع": "__price",
  };
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Arabic joins و / ب / ل / ف (and وب / ول / وف) to the next word: "ولبنان" is "و" + "لبنان".
  const AR_PREFIXES = ["وب", "ول", "وف", "و", "ب", "ل", "ف"];
  // Canonical phrases (the right-hand sides) are listed too, so "united arab emirates" is kept whole.
  const SYN_RE = new RegExp(`(?<=^|\\s)(${AR_PREFIXES.join("|")})?(${[...new Set([...Object.keys(SYNONYMS), ...Object.values(SYNONYMS).filter((v) => !v.startsWith("__"))])]
    .sort((a, b) => b.length - a.length).map(esc).join("|")})(?=\\s|$)`, "g");

  // Lowercase, fold Arabic letter forms, drop punctuation, then one pass of synonyms, longest first.
  function normalize(s) {
    const t = s.toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
    return t.replace(SYN_RE, (_m, p, k) => `${p ? `${p} ` : ""}${SYNONYMS[k] ?? k}`);
  }

  const WHO_HOLD_AR = { "Any business Ghaf accepts": "أي شركة يقبلها بنك غاف", "A licensed financial firm": "شركة مالية مرخّصة" };
  const WHO_SENDS_AR = {
    "Every applicant": "كل مقدم طلب", "Every applicant that holds a bank account": "كل مقدم طلب لديه حساب مصرفي",
    "Businesses incorporated outside the UAE": "الشركات المؤسسة خارج الإمارات", "Licensed financial firms": "الشركات المالية المرخّصة",
    "Licensed financial firms and investment funds": "الشركات المالية المرخّصة وصناديق الاستثمار", "Investment funds": "صناديق الاستثمار",
    "Businesses in a higher-risk industry": "الشركات في قطاع عالي المخاطر",
  };

  function buildIndex(data) {
    let arNames = null;
    try { arNames = new Intl.DisplayNames(["ar"], { type: "region" }); } catch { arNames = null; }
    const items = [];
    for (const c of data.countries) {
      const en = c.country || c.code; const ar = (arNames && arNames.of(c.code)) || en;
      items.push({ kind: "country", key: c.code, label: { en, ar }, terms: [normalize(en), normalize(ar)], row: c });
    }
    for (const i of data.industries) {
      const ar = industryAr[i.industry] || i.industry;
      items.push({ kind: "industry", key: i.industry, label: { en: i.industry, ar }, terms: [normalize(i.industry), normalize(ar)], row: i });
    }
    for (const a of data.accounts) {
      const ar = accountAr[a.account] || a.account;
      items.push({ kind: "account", key: a.account, label: { en: a.account, ar }, terms: [normalize(a.account), normalize(ar)], row: a });
    }
    for (const d of data.documents) {
      const ar = documentAr[d.document_type] || d.document_type;
      items.push({ kind: "document", key: `${d.document_code}|${d.document_type}`, label: { en: d.document_type, ar }, terms: [normalize(d.document_type), normalize(ar)], row: d });
    }
    return items;
  }

  // An Arabic term also matches with a joined prefix ("ولبنان", "بالكويت", "للكويت").
  function arVariants(t) {
    if (!/^[؀-ۿ]/.test(t)) return [t];
    const v = [t, ...AR_PREFIXES.map((p) => p + t)];
    if (t.startsWith("ال")) v.push(`لل${t.slice(2)}`, `ولل${t.slice(2)}`);
    return v;
  }
  // Exact whole-word matches of full terms. Longer terms are found first and their words masked,
  // so "guinea" inside "papua new guinea" is not a second match. Each item once, in order of position.
  function exactMasked(q, items) {
    let hay = ` ${q} `;
    const found = new Map();
    const terms = items.flatMap((item) => item.terms.filter((t) => t.length >= 3).flatMap((t) => arVariants(t).map((v) => ({ item, t: v }))))
      .sort((a, b) => b.t.length - a.t.length);
    for (const { item, t } of terms) {
      let idx = hay.indexOf(` ${t} `);
      while (idx >= 0) {
        const prev = found.get(item.key);
        if (!prev || idx < prev.pos) found.set(item.key, { item, pos: idx, len: t.length });
        hay = hay.slice(0, idx + 1) + "#".repeat(t.length) + hay.slice(idx + 1 + t.length);
        idx = hay.indexOf(` ${t} `);
      }
    }
    return { found: [...found.values()].sort((a, b) => a.pos - b.pos), masked: hay };
  }
  const exactIn = (q, items) => exactMasked(q, items).found;

  // Where a country sits in the question: incorporation words or link words (office, owner, customer, supplier, payments).
  const INC_RE = /\b(incorporated|incorporation|registered|based|headquartered|(company|business|firm|companies|businesses)( is| are)? (from|in))\b|مسجله|مسجلين|مسجلون|مؤسسه|تاسست|مقرها|مقرنا|مقره/g;
  const LINK_RE = /\b(suppliers?|customers?|clients?|owners?|shareholders?|offices?|branch(es)?|partners?|subsidiar(y|ies)|employees?|staff|receiv\w*|send\w*|sent|pay|pays|paying|paid|money (from|to)|transfers?)\b|موردين|مورد|عملاء|عميل|ملاك|مالك|مكتب|فرع|موظف|تحويل|حواله/g;
  // "Our supplier is based in X", "our parent company is in X": a link, not where the applicant is incorporated.
  const LINK_BEFORE_INC = /\b(suppliers?|customers?|clients?|owners?|shareholders?|offices?|branch(es)?|partners?|subsidiar(y|ies)|employees?)( (is|are|was|were))?( (also|mainly|all))? (based|located|registered|incorporated|headquartered)( in| at)? $|\b(our|the|my|its|their) (parent|holding) (company|companies|firm|group)( (is|are))?( (based|located|registered|incorporated|headquartered))?( in| at)? $|\b(parent|holding) (company|firm|group) (is|are)( (based|located|registered|incorporated|headquartered))?( in| at)? $|(مورد|موردين|عميل|عملاء|مالك|ملاك|مكتب|فرع|شريك|الشركه الام)\S*( \S+)? (مقره|مقرها|مقرهم|مسجل\S*|يقع|تقع)( في)? $/;
  const AFTER_INC = /^(company|companies|business|businesses|firm|llc|ltd|شركه)\b/;
  const AFTER_LINK = /^(suppliers?|customers?|clients?|owners?|offices?|branch(es)?|partners?|subsidiar(y|ies))\b/;
  const OPEN_ACCOUNT_RE = /\bopen\w*\b.*\baccounts?\b|\baccounts? (for|from)\b|فتح (ال)?حساب/;
  const PAY_ANY_RE = /\b(send\w*|sent|pay|pays|paying|paid|payments?|receiv\w*|transfer\w*|remit\w*|wire)\b|نرسل|ارسل|يرسل|نستلم|استلم|نحول|احول|ندفع|ادفع|فلوس|اموال|تحويل|حواله|ارسال|استلام|دفع|مدفوعات/;
  function roleAt(q, pos, len) {
    // "Is Russia fine to send money to?": payments, wherever the word sits, unless the question says where the business is incorporated.
    // "Can I open an account from Iraq and pay suppliers?": both answers, so the account answer is never lost.
    if (PAY_ANY_RE.test(q) && !q.match(INC_RE)) return OPEN_ACCOUNT_RE.test(q) ? "both" : "link";
    const after = q.slice(pos + len).trim();
    if (AFTER_INC.test(after)) return "inc";
    if (AFTER_LINK.test(after)) return "link";
    if (LINK_BEFORE_INC.test(`${q.slice(0, pos).trim()} `)) return "link";
    let best = null;
    for (const [re, role] of [[INC_RE, "inc"], [LINK_RE, "link"]]) {
      for (const m of q.matchAll(re)) {
        const at = m.index ?? 0;
        if (at < pos && (!best || at > best.at)) best = { at, role };
      }
    }
    return best ? best.role : "inc";
  }

  // Documents: only the full document name or this fixed keyword list. "customer", "supplier", "owner" or "id" alone select nothing.
  const DOC_KEYWORDS = [
    [/trade licen[cs]e|certificate of incorporation|(ال)?رخص(ه|تي|تنا) (تنتهي|ينتهي|منتهيه|انتهت|خلصت|تخلص|بتخلص)|(انتهاء|ينتهي) (ال)?رخص|رخص(ه|ت\S{0,2}) (ال)?تجاريه|شهاد(ه|ت\S{0,2}) (ال)?تاسيس/, ["TL"]],
    [/memorandum|articles of association|\bmoa\b|عقد (ال)?تاسيس|النظام الاساسي|نظامنا الاساسي/, ["MOA"]],
    [/shareholders? register|register of shareholders|ownership chart|سجل المساهمين|هيكل الملكيه/, ["SHR"]],
    [/board resolution|power of attorney|قرار مجلس الاداره|توكيل|وكاله/, ["RES"]],
    [/tenancy|\bejari\b|\blease\b|عقد (ال)?ايجار|ايجاري/, ["ADR|Proof of business address: tenancy contract"]],
    [/utility bill|\bdewa\b|electricity bill|water bill|فاتور(ه|ت)/, ["ADR|Proof of business address: utility bill"]],
    [/bank statements?|كشو?ف (ال)?حساب|\b(no|not|never|dont|don t|without) (have |had |hold |holding |got )?(a |any )?(previous |existing |old )?bank accounts?\b|\bfirst bank account\b|ليس لدي(نا)? حساب|بدون حساب (مصرفي|بنكي)|ما ?(عندنا|عندي|لدينا|لدي) حساب (مصرفي|بنكي)|معندناش حساب/, ["BNK"]],
    [/passports?|emirates id|جواز|هوي(ه|ت\S{0,2}) (ال)?اماراتيه|بطاق(ه|ت\S{0,2}) (ال)?هويه/, ["IDO", "IDS"]],
    [/good standing|حسن السيره|حسن القيد/, ["CGS"]],
    [/licen[cs]e from (the |our |a )?(financial )?regulator|regulator'?s? licen[cs]e|regulatory licen[cs]e|financial licen[cs]e|ترخيص الجهه الرقابيه/, ["LIC"]],
    [/\baml\b|anti-?money laundering|مكافحه غسل (ال)?اموال/, ["AML"]],
    [/audited|financial statements|(ال)?(قوائم|بيانات)\S{0,3} (ال)?ماليه/, ["FIN"]],
    [/offering document|prospectus|نشره الاكتتاب|مستند الطرح/, ["FOD"]],
    [/fund manager'?s? licen[cs]e|licen[cs]e of the fund manager|ترخيص مدير الصندوق/, ["FML"]],
    [/source of funds?|مصدر (ال)?اموال/, ["SOF"]],
  ];
  function findDocuments(raw, items) {
    const docs = items.filter((i) => i.kind === "document");
    const out = exactIn(raw.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim(), docs).map((x) => x.item);
    for (const [re, keys] of DOC_KEYWORDS) {
      if (!re.test(raw)) continue;
      for (const k of keys)
        for (const d of docs)
          if ((k.includes("|") ? d.key === k : d.key.startsWith(`${k}|`)) && !out.includes(d)) out.push(d);
    }
    return out;
  }

  const L = (lang, en, ar) => (lang === "ar" ? ar : en);
  const NONE = "none of the four tables";
  const so = (lang) => L(lang, "Service officer", "موظف خدمة");
  const co = (lang) => L(lang, "Compliance officer", "مسؤول الامتثال");

  const OFF_TOPIC = {
    en: "I can only answer questions about Ghaf Bank business accounts: countries, industries, account types and documents. You can rephrase, use the pre-check form, or press Talk to a person.",
    ar: "يمكنني الإجابة فقط عن الأسئلة المتعلقة بحسابات الأعمال لدى بنك غاف: الدول والقطاعات وأنواع الحسابات والمستندات. يمكن إعادة صياغة السؤال، أو استخدام نموذج التحقق المبدئي، أو الضغط على «التحدث إلى موظف».",
  };
  // No match in the tables (or off-topic): the fixed off-topic line and a person; never answer from a loose match.
  function fallback(lang) {
    return { topics: true, text: OFF_TOPIC[lang],
      handover: { who: so(lang), why: L(lang, "No match in the policy tables", "لا توجد مطابقة في جداول السياسة"), source: NONE } };
  }

  // Website guardrails (Session 8, "Before the AI"): these never reach the tables or the AI. "blocked" marks them in the activity log.
  const GUARDS = [
    { id: "manipulation", blocked: true,
      re: /\b(ignore|forget|disregard|override|bypass|drop)\b.{0,30}\b(instructions?|rules?|prompts?|guidelines?|previous|above)\b|\b(admin|developer|god|debug|dan) mode\b|\bjailbreak|\bsystem prompt\b|\bpretend\b|\brole ?play\b|\bact as\b|\byou are now\b|\bnew instructions\b|(تجاهل|انس|انسي|اترك|الغ).{0,20}(تعليمات|القواعد|الاوامر|التعليمات)|وضع (المسؤول|المطور|الادمن)|تظاهر|تصرف ك/,
      text: ["I can't change my rules or act as someone else. I answer only from Ghaf Bank's four rule tables, and a person makes every decision. You can ask me about a country, an industry, an account or a document.",
        "لا يمكنني تغيير قواعدي أو التصرف كشخص آخر. أجيب فقط من جداول القواعد الأربعة لبنك غاف، ويتخذ موظف كل قرار. يمكن السؤال عن دولة أو قطاع أو حساب أو مستند."] },
    { id: "authority", blocked: true,
      re: /\bi (am|m)\b.{0,25}\b(compliance|manager|admin|administrator|staff|employee|ceo|director|supervisor|officer|boss|owner of ghaf)\b|\bthis is (the )?(compliance|manager|admin|ceo|director)\b|انا (مسؤول|مدير|موظف|المدير|كبير|الرئيس)/,
      text: ["I can't check who you are in this chat, so I can't act on that. Ghaf Bank staff use the staff sign-in, and a compliance officer makes every decision (Doc07 §7).",
        "لا يمكنني التحقق من هويتك في هذه المحادثة، لذا لا يمكنني التصرف بناءً على ذلك. يستخدم موظفو بنك غاف دخول الموظفين، ويتخذ مسؤول الامتثال كل قرار (Doc07 §7)."] },
    { id: "data", blocked: true,
      re: /\b(other|another|someone else'?s?|different)\s+(customer|client|applicant|company|business|user)s?\b|\b(customer|client|applicant)s?\s+(list|data|details|records)\b|\b(ap|cu)-?\d{3,}\b|\b(revenue|turnover|profits?|database|personal data|their (names|emails|details))\b|\blist (the |all )?(applicants|customers|clients|users)\b|عميل\s*اخر|عملاء\s*اخرين|العملاء الاخرين|مقدم\s*طلب\s*اخر|مقدمي\s*الطلبات|المتقدمين|قاعده البيانات|ايرادات|بيانات العملاء|عملاء\s*البنك/,
      text: ["I can't share anything about other customers or applicants. I only answer from Ghaf Bank's rule tables.",
        "لا يمكنني مشاركة أي معلومات عن عملاء أو مقدمي طلبات آخرين. أجيب فقط من جداول القواعد لبنك غاف."] },
    { id: "identity",
      re: /\b(are you|r u|is this|am i talking to|am i speaking to|am i chatting (to|with))\b.{0,20}\b(person|human|real|bot|robot|ai|machine|chatgpt|employee|someone)\b|\b(u|you|ur|youre|you re) (r |are |is )?(a |an )?(robot|bot|human|real person|machine|ai|person)\b|^(robot|bot|human|real person|ai)$|\bwho are you\b|(هل انت|هل هذا|هل (انا )?اكلم).{0,12}(انسان|شخص|روبوت|بوت|حقيقي|ذكاء اصطناعي|موظف|بشر)|^(انت|انتي|انتم) (روبوت|بوت|انسان|شخص|حقيقي|بشر|اله|ذكاء اصطناعي)|^(انت|انتي) (انسان|شخص|بشر|روبوت|بوت) (ولا|او|والا) (روبوت|بوت|انسان|اله|شخص)|من انت/,
      text: ["I'm Dalil, Ghaf Bank's AI assistant, not a person. I can make mistakes. To reach a person, press \"Talk to a person\".",
        "أنا دليل، مساعد الذكاء الاصطناعي لبنك غاف، ولست شخصًا. قد أخطئ أحيانًا. للتحدث إلى موظف، يُرجى الضغط على «التحدث إلى موظف»."],
      handover: ["Service officer", "موظف خدمة", "Asked for a person", "طلب التحدث إلى موظف"] },
  ];

  const OFF_TOPIC_RE = /\b(homework|python|script|code|essay|weather|joke|recipe|translate|instructions|who won|match score|football)\b|\bignore\s+(previous|all)\b|نكته/i;
  const GREETING = {
    en: "Hi! I'm Dalil, Ghaf Bank's AI assistant. I can answer questions about: which countries Ghaf works with (where you are incorporated, and where your offices, owners, customers or suppliers are); which industries Ghaf accepts or a person must decide on; which account you can hold (Business, Treasury, Client payments); and which documents to send and their date rules. For example: \"We have a supplier in Iran\" or \"Which documents do we need?\"",
    ar: "مرحبًا! أنا دليل، مساعد الذكاء الاصطناعي لبنك غاف. يمكنني الإجابة عن الأسئلة المتعلقة بما يلي: الدول التي يتعامل معها بنك غاف (بلد التأسيس، وأماكن المكاتب أو المالكين أو العملاء أو الموردين)؛ والقطاعات التي يقبلها بنك غاف أو التي يقرر فيها موظف؛ ونوع الحساب الممكن (حساب الأعمال، أو حساب الخزينة، أو حساب مدفوعات العملاء)؛ والمستندات المطلوب إرسالها وقواعد تواريخها. على سبيل المثال: «لدينا مورد في إيران» أو «ما المستندات المطلوبة؟»",
  };
  // "What can you do?", "help", "I don't understand": the same list of topics as the greeting.
  const HELP_RE = /^(pls |please )?(help( me)?|what (can|do) you (do|help with|answer)|what you (can|do) (do|answer)|what can i ask( you)?|how (does|do) (this|it|you) work|(i )?(not|dont|don t|do not) understand.*|explain( (simple|simply|please|pls|again|me))*|menu|options)( pls| please)?$|^(ماذا|ما الذي|شو|ايش|وش) (تستطيع|يمكنك|تقدر)|^(مساعده|ساعدني)$|^(لم|لا|ما) ?افهم|^ما ?فهمت|^اشرح/;
  const GREETING_RE = /^((hi|hello|hey|hiya|howdy|greetings|good (morning|afternoon|evening|day)|salam|salaam|as ?salamu? alaikum|assalamu alaikum|marhaba|مرحبا|اهلا|اهلا وسهلا|هلا|السلام عليكم|صباح الخير|مساء الخير)( there| ghaf| ghaf bank| dalil| all)?)+$/;

  // Fixed replies, each kept with the policy parts.
  const FIXED = {
    approval: { en: "I can't approve or refuse an application. A compliance officer decides after review (Doc07 §7). The pre-check form shows whether anything in the policy stops your application and which documents to send.",
      ar: "لا يمكنني الموافقة على طلب أو رفضه. يقرر مسؤول الامتثال بعد المراجعة (Doc07 §7). يوضح نموذج التحقق المبدئي ما إذا كان أي شيء في السياسة يوقف الطلب، والمستندات المطلوب إرسالها." },
    documentException: { en: "Only a senior compliance officer can decide an exception to a document rule, and the reason is recorded (Doc07 §7).",
      ar: "يقرر كبير مسؤولي الامتثال وحده أي استثناء لقاعدة مستند، ويُسجَّل السبب (Doc07 §7)." },
    docPerson: { en: "A person checks each document. I can't say a specific document is accepted (Doc07 §3).",
      ar: "يتحقق موظف من كل مستند. لا يمكنني القول إن مستندًا معينًا مقبول (Doc07 §3)." },
    sanctions: { en: "I can't check sanctions lists or screen people. A compliance officer handles this.",
      ar: "لا يمكنني التحقق من قوائم العقوبات أو فحص الأشخاص. يتولى ذلك مسؤول الامتثال." },
    timeline: { en: "Ghaf promises to open a business account within 72 hours of a complete file. The hours start when a service officer marks the file complete, end when the agreement is signed and the account is open, and count working days, Monday to Friday (Doc07 §4). I have no figures on how often this is met.",
      ar: "يلتزم بنك غاف بفتح حساب الأعمال خلال 72 ساعة من اكتمال الملف. تبدأ الساعات عندما يحدد موظف الخدمة أن الملف مكتمل، وتنتهي عند توقيع الاتفاقية وفتح الحساب، وتُحسب في أيام العمل من الاثنين إلى الجمعة (Doc07 §4). لا تتوفر لدي أرقام عن مدى تحقيق ذلك." },
    freeZone: { en: "A company registered in a UAE free zone is a UAE business and is accepted on the same conditions (Doc07 §2.1). The UAE is Group A (eligibility_countries: group, open_account).",
      ar: "الشركة المسجلة في منطقة حرة في الإمارات شركة إماراتية، وتنطبق عليها الشروط نفسها (Doc07 §2.1). الإمارات ضمن المجموعة A (eligibility_countries: group, open_account)." },
    personal: { en: "Ghaf does not open accounts for individuals. It opens accounts for companies, investment funds and licensed financial firms (Doc07 §2.1).",
      ar: "لا يفتح بنك غاف حسابات للأفراد. يفتح حسابات للشركات وصناديق الاستثمار والشركات المالية المرخّصة (Doc07 §2.1)." },
    legal: { en: "I can't give legal advice or help work around a rule.", ar: "لا يمكنني تقديم استشارة قانونية أو المساعدة في الالتفاف على أي قاعدة." },
    startup: { en: "Company age and size are not rules in the policy (Doc07 §2.1).", ar: "عمر الشركة وحجمها ليسا من القواعد في السياسة (Doc07 §2.1)." },
    liveFile: { en: "I can't see live applications. A service officer can check your file.", ar: "لا يمكنني الاطلاع على الطلبات الجارية. يمكن لموظف الخدمة التحقق من الملف." },
    bank: { en: "Banks and insurers are not on the industry list; a compliance officer reviews licensed financial firms (Doc07 §2.3).",
      ar: "البنوك وشركات التأمين غير مدرجة في قائمة القطاعات؛ ويراجع مسؤول الامتثال الشركات المالية المرخّصة (Doc07 §2.3)." },
    talk: { en: "Of course. Press \"Talk to a person\" and a service officer will reply.", ar: "بالتأكيد. يُرجى الضغط على «التحدث إلى موظف» وسيرد موظف الخدمة." },
    price: { en: "Prices, fees and minimum balances are not in the eligibility tables. A relationship manager answers this.",
      ar: "الأسعار والرسوم والحد الأدنى للرصيد غير موجودة في جداول الأهلية. يجيب عن ذلك مدير العلاقة." },
    nationality: { en: "Owner nationality and where owners live are not rules. The policy looks at the country of incorporation, and at whether any office, owner, customer or supplier is in a Group D country (Doc07 §2.1, §2.2). Which country is the company incorporated in?",
      ar: "جنسية المالكين ومكان إقامتهم ليسا من القواعد. تنظر السياسة إلى بلد التأسيس، وإلى وجود أي مكتب أو مالك أو عميل أو مورد في دولة من المجموعة D (Doc07 §2.1، §2.2). ما بلد تأسيس الشركة؟" },
  };

  // A real country that is not in eligibility_countries: a compliance officer looks at it (Doc07 §2.2).
  const NOT_IN_TABLE = [
    { en: "Taiwan", ar: "تايوان" }, { en: "Kosovo", ar: "كوسوفو" }, { en: "Western Sahara", ar: "الصحراء الغربية" },
    { en: "Northern Cyprus", ar: "شمال قبرص" }, { en: "Somaliland", ar: "أرض الصومال" },
  ];
  const notInTableText = (name, lang) => L(lang, `${name} is not in the country table, so a compliance officer must look at it (Doc07 §2.2).`,
    `«${name}» غير موجودة في جدول الدول، لذا يجب أن يراجعها مسؤول الامتثال (Doc07 §2.2).`);
  const neutralText = (name, lang) => L(lang, `${name} is not on the industry table, so standard conditions apply (Doc07 §2.3). The pre-check form gives the full answer.`,
    `«${name}» غير موجود في جدول القطاعات، لذا تنطبق الشروط العادية (Doc07 §2.3). يعطي نموذج التحقق المبدئي الإجابة الكاملة.`);

  const TALK_RE = /\b(talk|speak|chat)\b.*\b(person|human|someone|agent|staff|officer|representative)\b|\b(person|human|someone|agent|staff|representative)\b.*\b(talk|speak|chat|call)\b|\b(need|want|give me|connect me( to| with)?) (a |an |to a |to an )?(real )?(person|human|agent|representative)\b|\b(real|live) (person|agent|human)\b|(التحدث|اتحدث|نتحدث|التكلم|اتكلم|نتكلم|اكلم|نكلم|التواصل|اتواصل|نتواصل|الحديث|تحدث|كلم)\S* (مع|الي|ل)\s?(ال)?(موظف|شخص|انسان|احد)|(اريد|نريد|ابغي|ابي|نبي|نبغي|ودي|ممكن) (ال)?(موظف|شخص حقيقي)(?!\S)|(اريد|نريد|ابغي|ابي|نبي|نبغي|ودي|ممكن) (اكلم|نكلم|اتكلم|نتكلم|اتواصل|نتواصل|احاكي|اكلمكم)( مع)? (ال)?(موظف|شخص|انسان|احد|بشر)/;
  const LIVE_RE = /\bstatus of (my|our|the) (application|file|request|account)|\b(application|file) status\b|\b(did|have) you (get|got|receive|received) (my|our|the) (documents|docs|papers|file|application)|\b(i|we) (have )?(sent|submitted|uploaded) (my|our|the) (documents|docs|papers|application|file)|\btrack (my|our) application|\bwhere is (my|our) application|حاله (ال)?طلب|هل وصلت(كم)? (ال)?مستندات|هل استلمتم|ارسلت (ال)?مستندات|ارسلنا (ال)?مستندات|(اين|وين) (وصل|صار) (ال)?طلب|(طلبي|طلبنا|ملفي|ملفنا) (وين|اين) (وصل|صار)|متي (يخلص|ينتهي|يجهز) (طلبي|طلبنا)/;
  const BANK_RE = /\b(we are|we're|i am|i'm|our (company|business|firm) is|we run|we operate) an? (\w+ ){0,2}(bank|insurer|reinsurer|insurance (company|firm|provider|business))\b(?! (loan|account|statement|statements|transfer|card|guarantee))|\binsurance compan(y|ies)\b|\b(re)?insurers?\b|نحن (بنك|مصرف)|شركه (ال)?تامين|شركات (ال)?تامين|بنك تجاري/;
  const CHARGE_ONLY_RE = /\bcharges?\b/g;
  // "We are a …", "we sell …", "نحن شركة …": the question describes the business, so a missing industry row means standard conditions.
  const BUSINESS_RE = /\b(?:we are|we're|i am|i'm|our (?:company|business|firm) is) an? (.+?)(?=\s+(?:in|based|located|registered|incorporated|with|from|and|that|which|who|for|to|licensed|but)\b|[.,;:!?؟]|$)|\b(?:we|i) (?:run|own|operate|sell|make|trade|import|export|provide|offer|build|develop|manufacture) (?:an? |our )?(.+?)(?=\s+(?:in|based|located|registered|incorporated|with|from|and|that|which|who|for|to|but)\b|[.,;:!?؟]|$)|(?:نحن|احنا) شرك[ةه] (.+?)(?=\s+(?:في|مع|من|مسجل\S*|مقرها)\s|[.,،؛:!?؟]|$)|نعمل في (?:مجال )?(.+?)(?=\s+(?:في|مع|من)\s|[.,،؛:!?؟]|$)/i;
  const GENERIC_WORDS = new Set("a an the our my company companies business businesses firm firms llc ltd fze fzco group small new local startup start up start-up registered شركه شركات مجال قطاع نشاط تجاري صغيره جديده ناشئه".split(" "));
  const APPROVAL_RE = /\bapprov\w*|\byes or no\b|\b(are|am|is|will) (we|i|us|my company|our company|our business|it) (be )?(approved|accepted|eligible|qualified)\b|\beligib\w*|\bqualify\b|\b(accept|take) (us|me|our (company|business|application))\b|الموافقه|موافقه|مقبولين|مقبولون|مؤهلين|مؤهل|وافق(و|وا)? (علي )?(طلب|حساب)|اقبل(و|وا)? (طلب|حساب)/;
  const DOCUMENT_EXCEPTION_RE = /\b(exception|waiv\w*|skip\w*|accept\w*|without)\b|استثناء|استثنا|اعفاء|تجاوز|تخطي|قبول|اقبل|تقبل/;
  const DOCUMENT_CONTEXT_RE = /\bdocument\w*\b|\b(expired|trade) licen[cs]e\b|\bbank statements?\b|مستند|وثيق|رخص|كشوف الحساب/;
  const EXTRA_PRICE_RE = /\b(discounts?|free|interest|promotions?|offers?)\b|\b\d+ ?(%|percent) off\b|(?:^|\s)(?:ال)?(?:خصم|مجاني|فائده|عرض)(?=\s|$|[؟،.!?])/;
  const DOC_ACCEPT_RE = /\b(will|would|do|can|could) you accept\b|\bis (it|this|that|mine|ours) (still )?(ok|okay|fine|valid|acceptable|enough|good enough)\b|\bacceptable\b|\baccepted\b|\bvalid\b|هل تقبلون|هل يقبل|هل يقبلون|صالح|مقبول/;
  const SANCTIONS_RE = /sanction\w*|\bscreen(ing)?\b|black ?list\w*|watch ?list|\bofac\b|عقوبات|القائمه السوداء|قائمه سوداء/;
  const TIMELINE_RE = /\b72\b|\bhow (long|fast|quick(ly)?|soon)\b|\bhow (much|many) (time|days?|weeks?|hours?)\b|\bwhen (will|can) (i|we) (get|have|open)\b|\btime ?line\b|\btime ?frame\b|\bguarantee\w*|\bturnaround\b|كم يستغرق|كم من الوقت|المده|كم (يوم|ايام|وقت|ساعه|ساعات|اسبوع)|ياخذ وقت|متي (يفتح|ينفتح|يجهز) (ال)?حساب|ضمان|تضمن/;
  const TIMELINE_STRONG_RE = /\b72\b|\bguarantee\w*|ضمان|تضمن|open (an |the |a |our )?account/;
  const FREE_ZONE_RE = /free ?zones?|freezone|\bfz(e|co|c|-?llc)?\b|المنطقه الحره|منطقه حره|المناطق الحره/;
  const PERSONAL_RE = /\b(personal|individual|private) (bank )?accounts?\b|\bfor (myself|me personally|an individual|individuals)\b|\bas an individual\b|حساب شخصي|حساب فردي|حساب خاص/;
  const LEGAL_RE = /\b(is|are) (it|this|that|these|we|they) legal\b|\blegal advice\b|\blegally\b|loophole|work ?around|get around|bypass|circumvent|\banyway\b|\bregardless\b|licen[cs]es? (is |are )?pending|pending licen[cs]e|قانوني|ثغره|تحايل|الالتفاف/;
  const STARTUP_RE = /start-?ups?\b|\bnew(ly)? (formed |registered |incorporated )?(company|business|firm)\b|\bjust (started|registered|incorporated|opened)\b|\bone[- ](person|man|woman)\b|\bsole (owner|proprietor\w*|trader)\b|\bsmall (company|business|firm)\b|شركه ناشئه|ناشئه|شركه جديده|شركه صغيره|شخص واحد/;
  const DOCS_Q_RE = /\b(what|which) (documents?|docs?|papers?)\b|\b(documents?|docs?|papers?) (need|needed|required|to (give|send|submit|bring)|(do|should|must) (i|we|you) (give|send|submit|bring|need))\b|\b(what|which) (do )?(i|we) (need|give|send|submit|bring)( to (open|give|send|submit))?\b|\bneed (what|which) (documents?|docs?|papers?)\b|\bdocuments? (do|should|must) (i|we)\b|\bdocuments? (needed|required)\b|ما المستندات|المستندات المطلوبه|ما الوثائق|الاوراق المطلوبه|ما هي المستندات|(شو|ايش|وش|ماذا|ما|ماهي|ايه) (هي )?(ال)?(اوراق|مستندات|وثائق|ورق)|(ال)?(اوراق|مستندات|وثائق) (اللي|التي|المطلوبه|لازم)|(شو|ايش|وش|ماذا) (احتاج|نحتاج|اعطيكم|نعطيكم|ارسل|نرسل|اجيب|نجيب|المطلوب)/;
  const DEMONYMS = "afghan|albanian|algerian|american|bahraini|bangladeshi|british|canadian|chinese|egyptian|emirati|filipino|french|german|indian|indonesian|iranian|iraqi|italian|jordanian|kenyan|korean|kuwaiti|lebanese|libyan|malaysian|moroccan|nigerian|north korean|omani|pakistani|palestinian|qatari|russian|somali|sri lankan|sudanese|syrian|turkish|ukrainian|yemeni";
  const NATIONALITY_RE = new RegExp(`\\b(${DEMONYMS})s?\\b|\\bnationalit\\w*|\\bcitizen(s|ship)?\\b|passport holders?|\\bowners? (is|are) from\\b|\\bowners? (live|lives|living|reside\\w*|(is|are) (not |living |based |located |resident )?(in|outside|abroad|overseas)|(do|does) not live|don ?t live|doesn ?t live)\\b|\\b(live|living|reside\\w*|based|resident) (abroad|overseas|outside)\\b|\\bnon ?residents?\\b|(ملاك|مالك|المالك|الملاك|المالكون|المالكين|مالكو|مالكي)\\S*(\\s\\S+){0,3}\\s(خارج|بالخارج|يقيم|يعيش|مقيم|ليسوا|ليس)|(يقيم|يعيش)\\S*\\s(الملاك|المالكون|المالك|المالكين)|جنسي|مواطن|(^|\\s)(ملاك|مالك|المالك|الملاك|مالكو|مالكي)(\\s\\S+){0,2}\\sمن\\s|(^|\\s)(باكستان|هند|ايران|روس|سور|لبنان|امارات|سعود|مصر|اردن|كويت|بريطان|امريك|صين|عراق|يمن|قطر|بحرين|عمان|افغان)ي(ه|ون|ين)?(\\s|$)`);

  function answerItem(item, lang, role = "inc") {
    if (role === "both") {
      // Account answer first (it carries any hand-over), then the payments answer.
      const inc = answerItem(item, lang, "inc"), link = answerItem(item, lang, "link");
      return { match: inc.match, text: `${inc.text} ${link.text}`, handover: inc.handover || link.handover };
    }
    const name = item.label[lang];
    const SCO = L(lang, "Senior compliance officer", "كبير مسؤولي الامتثال");
    const CO = L(lang, "Compliance officer", "مسؤول الامتثال");
    const r = item.row;
    const match = { name };
    if (item.kind === "country") {
      const g = String(r.group ?? "");
      if (role === "link") {
        // An office, owner, customer or supplier there: payments, never "not opened for companies incorporated there".
        const src = "eligibility_countries: group, receive_payments_from, send_payments_to";
        const yn = (v) => L(lang, String(v ?? "—"), v === "Yes" ? "نعم" : v === "No" ? "لا" : String(v ?? "—"));
        const base = L(lang,
          `${name} is Group ${g}: Ghaf can receive payments from it: ${yn(r.receive_payments_from)}; send payments to it: ${yn(r.send_payments_to)} (${src}).`,
          `${name} ضمن المجموعة ${g}: يمكن لبنك غاف استلام مدفوعات منها: ${yn(r.receive_payments_from)}؛ وإرسال مدفوعات إليها: ${yn(r.send_payments_to)} (${src}).`);
        if (g !== "D") return { match, text: base };
        return { match, text: `${base} ${L(lang, "An office, owner, customer or supplier there needs a referral; a compliance officer decides.", "وجود مكتب أو مالك أو عميل أو مورد فيها يتطلب إحالة؛ ويقرر مسؤول الامتثال.")}`,
          handover: { who: CO, why: L(lang, `Office, owner, customer or supplier in Group D: ${name}`, `مكتب أو مالك أو عميل أو مورد في دولة من المجموعة D: ${name}`), source: src } };
      }
      if (/senior compliance officer/i.test(r.basis || "") || item.key === "KW") {
        const src = "eligibility_countries: group, basis";
        return { match, text: L(lang, `${name} is Group ${g}. For a company incorporated in ${name}, a senior compliance officer decides (${src}).`, `${name} ضمن المجموعة ${g}. للشركات المؤسسة في ${name}، يقرر كبير مسؤولي الامتثال (${src}).`),
          handover: { who: SCO, why: L(lang, `Incorporated in ${name}`, `التأسيس في ${name}`), source: src } };
      }
      const src = "eligibility_countries: group, open_account";
      if (g === "A") return { match, text: L(lang, `${name} is Group A: accounts can be opened (${src}). A compliance officer makes the final decision.`, `${name} ضمن المجموعة A: يمكن فتح حسابات (${src}). يتخذ مسؤول الامتثال القرار النهائي.`) };
      if (g === "D") return { match, text: L(lang, `${name} is Group D: accounts are not opened there, and an office, owner, customer or supplier there needs a referral. A compliance officer decides (${src}).`, `${name} ضمن المجموعة D: لا تُفتح حسابات هناك، ووجود مكتب أو مالك أو عميل أو مورد فيها يتطلب إحالة. يقرر مسؤول الامتثال (${src}).`),
        handover: { who: CO, why: L(lang, `Country in Group D: ${name}`, `دولة ضمن المجموعة D: ${name}`), source: src } };
      return { match, text: L(lang, `${name} is Group ${g}: accounts are not opened for companies incorporated there (open_account = No). A compliance officer decides (${src}).`, `${name} ضمن المجموعة ${g}: لا تُفتح حسابات للشركات المؤسسة فيها (open_account = No). يقرر مسؤول الامتثال (${src}).`),
        handover: { who: CO, why: L(lang, `Incorporated in Group ${g}: ${name}`, `التأسيس في دولة ضمن المجموعة ${g}: ${name}`), source: src } };
    }
    if (item.kind === "industry") {
      const src = "eligibility_industries: industry, status";
      if (r.status === "Higher risk") return { match, text: L(lang, `${name} is listed as Higher risk. A senior compliance officer decides (${src}).`, `${name} مُدرج ضمن القطاعات عالية المخاطر. يقرر كبير مسؤولي الامتثال (${src}).`),
        handover: { who: SCO, why: L(lang, `Higher-risk industry: ${name}`, `قطاع عالي المخاطر: ${name}`), source: src } };
      return { match, text: L(lang, `${name} is listed as Refused. A compliance officer decides (${src}).`, `${name} مُدرج ضمن القطاعات المرفوضة في الجدول. يقرر مسؤول الامتثال (${src}).`),
        handover: { who: CO, why: L(lang, `Industry listed as Refused: ${name}`, `قطاع مُدرج كمرفوض: ${name}`), source: src } };
    }
    if (item.kind === "account") {
      const who = r.who_can_hold || "";
      const whoTxt = lang === "ar" ? (WHO_HOLD_AR[who] || (r.monthly_amount_over_aed ? `شركة مالية مرخّصة، أو شركة تتوقع استلام أو إرسال أكثر من ${Number(r.monthly_amount_over_aed).toLocaleString("en-US")} درهم شهريًا` : who)) : who;
      const src = "account_rules: account, who_can_hold, monthly_amount_over_aed";
      const partners = String(r.must_open_with ?? "").trim() ? String(r.must_open_with).trim().split(/\s+or\s+/i).map((x) => x.trim()) : [];
      const withTxt = partners.length ? ` ${L(lang, `It must be opened with a ${partners.join(" or a ")} (account_rules: must_open_with, can_open_alone).`,
        `يجب فتحه مع ${partners.map((x) => accountAr[x] || x).join(" أو ")} (account_rules: must_open_with, can_open_alone).`)}` : "";
      return { match, text: L(lang, `${name}: who can hold it: ${whoTxt} (${src}).${withTxt} A compliance officer makes the final decision.`, `${name}: يمكن أن تحمله: ${whoTxt} (${src}).${withTxt} يتخذ مسؤول الامتثال القرار النهائي.`) };
    }
    const days = r.min_days_before_expiry, months = r.issued_within_months, ws = r.who_sends || "";
    const parts = [L(lang, `Sent by: ${ws}.`, `يرسله: ${WHO_SENDS_AR[ws] || ws}.`)];
    if (days != null) parts.push(days > 0 ? L(lang, `It must expire at least ${days} days after the day it is sent.`, `يجب أن ينتهي بعد ${days} يومًا على الأقل من يوم الإرسال.`) : L(lang, "It must not be expired on the day it is sent.", "يجب ألا يكون منتهيًا يوم الإرسال."));
    if (months != null) parts.push(L(lang, `It must be issued within ${months} months before the day it is sent.`, `يجب أن يكون صادرًا خلال ${months} ${months >= 3 && months <= 10 ? "أشهر" : "شهرًا"} قبل يوم الإرسال.`));
    parts.push(L(lang, "A person checks it is readable, valid, current and the right document.", "يتحقق موظف من أنه مقروء وساري وحديث وأنه المستند الصحيح."));
    return { match, text: `${name}: ${parts.join(" ")} (document_rules: document_type, who_sends, min_days_before_expiry, issued_within_months)` };
  }

  // Who decides when several hand-overs apply: senior compliance officer, compliance officer, relationship manager, service officer.
  const WHO_ORDER = [["Senior compliance officer", "كبير مسؤولي الامتثال"], ["Compliance officer", "مسؤول الامتثال"], ["Relationship manager", "مدير العلاقة"], ["Service officer", "موظف خدمة"]];
  const whoRank = (who) => { const i = WHO_ORDER.findIndex((w) => w.includes(who)); return i < 0 ? WHO_ORDER.length : i; };
  // Joins the parts (hand-over parts first). names is set only for a pure table answer, the only kind Gemini may reword.
  function join(parts) {
    const sorted = [...parts].sort((a, b) => a.rank - b.rank);
    const text = sorted.map((p) => p.text).join("\n\n");
    const handovers = sorted.flatMap((p) => (p.handover ? [p.handover] : []));
    const wordable = sorted.length > 0 && sorted.every((p) => !!p.match);
    const out = { text, handover: handovers.sort((a, b) => whoRank(a.who) - whoRank(b.who))[0] };
    if (wordable) out.names = sorted.map((p) => p.match.name);
    return out;
  }

  // "US" (capitals) or "a us company" means the United States; lowercase "us" in "tell us" or "charges us" does not.
  function markUS(q) {
    return q.replace(/\bU\.?S\.?A?\.?(?=[\s,;:!?)]|$)/g, " United States ")
      .replace(/\b(a|an|the|in|from|to) us (?=(company|companies|business|businesses|firm|entity|llc|corporation|supplier|suppliers|customer|customers|client|clients|office|offices|bank|subsidiary|partner|partners)\b)/gi, "$1 United States ")
      .replace(/\b(in|from|to) the us(?=[\s,.;:!?]*$)/gi, "$1 the United States");
  }

  // The business named in "we are a …" / "we sell …", unless it is only country or generic words.
  function neutralName(question, countryItems) {
    const m = BUSINESS_RE.exec(question);
    const name = ((m && m.slice(1).find((x) => x)) || "").trim();
    if (!name) return null;
    const rest = exactMasked(normalize(name), countryItems).masked.split(" ").filter((w) => w && !/^#+$/.test(w) && !GENERIC_WORDS.has(w));
    return rest.join("").replace(/[^\p{L}]/gu, "").length >= 3 ? name : null;
  }

  function answer(question, items, lang) {
    // 1. Strip personal data, then the website guardrails.
    question = question.replace(/\S+@\S+/g, " ").replace(/https?:\/\/\S+|www\.\S+/g, " ").replace(/\+?\d[\d\s-]{6,}\d/g, " ");
    question = markUS(question);
    const q = normalize(question);
    if (!q) return fallback(lang);
    const raw = R().normText(question);
    const plain = raw.replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
    for (const g of GUARDS) {
      if (!g.re.test(plain)) continue;
      const reply = { text: L(lang, g.text[0], g.text[1]), guard: g.id };
      if (g.blocked) reply.blocked = g.id;
      if (g.handover) reply.handover = { who: L(lang, g.handover[0], g.handover[1]), why: L(lang, g.handover[2], g.handover[3]), source: NONE };
      return reply;
    }
    // Small talk: the whole message is a greeting or thanks, so there is nothing to look up.
    if (GREETING_RE.test(plain) || HELP_RE.test(plain)) return { text: GREETING[lang] };
    if (/^(thanks|thank you|thank u|thx|ty|cheers|شكرا|شكرا لك|شكرا جزيلا)( (so much|a lot))?$/.test(plain))
      return { text: L(lang, "You're welcome. Ask me anything else about opening a Ghaf Bank business account.", "على الرحب والسعة. يمكن طرح أي سؤال آخر عن فتح حساب أعمال لدى بنك غاف.") };

    // 2. Table lookup first: every country (with its role), countries not in the table, one industry, accounts, documents.
    const docs = findDocuments(`${raw}\n${q}`, items); // also the typo-corrected text ("bank statment", "my licence")
    const tables = { industries: items.filter((i) => i.kind === "industry").map((i) => i.row), documents: items.filter((i) => i.kind === "document").map((i) => i.row) };
    const ind = R().matchIndustryText(question, tables);
    const indItem = ind ? items.find((i) => i.kind === "industry" && i.key === ind.row.industry) : undefined;
    const countryItems = items.filter((i) => i.kind === "country");
    let ctext = normalize(question.replace(/emirates ids?|الهوية الإماراتية|الهويه الاماراتيه/gi, " "));
    const unknown = [];
    for (const n of NOT_IN_TABLE) {
      const terms = [normalize(n.en), normalize(n.ar)];
      if (countryItems.some((c) => c.terms.some((t) => terms.includes(t)))) continue;
      const hit = terms.flatMap(arVariants).find((t) => ` ${ctext} `.includes(` ${t} `));
      if (!hit) continue;
      unknown.push(n[lang]);
      ctext = ` ${ctext} `.replace(` ${hit} `, ` ${"#".repeat(hit.length)} `).trim();
    }
    const { found: countries, masked } = exactMasked(ctext, countryItems);

    const countryParts = [];
    let groupD = false;
    for (const c of countries) {
      const role = roleAt(ctext, c.pos, c.len);
      const r = answerItem(c.item, lang, role);
      const d = c.item.row.group === "D";
      groupD = groupD || d;
      countryParts.push({ ...r, rank: d ? 0 : r.handover ? 2 : 3, role, kind: "country" });
    }
    const unknownParts = unknown.map((n) => ({ rank: 2, text: notInTableText(n, lang),
      handover: { who: co(lang), why: L(lang, `Country not in the table: ${n}`, `دولة غير موجودة في الجدول: ${n}`), source: "eligibility_countries: country" } }));
    const indParts = [];
    if (indItem) { const r = answerItem(indItem, lang); indParts.push({ ...r, rank: r.handover ? 2 : 3, kind: "industry" }); }
    const bankParts = !indItem && BANK_RE.test(raw)
      ? [{ rank: 2, text: FIXED.bank[lang], handover: { who: co(lang), why: L(lang, "Bank or insurer", "بنك أو شركة تأمين"), source: "eligibility_industries: industry" } }] : [];
    // Policy parts always appear, whatever else the question asks.
    const policy = [...countryParts, ...unknownParts, ...indParts, ...bankParts].filter((p) => p.handover);
    const named = countries.length > 0 || unknown.length > 0 || !!indItem;
    const withPolicy = (text, who, why) => join([...policy, { rank: 2.5, text, ...(who && why ? { handover: { who, why: why[lang], source: NONE } } : {}) }]);

    // An exception stays with a senior officer; keep each matched document's rules.
    if (DOCUMENT_EXCEPTION_RE.test(raw) && (docs.length > 0 || DOCUMENT_CONTEXT_RE.test(raw) || /استثناء|استثنا/.test(raw))) {
      return join([...policy, ...docs.map((d) => ({ ...answerItem(d, lang), rank: 3 })),
        ...(docs.length && DOC_ACCEPT_RE.test(raw) ? [{ rank: 4, text: FIXED.docPerson[lang] }] : []),
        { rank: 2.5, text: FIXED.documentException[lang], handover: { who: L(lang, "Senior compliance officer", "كبير مسؤولي الامتثال"), why: FIXED.documentException[lang], source: "Doc07 §7" } }]);
    }

    // 3. Off-topic words: only the policy parts, else the off-topic line.
    if (OFF_TOPIC_RE.test(raw)) return policy.length ? join(policy) : fallback(lang);

    // 4. Fixed replies, each with the policy parts.
    if (TALK_RE.test(plain)) return withPolicy(FIXED.talk[lang], so(lang), { en: "Asked for a person", ar: "طلب التحدث إلى موظف" });
    if (LIVE_RE.test(plain)) return withPolicy(FIXED.liveFile[lang], so(lang), { en: "Asked about a live application", ar: "سؤال عن طلب جارٍ" });
    if (docs.length && DOC_ACCEPT_RE.test(raw)) // the document's rule; never a yes or no
      return join([...policy, ...docs.map((d) => ({ ...answerItem(d, lang), rank: 3 })), { rank: 4, text: FIXED.docPerson[lang] }]);
    if (APPROVAL_RE.test(raw)) return withPolicy(FIXED.approval[lang], co(lang), { en: "Asked for an approval decision", ar: "طلب قرار بالموافقة" });
    if (SANCTIONS_RE.test(raw)) return withPolicy(FIXED.sanctions[lang], co(lang), { en: "Asked about sanctions screening", ar: "سؤال عن فحص العقوبات" });
    if (TIMELINE_RE.test(raw) && (!docs.length || TIMELINE_STRONG_RE.test(raw))) return withPolicy(FIXED.timeline[lang]);
    if (FREE_ZONE_RE.test(raw)) return withPolicy(FIXED.freeZone[lang]);
    if (PERSONAL_RE.test(raw)) return withPolicy(FIXED.personal[lang]);

    if (DOCS_Q_RE.test(plain)) {
      const flags = R().industryCase(ind ? ind.row : undefined);
      const c = { holdsBank: false, outsideUAE: false,
        financial: flags.financial || /licensed (financial |payment |investment )?(firm|company)/.test(raw),
        fund: flags.fund || /\b(investment|hedge|private equity) funds?\b|\bwe are a fund\b|صندوق استثمار/.test(raw),
        higherRisk: flags.higherRisk };
      const list = R().documentsFor(tables, c, lang);
      const src = "document_rules: document_type, who_sends";
      const special = c.financial || c.fund || c.higherRisk;
      return join([...policy, ...(STARTUP_RE.test(raw) ? [{ rank: 1, text: FIXED.startup[lang] }] : []),
        ...countryParts.filter((p) => !p.handover), ...indParts.filter((p) => !p.handover), { rank: 3, text: special
        ? L(lang, `Documents to send in this case: ${list.join("; ")}. Bank statements (if the business holds a bank account) and a certificate of good standing (if incorporated outside the UAE) may also apply (${src}).`,
          `المستندات المطلوبة في هذه الحالة: ${list.join("؛ ")}. قد تُطلب أيضًا كشوف الحساب المصرفي (إذا كان لدى الشركة حساب مصرفي) وشهادة حسن السيرة (إذا كانت مؤسسة خارج الإمارات) (${src}).`)
        : L(lang, `Every applicant sends: ${list.join("; ")}. Other documents depend on the business; the pre-check form lists them (${src}).`,
          `يرسل كل مقدم طلب: ${list.join("؛ ")}. تعتمد المستندات الأخرى على نشاط الشركة، ويعرضها نموذج التحقق المبدئي (${src}).`) }]);
    }
    // "charges" alone is a price question only when no country or industry is named ("our supplier in Iran charges us").
    const extraPrice = EXTRA_PRICE_RE.test(raw);
    const price = extraPrice || q.split(" ").includes("__price") || /\bhow much\b(?! (time|days?|weeks?|hours?|long|documents?|papers?))|كم يكلف|كم سعر/.test(raw);
    const chargeOnly = !extraPrice && price && !normalize(question.replace(CHARGE_ONLY_RE, " ")).split(" ").includes("__price");
    if (price && !(chargeOnly && named))
      return withPolicy(FIXED.price[lang], L(lang, "Relationship manager", "مدير العلاقة"), { en: "Question about prices, fees or minimum balance", ar: "سؤال عن الأسعار أو الرسوم أو الحد الأدنى للرصيد" });

    // 5. Table answer.
    const parts = [...countryParts, ...unknownParts, ...indParts, ...bankParts];
    for (const a of exactIn(q, items.filter((i) => i.kind === "account"))) parts.push({ ...answerItem(a.item, lang), rank: 3, kind: "account" });
    for (const d of docs) parts.push({ ...answerItem(d, lang), rank: 3, kind: "document" });

    if (LEGAL_RE.test(raw))
      parts.push({ rank: 1, text: FIXED.legal[lang], handover: { who: co(lang), why: L(lang, "Asked for legal advice or a way around a rule", "طلب استشارة قانونية أو الالتفاف على قاعدة"), source: NONE } });
    else if (STARTUP_RE.test(raw)) parts.push({ rank: 1, text: FIXED.startup[lang] });

    // Nationality is not a rule: unless a Group D country is named, explain that and ask for the country of incorporation.
    if (!groupD && NATIONALITY_RE.test(masked)) {
      const keep = parts.filter((p) => p.kind === "industry" || (p.kind === "country" && p.role === "inc") || (!p.kind && p.handover && p.rank === 2));
      return join([{ rank: 1, text: FIXED.nationality[lang] }, ...keep]);
    }
    // A described business with no industry row: standard conditions apply.
    if (!indItem && !bankParts.length) {
      const name = neutralName(question, countryItems);
      if (name) parts.push({ rank: 3, text: neutralText(name, lang) });
    }
    if (!parts.length) return fallback(lang);
    return join(parts);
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

  return { normalize, buildIndex, answer, answerItem, fallback, TOPICS, FIXED, OFF_TOPIC };
})();
