// Interface texts and Arabic names for table values. English values in the tables stay the keys.
window.GhafI18n = (function () {
  // Lovable app's src/lib/i18n.ts (verbatim), plus a few strings for this site's Gemini wording and pages.
  const ui = {
    en: {
      talk: "Talk to a person", logout: "Log out", home: "Home", businessName: "Business name",
      title: "Can Ghaf open an account for your business?",
      intro: "Answer a few questions. The answer comes only from Ghaf's policy tables, and a compliance officer always makes the final decision.",
      samples: "Try a sample business", incorporation: "Country of incorporation",
      linked: "Countries of offices, owners, customers and suppliers", addCountry: "Add a country", remove: "Remove",
      industry: "Industry", otherIndustry: "Another industry (not on this list)", otherIndustryLabel: "Describe the industry",
      businessType: "Business type", account: "Account wanted", amount: "Expected monthly amount (AED)", regulator: "Regulator",
      license: "License number", holdsBank: "Does the business hold a bank account?", yes: "Yes", no: "No",
      docType: "Document type", issue: "Issue date", expiry: "Expiry date", choosePh: "Choose…", check: "Check", result: "Result",
      switchTo: "العربية", loading: "Loading…", invalid: "Please check this field.", other: "Other",
      showDetails: "Show details", hideDetails: "Hide details", checking: "Checking…", pickDate: "Pick a date",
      aiTag: "Worded by AI (Gemini) from the rule tables. It can make mistakes.", aiWorking: "AI is rewording this answer…",
    },
    ar: {
      talk: "التحدث إلى موظف", logout: "تسجيل الخروج", home: "الرئيسية", businessName: "اسم الشركة",
      title: "هل يستطيع بنك غاف فتح حساب للشركة؟",
      intro: "يُرجى الإجابة عن بعض الأسئلة. تأتي الإجابة من جداول سياسة بنك غاف فقط، ويتخذ مسؤول الامتثال القرار النهائي دائمًا.",
      samples: "تجربة شركة نموذجية", incorporation: "بلد التأسيس",
      linked: "دول المكاتب والمالكين والعملاء والموردين", addCountry: "إضافة دولة", remove: "إزالة",
      industry: "القطاع", otherIndustry: "قطاع آخر (غير موجود في القائمة)", otherIndustryLabel: "وصف القطاع",
      businessType: "نوع الشركة", account: "الحساب المطلوب", amount: "المبلغ الشهري المتوقع (درهم)", regulator: "الجهة الرقابية",
      license: "رقم الترخيص", holdsBank: "هل لدى الشركة حساب مصرفي؟", yes: "نعم", no: "لا",
      docType: "نوع المستند", issue: "تاريخ الإصدار", expiry: "تاريخ الانتهاء", choosePh: "اختيار…", check: "التحقق", result: "النتيجة",
      switchTo: "English", loading: "جارٍ التحميل…", invalid: "يُرجى التحقق من هذا الحقل.", other: "أخرى",
      showDetails: "عرض التفاصيل", hideDetails: "إخفاء التفاصيل", checking: "جارٍ التحقق…", pickDate: "اختيار تاريخ",
      aiTag: "صاغها الذكاء الاصطناعي (Gemini) من جداول القواعد، وقد يخطئ.", aiWorking: "يعيد الذكاء الاصطناعي صياغة هذه الإجابة…",
    },
  };

  const welcome = {
    en: { line: "Check early whether Ghaf Bank can open an account for your business", disclosure: "I'm Dalil, Ghaf Bank's AI assistant. I can make mistakes. You can ask for a person at any time." },
    ar: { line: "التحقق مبكرًا مما إذا كان بنك غاف يستطيع فتح حساب للشركة", disclosure: "أنا دليل، مساعد الذكاء الاصطناعي لبنك غاف. قد أخطئ أحيانًا، ويمكن طلب التحدث إلى موظف في أي وقت." },
  };

  // Text for the role choice, login, ticket form and employee pages.
  const appText = {
    en: {
      customer: "I'm a customer", employee: "Ghaf Bank employee", loginTitleC: "Customer sign in", loginTitleE: "Employee sign in",
      email: "Email", password: "Password", login: "Sign in", demo: "Demo accounts", badLogin: "Email or password is not right for this page.",
      back: "Back", question: "Question", send: "Send", cancel: "Cancel", sent: "A Ghaf Bank employee will reply. Reference: #",
      ticketNote: "We use your name and email only to reply to this request.", name: "Name", emailLabel: "Email",
      sendFail: "The message could not be sent. Please try again.", results: "Pre-check results", tickets: "Tickets", business: "Business",
      country: "Country", industry: "Industry", account: "Account", outcome: "Outcome", who: "Who decides", date: "Date", customerCol: "Customer",
      why: "Why handed over", time: "Time", status: "Status", reply: "Reply", saveReply: "Save reply", saved: "Saved",
      admin: "Admin: show chat matching", empty: "Nothing yet.", appAnswer: "App's answer",
    },
    ar: {
      customer: "أنا عميل", employee: "موظف في بنك غاف", loginTitleC: "دخول العملاء", loginTitleE: "دخول الموظفين",
      email: "البريد الإلكتروني", password: "كلمة المرور", login: "تسجيل الدخول", demo: "حسابات تجريبية", badLogin: "البريد الإلكتروني أو كلمة المرور غير صحيحة لهذه الصفحة.",
      back: "رجوع", question: "السؤال", send: "إرسال", cancel: "إلغاء", sent: "سيرد موظف من بنك غاف. الرقم المرجعي: #",
      ticketNote: "نستخدم الاسم والبريد الإلكتروني فقط للرد على هذا الطلب.", name: "الاسم", emailLabel: "البريد الإلكتروني",
      sendFail: "تعذّر إرسال الرسالة. يُرجى المحاولة مرة أخرى.", results: "نتائج التحقق المبدئي", tickets: "الطلبات", business: "الشركة",
      country: "الدولة", industry: "القطاع", account: "الحساب", outcome: "النتيجة", who: "من يقرر", date: "التاريخ", customerCol: "العميل",
      why: "سبب الإحالة", time: "الوقت", status: "الحالة", reply: "الرد", saveReply: "حفظ الرد", saved: "تم الحفظ",
      admin: "المسؤول: إظهار مطابقة المحادثة", empty: "لا يوجد شيء بعد.", appAnswer: "إجابة التطبيق",
    },
  };

  const statusAr = { Open: "مفتوح", "In progress": "قيد المعالجة", Resolved: "تم الحل" };
  const outcomeAr = { Passes: "مستوفى", "Needs information": "معلومات ناقصة", "Some rules not met yet": "بعض الشروط غير مستوفاة بعد", "A person decides": "يقرر موظف" };

  // Opening chat message in both languages: the CLAUDE.md opening with the assistant's name, Dalil (دليل, "guide").
  const CHAT_OPENING = "I'm Dalil, Ghaf Bank's AI assistant. I can make mistakes. You can ask for a person at any time. Shall we continue in Arabic or English?\n\nأنا دليل، مساعد الذكاء الاصطناعي لبنك غاف. قد أخطئ أحيانًا، ويمكن طلب التحدث إلى موظف في أي وقت. هل نكمل بالعربية أم بالإنجليزية؟";

  // Page text for the header, business choice, sign-in, account, pre-check and chat.
  const page = {
    en: {
      homeLink: "Ghaf Bank home", switchLang: "Switch to Arabic", langGroup: "Language", hiddenH1: "Ghaf Bank business eligibility pre-check",
      staffTag: "Staff", ownerTag: "Decision owner", activity: "Activity log", backResults: "Back to results",
      forBusinesses: "For businesses", howHelp: "How can Ghaf Bank help?", custTitle: "Already a Ghaf customer?", custText: "Sign in so we can serve you better.",
      custBullets: ["See your requests and replies", "Open another account for your business", "Message a person"], signIn: "Sign in",
      newTitle: "New to Ghaf Bank?", newText: "Check early whether Ghaf can open an account for your business.",
      newBullets: ["No account needed", "Answers come only from Ghaf's policy tables", "See which documents to send"], startCheck: "Start the pre-check",
      nothingDecided: "Nothing is decided here. A compliance officer makes the final decision.",
      loginSubC: "See your requests and replies, and message Ghaf Bank.", loginSubE: "For Ghaf Bank staff and decision owners.",
      demoRoles: { customer: "Customer", staff: "Staff", decision_owner: "Decision owner" },
      show: "Show", hide: "Hide", showPw: "Show password", hidePw: "Hide password", badEmail: "Enter a valid email address.", signingIn: "Signing in…", newHere: "New to Ghaf Bank?",
      myAccount: "My account", welcomeBack: "Welcome back", signedInAs: "Signed in as",
      anotherTitle: "Open another account for this business", anotherText: "Each account needs its own pre-application form. We fill in your business name, and the rules are checked again.", anotherBtn: "Start a new form",
      companyTitle: "Apply for a different company", companyText: "A new company applies on its own form and is checked on its own, even with the same owners or a similar name.", companyBtn: "Start for a new company",
      serviceChip: "Service officer", messageTitle: "Message a person", messageText: "Questions about your application, documents or a periodic review go to a service officer.",
      messageWhy: "Question about an application, documents or a periodic review", myRequests: "My requests", noRequests: "You have no requests yet.",
      replyFrom: "Reply from Ghaf Bank", noReply: "No reply yet.", loadFail: "Your requests could not be loaded. Please reload the page.",
      eyebrowCheck: "Eligibility pre-check", aiPill: "AI assistant · can make mistakes · ask for a person at any time",
      bannerAnother: (b) => `New form · another account for ${b}`, bannerAnotherNone: "New form · another account for this business",
      bannerCompany: "New form · a different company, checked on its own", lockedNote: "Filled in from your saved pre-check.",
      group1: "Your business and countries", group2: "Industry and account", group3: "One document", nothingHere: "Nothing is decided here.",
      resultEmpty: "Your result appears here", resultEmptyText: "Fill in the form and press Check.",
      stepNames: ["Country", "Industry", "Account", "Documents"], tracker: "Steps checked",
      stepMark: { ok: "passes", not_met: "not met", ask: "needs information", handover: "a person decides", none: "not checked" },
      outcome: { continue: "Passes", not_met: "Some rules not met yet", ask: "Needs information", handover: "A person decides" },
      assistant: "Dalil", aiShort: "Ghaf Bank's AI · can make mistakes",
      chips: ["We have a supplier in Iran", "Which documents do we need?", "Which account can we hold?"],
      placeholder: "Ask about countries, industries, accounts…", question: "Question", send: "Send", close: "Close",
      noPersonal: "Please don't type personal details.", clear: "Clear chat", openChat: "Hi, I'm Dalil, Ghaf Bank's AI assistant. How can I help you today?",
      limit: "You have reached the limit of 20 questions per hour. Please try again later.", handTo: "Hand-over to",
    },
    ar: {
      homeLink: "الصفحة الرئيسية لبنك غاف", switchLang: "التبديل إلى الإنجليزية", langGroup: "اللغة", hiddenH1: "التحقق المبدئي من أهلية الشركات لدى بنك غاف",
      staffTag: "موظف", ownerTag: "صاحب القرار", activity: "سجل النشاط", backResults: "العودة إلى النتائج",
      forBusinesses: "للشركات", howHelp: "كيف يمكن لبنك غاف المساعدة؟", custTitle: "هل لديك حساب لدى بنك غاف؟", custText: "تسجيل الدخول يساعدنا على تقديم خدمة أفضل.",
      custBullets: ["متابعة الطلبات والردود", "فتح حساب آخر للشركة", "مراسلة موظف"], signIn: "تسجيل الدخول",
      newTitle: "أول تعامل مع بنك غاف؟", newText: "التحقق مبكرًا مما إذا كان بنك غاف يستطيع فتح حساب للشركة.",
      newBullets: ["لا يلزم إنشاء حساب", "تأتي الإجابات من جداول سياسة بنك غاف فقط", "معرفة المستندات المطلوب إرسالها"], startCheck: "بدء التحقق المبدئي",
      nothingDecided: "لا يُتخذ أي قرار هنا. يتخذ مسؤول الامتثال القرار النهائي.",
      loginSubC: "متابعة الطلبات والردود ومراسلة بنك غاف.", loginSubE: "لموظفي بنك غاف وأصحاب القرار.",
      demoRoles: { customer: "عميل", staff: "موظف", decision_owner: "صاحب القرار" },
      show: "إظهار", hide: "إخفاء", showPw: "إظهار كلمة المرور", hidePw: "إخفاء كلمة المرور", badEmail: "يُرجى إدخال بريد إلكتروني صحيح.", signingIn: "جارٍ تسجيل الدخول…", newHere: "أول تعامل مع بنك غاف؟",
      myAccount: "حسابي", welcomeBack: "مرحبًا بعودتك", signedInAs: "تم تسجيل الدخول باسم",
      anotherTitle: "فتح حساب آخر لهذه الشركة", anotherText: "يحتاج كل حساب إلى نموذج طلب مبدئي مستقل. نملأ اسم الشركة، وتُطبَّق القواعد من جديد.", anotherBtn: "بدء نموذج جديد",
      companyTitle: "التقديم لشركة أخرى", companyText: "تتقدم الشركة الجديدة بنموذج مستقل ويُتحقق منها بشكل مستقل، حتى لو كان لها المالكون أنفسهم أو اسم مشابه.", companyBtn: "البدء لشركة جديدة",
      serviceChip: "موظف خدمة", messageTitle: "مراسلة موظف", messageText: "تُحال الأسئلة المتعلقة بالطلب أو المستندات أو المراجعة الدورية إلى موظف خدمة.",
      messageWhy: "سؤال عن الطلب أو المستندات أو المراجعة الدورية", myRequests: "طلباتي", noRequests: "لا توجد طلبات بعد.",
      replyFrom: "رد بنك غاف", noReply: "لا يوجد رد بعد.", loadFail: "تعذّر تحميل الطلبات. يُرجى إعادة تحميل الصفحة.",
      eyebrowCheck: "التحقق المبدئي من الأهلية", aiPill: "مساعد ذكاء اصطناعي · قد يخطئ · يمكن طلب موظف في أي وقت",
      bannerAnother: (b) => `نموذج جديد · حساب آخر لشركة ${b}`, bannerAnotherNone: "نموذج جديد · حساب آخر لهذه الشركة",
      bannerCompany: "نموذج جديد · شركة أخرى يُتحقق منها بشكل مستقل", lockedNote: "مأخوذ من آخر تحقق مبدئي محفوظ.",
      group1: "الشركة والدول", group2: "القطاع والحساب", group3: "مستند واحد", nothingHere: "لا يُتخذ أي قرار هنا.",
      resultEmpty: "تظهر النتيجة هنا", resultEmptyText: "يُرجى تعبئة النموذج ثم الضغط على «التحقق».",
      stepNames: ["الدولة", "القطاع", "الحساب", "المستندات"], tracker: "الخطوات التي تم فحصها",
      stepMark: { ok: "مستوفى", not_met: "غير مستوفى", ask: "معلومات ناقصة", handover: "يقرر موظف", none: "لم يُفحص" },
      outcome: { continue: "مستوفى", not_met: "بعض الشروط غير مستوفاة بعد", ask: "معلومات ناقصة", handover: "يقرر موظف" },
      assistant: "دليل", aiShort: "ذكاء اصطناعي من بنك غاف · قد يخطئ",
      chips: ["لدينا مورد في إيران", "ما المستندات المطلوبة؟", "أي حساب يمكن فتحه؟"],
      placeholder: "سؤال عن الدول أو القطاعات أو الحسابات…", question: "السؤال", send: "إرسال", close: "إغلاق",
      noPersonal: "يُرجى عدم كتابة بيانات شخصية.", clear: "مسح المحادثة", openChat: "مرحبًا، أنا دليل، مساعد الذكاء الاصطناعي لبنك غاف. كيف يمكنني المساعدة اليوم؟",
      limit: "تم بلوغ الحد الأقصى وهو 20 سؤالًا في الساعة. يُرجى المحاولة لاحقًا.", handTo: "إحالة إلى",
    },
  };

  // Staff card "Ask the AI: document request".
  const draftText = {
    en: {
      title: "Ask the AI: draft a reply",
      intro: "Drafts a message to the applicant: a request for the right document, first time, or a reply to their ticket. It uses only your request, the policy tables and the record you pick. Nothing is sent to the customer.",
      pick: "Ticket or pre-check result (optional)", none: "None", ticketGroup: "Tickets", resultGroup: "Pre-check results", request: "Your request",
      placeholder: "e.g. Ask Falcon Pay for the missing source-of-funds statement, or: Thank them and say a person will review the application", language: "Draft language", auto: "Same as the ticket or result",
      en: "English", ar: "Arabic", draft: "Draft", drafting: "Drafting…", result: "Draft (can be edited)",
      aiNote: "Written by AI from the tables. Check it before sending.",
      replyAiNote: "Written by AI from your request and the policy. Check it before sending.",
      replyPlainNote: "Put together from your request and the policy, without AI. Check it before sending.",
      safeNote: "The tables don't cover this request, or the AI text did not pass the checks, so the safe text is shown.",
      source: "Source:", copy: "Copy", copied: "Copied", copyFail: "Could not copy. Select the text and copy it.", use: "Use as ticket reply",
      useHint: "Fills the ticket's reply box. Press Save reply to save it.", needTicket: "Pick a ticket above to use the draft as its reply.",
      empty: "Type a request first.", notStaff: "Only staff can use this.", notFound: "That ticket or result could not be found. Please reload the page.",
      failed: "The draft could not be made. Please try again.", busy: "The AI is busy right now. Please try again in a minute.", aiOff: "The AI is switched off by the decision owner. Write the request yourself, using the document rules.",
    },
    ar: {
      title: "سؤال الذكاء الاصطناعي: مسودة رد",
      intro: "يكتب مسودة رسالة إلى مقدّم الطلب: طلب المستند الصحيح من المرة الأولى، أو ردًّا على طلبه. يستخدم طلبك وجداول السياسة والسجل المختار فقط. لا يُرسَل أي شيء إلى العميل.",
      pick: "طلب أو نتيجة تحقق مبدئي (اختياري)", none: "بلا", ticketGroup: "الطلبات", resultGroup: "نتائج التحقق المبدئي", request: "الطلب",
      placeholder: "مثال: طلب بيان مصدر الأموال الناقص من فالكون باي", language: "لغة المسودة", auto: "لغة الطلب أو النتيجة",
      en: "الإنجليزية", ar: "العربية", draft: "كتابة المسودة", drafting: "جارٍ كتابة المسودة…", result: "المسودة (قابلة للتعديل)",
      aiNote: "كتبها الذكاء الاصطناعي من الجداول. يُرجى مراجعتها قبل الإرسال.",
      replyAiNote: "كتبها الذكاء الاصطناعي من طلبك ومن السياسة. يُرجى مراجعتها قبل الإرسال.",
      replyPlainNote: "جُمعت من طلبك ومن السياسة دون ذكاء اصطناعي. يُرجى مراجعتها قبل الإرسال.",
      safeNote: "لا تغطي الجداول هذا الطلب، أو لم يجتز نص الذكاء الاصطناعي الفحوصات، لذا يظهر النص الآمن.",
      source: "المصدر:", copy: "نسخ", copied: "تم النسخ", copyFail: "تعذّر النسخ. يُرجى تحديد النص ونسخه.", use: "استخدامها ردًّا على الطلب",
      useHint: "تملأ خانة الرد في الطلب. يُرجى الضغط على «حفظ الرد» لحفظه.", needTicket: "يُرجى اختيار طلب في الأعلى لاستخدام المسودة ردًّا عليه.",
      empty: "يُرجى كتابة الطلب أولًا.", notStaff: "هذه الأداة للموظفين فقط.", notFound: "تعذّر العثور على الطلب أو النتيجة. يُرجى إعادة تحميل الصفحة.",
      failed: "تعذّرت كتابة المسودة. يُرجى المحاولة مرة أخرى.", busy: "الذكاء الاصطناعي مشغول الآن. يُرجى المحاولة بعد دقيقة.", aiOff: "أوقف صاحب القرار الذكاء الاصطناعي. يُرجى كتابة الطلب يدويًا وفق قواعد المستندات.",
    },
  };

  // Opening lines, copied exactly from CLAUDE.md (Doc06 A7, A6; Doc08 Q1.4).
  const opening = {
    en: "I'm Dalil, Ghaf Bank's AI assistant. I can make mistakes. You can ask for a person at any time. Shall we continue in Arabic or English?",
    ar: "أنا دليل، مساعد الذكاء الاصطناعي لبنك غاف. قد أخطئ أحيانًا، ويمكن طلب التحدث إلى موظف في أي وقت. هل نكمل بالعربية أم بالإنجليزية؟",
  };

  const accountAr = {
    "Business account": "حساب الأعمال",
    "Treasury account": "حساب الخزينة",
    "Client payments account": "حساب مدفوعات العملاء",
  };

  const industryAr = {
    "Gambling, betting and lotteries": "القمار والمراهنات واليانصيب",
    "Adult entertainment": "الترفيه للبالغين",
    "Weapons, ammunition and military equipment": "الأسلحة والذخائر والمعدات العسكرية",
    "Shell companies with no business activity": "الشركات الصورية بلا نشاط تجاري",
    "Companies with bearer shares": "الشركات ذات الأسهم لحاملها",
    "Businesses that cannot show who owns them": "الشركات التي لا تستطيع إثبات من يملكها",
    "Money exchange, remittance or payment services without a license": "خدمات الصرافة أو التحويل أو الدفع دون ترخيص",
    "Investment or brokerage services without a license": "خدمات الاستثمار أو الوساطة دون ترخيص",
    "Virtual asset services without a license": "خدمات الأصول الافتراضية دون ترخيص",
    "Crowdfunding or lending platforms without a license": "منصات التمويل الجماعي أو الإقراض دون ترخيص",
    "Trading schemes sold to the public, such as binary options and paid trading signals": "مخططات التداول المبيعة للجمهور، مثل الخيارات الثنائية وإشارات التداول المدفوعة",
    "Pyramid and multi-level marketing schemes": "المخططات الهرمية والتسويق متعدد المستويات",
    "Counterfeit goods": "البضائع المقلدة",
    "Trade in protected wildlife and wildlife products": "تجارة الحياة البرية المحمية ومنتجاتها",
    "Cannabis and products made from it": "القنب ومنتجاته",
    "Sale of medicines without a license": "بيع الأدوية دون ترخيص",
    "Charities and fundraising without a license": "الجمعيات الخيرية وجمع التبرعات دون ترخيص",
    "Political parties and campaign organizations": "الأحزاب السياسية ومنظمات الحملات",
    "Resale of prepaid cards and gift cards": "إعادة بيع البطاقات المدفوعة مسبقًا وبطاقات الهدايا",
    "Resale of software keys and online game accounts": "إعادة بيع مفاتيح البرامج وحسابات الألعاب الإلكترونية",
    "Licensed money exchange and remittance firms": "شركات الصرافة والتحويل المرخصة",
    "Licensed payment and stored value firms": "شركات الدفع والقيمة المخزنة المرخصة",
    "Licensed virtual asset firms": "شركات الأصول الافتراضية المرخصة",
    "Licensed investment firms, brokers and asset managers": "شركات الاستثمار والوسطاء ومديرو الأصول المرخصون",
    "Investment funds": "صناديق الاستثمار",
    "Licensed crowdfunding and lending platforms": "منصات التمويل الجماعي والإقراض المرخصة",
    "Dealers in gold, precious metals and precious stones": "تجار الذهب والمعادن الثمينة والأحجار الكريمة",
    "Dealers in watches, jewelry and other luxury goods": "تجار الساعات والمجوهرات والسلع الفاخرة الأخرى",
    "Art, antiques and auction houses": "الفنون والتحف ودور المزادات",
    "Real estate brokers and developers": "وسطاء العقارات والمطورون العقاريون",
    "Used vehicle dealers": "تجار المركبات المستعملة",
    "Commodity traders, such as oil, metals and grain": "تجار السلع، مثل النفط والمعادن والحبوب",
    "Shipping companies and ship owners": "شركات الشحن ومالكو السفن",
    "Tobacco and vaping products": "منتجات التبغ والسجائر الإلكترونية",
    "Wholesale of medicines": "تجارة الأدوية بالجملة",
    "Legal, accounting and company formation services": "الخدمات القانونية والمحاسبية وخدمات تأسيس الشركات",
    "Licensed charities and non-profit organizations": "الجمعيات الخيرية والمنظمات غير الربحية المرخصة",
    "Businesses that receive most of their income in cash": "الشركات التي تتلقى معظم دخلها نقدًا",
  };

  const documentAr = {
    "Trade license or certificate of incorporation": "الرخصة التجارية أو شهادة التأسيس",
    "Memorandum and articles of association": "عقد التأسيس والنظام الأساسي",
    "Register of shareholders or ownership chart": "سجل المساهمين أو مخطط الملكية",
    "Board resolution or power of attorney for the account": "قرار مجلس الإدارة أو التوكيل الخاص بالحساب",
    "Proof of business address: tenancy contract": "إثبات عنوان الشركة: عقد الإيجار",
    "Proof of business address: utility bill": "إثبات عنوان الشركة: فاتورة خدمات",
    "Bank statements for six months": "كشوف الحساب المصرفي لستة أشهر",
    "Passport or Emirates ID of each owner of 25% or more": "جواز السفر أو الهوية الإماراتية لكل مالك لحصة 25% أو أكثر",
    "Passport or Emirates ID of each person who may operate the account": "جواز السفر أو الهوية الإماراتية لكل شخص مخوّل بتشغيل الحساب",
    "Certificate of good standing": "شهادة حسن القيد",
    "License from the financial regulator": "ترخيص الجهة الرقابية المالية",
    "Anti-money laundering policy": "سياسة مكافحة غسل الأموال",
    "Audited financial statements": "القوائم المالية المدققة",
    "Offering document of the fund": "نشرة إصدار الصندوق",
    "License of the fund manager": "ترخيص مدير الصندوق",
    "Statement of the source of funds, with the main customers and suppliers": "بيان مصدر الأموال مع أهم العملاء والموردين",
  };

  const validConditionAr = {
    "Not expired, with 30 days or more before it expires": "غير منتهي، ويبقى 30 يومًا أو أكثر على انتهائه",
    "The latest version with all amendments": "أحدث نسخة مع جميع التعديلات",
    "Shows every owner of 25% or more": "يُظهر كل مالك لحصة 25% أو أكثر",
    "Signed, and names each person who may operate the account": "موقّع، ويسمّي كل شخص مخوّل بتشغيل الحساب",
    "The tenancy contract is in force": "عقد الإيجار ساري المفعول",
    "All pages of each month": "جميع صفحات كل شهر",
    "Not expired": "غير منتهي",
    "Issued by the company register": "صادرة عن سجل الشركات",
    "Approved by the firm's board": "معتمدة من مجلس إدارة الشركة",
    "Signed by the auditor": "موقّعة من المدقق",
    "The latest version": "أحدث نسخة",
    "Signed by an owner or director": "موقّع من مالك أو مدير",
  };

  const businessTypeAr = {
    "Trading or services company": "شركة تجارية أو خدمية",
    "Technology or online commerce company": "شركة تقنية أو تجارة إلكترونية",
    "Licensed payment or financial firm": "شركة دفع أو شركة مالية مرخّصة",
    "Investment fund or asset manager": "صندوق استثمار أو مدير أصول",
    Other: "أخرى",
  };

  const regulatorAr = {
    "Central Bank of the UAE": "مصرف الإمارات العربية المتحدة المركزي",
    "Securities and Commodities Authority": "هيئة الأوراق المالية والسلع",
    "Dubai Financial Services Authority": "سلطة دبي للخدمات المالية",
    "Financial Services Regulatory Authority of Abu Dhabi Global Market": "سلطة تنظيم الخدمات المالية في سوق أبوظبي العالمي",
    "Virtual Assets Regulatory Authority": "سلطة تنظيم الأصول الافتراضية",
    "the financial regulator of a Group A country": "الجهة الرقابية المالية في دولة من المجموعة A",
  };

  // Translated label for a table value; falls back to the table value.
  const tr = (map, value, lang) => (lang === "ar" ? map[value] || value : value);


  // Tip "errors explain the fix": each field says what is wrong and how to fix it.
  const fieldErr = {
    en: {
      incorporation: "Choose a country from the list.", linked: "Choose countries from the list.",
      industry: "Choose an industry from the list.", otherIndustry: "Describe the industry in at least 3 letters, e.g. General trading.",
      businessType: "Choose a business type from the list.", accounts: "Choose accounts from the list.",
      amount: "Numbers only, without commas or AED, e.g. 450000.", regulator: "Choose a regulator from the list.",
      license: "Letters, numbers and hyphens only, e.g. DED-784512.", docType: "Choose a document from the list.",
      issue: "Use a real date (day, month, year).", expiry: "Use a real date that is after the issue date.",
      name: "Type your name (up to 100 characters).", email: "Type an email address like name@company.com.",
    },
    ar: {
      incorporation: "اختر دولة من القائمة.", linked: "اختر الدول من القائمة.",
      industry: "اختر قطاعًا من القائمة.", otherIndustry: "صف القطاع بثلاثة أحرف على الأقل، مثل: التجارة العامة.",
      businessType: "اختر نوع الشركة من القائمة.", accounts: "اختر الحسابات من القائمة.",
      amount: "أرقام فقط، دون فواصل أو «درهم»، مثل: 450000.", regulator: "اختر الجهة الرقابية من القائمة.",
      license: "أحرف وأرقام وشرطات فقط، مثل: DED-784512.", docType: "اختر مستندًا من القائمة.",
      issue: "استخدم تاريخًا صحيحًا (اليوم والشهر والسنة).", expiry: "استخدم تاريخًا صحيحًا بعد تاريخ الإصدار.",
      name: "اكتب اسمك (حتى 100 حرف).", email: "اكتب بريدًا إلكترونيًا مثل name@company.com.",
    },
  };
  // Tip "empty states teach": say why it is empty and what to do.
  const emptyText = {
    en: {
      results: "No pre-check results yet. Each time someone presses Check on the pre-check page, the result appears here.",
      tickets: "No tickets yet. When a visitor presses Talk to a person, in the chat or on a result, the ticket appears here.",
      filtered: "Nothing for this filter.", showAll: "Show all",
      activity: "No activity yet. Chat questions, tickets, decisions and AI drafts appear here as they happen.",
      requests: "You have no requests yet. If the chat cannot answer, press Talk to a person: your question and the staff reply appear here.",
    },
    ar: {
      results: "لا توجد نتائج تحقق مبدئي بعد. تظهر النتيجة هنا كلما ضغط أحدهم «تحقق» في صفحة التحقق المبدئي.",
      tickets: "لا توجد طلبات بعد. عندما يضغط زائر «التحدث إلى موظف» في المحادثة أو في النتيجة، يظهر الطلب هنا.",
      filtered: "لا شيء لهذه التصفية.", showAll: "عرض الكل",
      activity: "لا يوجد نشاط بعد. تظهر هنا أسئلة المحادثة والطلبات والقرارات ومسودات الذكاء الاصطناعي عند حدوثها.",
      requests: "لا توجد لديك طلبات بعد. إذا لم تستطع المحادثة الإجابة، اضغط «التحدث إلى موظف»: يظهر سؤالك ورد الموظف هنا.",
    },
  };
  // Tip "separate destructive actions" and "explain disabled buttons".
  const confirmText = {
    en: { clearAsk: "Clear the whole conversation?", clearYes: "Clear", clearNo: "Keep it", sendHint: "Type your question to send it." },
    ar: { clearAsk: "مسح المحادثة كلها؟", clearYes: "مسح", clearNo: "الإبقاء عليها", sendHint: "اكتب سؤالك لإرساله." },
  };
  return { ui, opening, fieldErr, emptyText, confirmText, welcome, appText, page, draftText, statusAr, outcomeAr, CHAT_OPENING, accountAr, industryAr, documentAr, validConditionAr, businessTypeAr, regulatorAr, tr };
})();
