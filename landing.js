// Ghaf Bank landing page: language switch, invented clients, scroll-linked motion, smooth wheel scrolling.
// No libraries, no AI. Every moving effect is skipped when the visitor asks for reduced motion.
(function () {
  // Reduced motion: the site's own switch (theme.js) or the system setting. It can change while the page is open.
  let reduce = window.GhafTheme ? window.GhafTheme.reduced() : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // ---------------- Language ----------------
  const AR = {
    skip: "تخطي إلى المحتوى", navHow: "كيف يعمل", navWhy: "لماذا غاف", navClients: "العملاء", navStory: "قصتنا", navStaff: "الموظفون", navSignIn: "تسجيل الدخول",
    ctaCheck: "ابدأ التحقق المبدئي", ctaHow: "تعرّف على الخطوات", heroEyebrow: "حسابات الأعمال · الإمارات",
    hpCo: "الواحة للتجارة العامة ذ.م.م", hpPass: "مستوفى", hpMeta: "شركة نموذجية · دبي · التجارة العامة",
    hpCountry: "الدولة", hpCountryV: "الإمارات العربية المتحدة · المجموعة A", hpInd: "القطاع", hpIndV: "غير مدرج · الشروط العادية",
    hpAcc: "الحساب", hpAccV: "حساب الأعمال", hpDocs: "المستندات", hpDocsV: "8 للإرسال",
    hpLic: "الرخصة التجارية تنتهي في 28 فبراير 2027 · المطلوب 30 يومًا أو أكثر", hpFoot: "يتخذ مسؤول الامتثال القرار النهائي",
    heroL1: "خدمات مصرفية للشركات", heroL2: "التي تدفع وتستلم", heroL3: "عبر الحدود",
    hp1: "إجابات بالعربية أو الإنجليزية", hp2: "قواعد يمكن التحقق منها", hp3: "يقرر موظف دائمًا", scroll: "مرّر للاستكشاف",
    mega: "درهم · دولار · يورو · جنيه · ريال · روبية · يوان في حساب أعمال واحد ·", megaNote: "العملات التي يمكن الاحتفاظ بها في حساب الأعمال (Doc01 §1.3).",
    rootsArt: "الجذور أولًا، ثم النمو.", rootsTag: "ما هو التحقق المبدئي؟", rootsH: "اعرف موقفك قبل التقديم.",
    rootsP1: "يبحث التحقق المبدئي عن الدولة والقطاع والحساب والمستندات في جداول القواعد الأربعة لبنك غاف، ويعرض النتيجة بكلمات واضحة مع مصدر كل قاعدة.",
    rootsP2: "عندما تحتاج الإجابة إلى موظف، يوضح من يقرر ولماذا. ولا يوافق أو يرفض أبدًا: القرار لمسؤول الامتثال.",
    repeatH: "اسأل مرة واحدة. أرسل المستند الصحيح من أول مرة.", rtft: "صحيح من أول مرة",
    howH: "كيف يعمل؟", howSub: "ثلاث خطوات من السؤال إلى فتح الحساب.", phoneTitle: "التحقق المبدئي",
    ph0l: "بلد التأسيس", ph0i: "القطاع", ph0iv: "التجارة العامة", ph0a: "الحساب المطلوب", ph0av: "حساب الأعمال",
    ph1l: "المستند المطلوب فحصه", ph1v: "الرخصة التجارية", ph1a: "✓ يبقى 30 يومًا أو أكثر على انتهائها", ph1b: "✓ مقروء · ساري · حديث", ph1c: "… المستند الصحيح: يتحقق منه موظف",
    ph2l: "من اكتمال الملف إلى فتح الحساب", ph2a: "✓ مستوفى",
    s1h: "التحقق المبدئي", s1p: "أجب عن بعض الأسئلة. تُظهر جداول القواعد مبكرًا ما إذا كان بنك غاف يستطيع فتح حساب للشركة، ومن يقرر إذا لزم الأمر.",
    s2h: "المستند الصحيح من أول مرة", s2p: "اعرف المستندات المطلوبة والقواعد الأربع لكل منها: مقروء، ساري، حديث، المستند الصحيح.",
    s3h: "فتح الحساب خلال 72 ساعة", s3p: "معيار بنك غاف: فتح الحساب خلال 72 ساعة عمل من اكتمال الملف (Doc07 §4).",
    card3dH: "كل نتيجة مُتحقق منها ومشروحة", wLeft: "مُتحقق", wRight: "مشروح", rcTag: "نتيجة التحقق المبدئي", rcState: "مستوفى",
    rcCountry: "الدولة", rcCountryV: "الإمارات العربية المتحدة · المجموعة A", rcInd: "القطاع", rcIndV: "الشروط العادية", rcHand: "الإحالة", rcHandV: "لا يوجد",
    card3dCap: "كل إجابة تذكر الجدول والأعمدة التي جاءت منها.", planetTag: "معيارنا", planetH: "فتح الحساب خلال 72 ساعة", hours: "ساعة",
    planetP: "من اكتمال الملف إلى فتح الحساب، محسوبة في أيام العمل.",
    whyH: "لماذا تختار الشركات بنك غاف", b1h: "أربعة جداول قواعد", b1p: "الدول والقطاعات والحسابات والمستندات. كل إجابة تأتي منها، ولا تخمين أبدًا.",
    b2h: "العربية أو الإنجليزية", b2p: "اختر اللغة مرة واحدة. كلمات واضحة وأرقام غربية وصياغة لا تفترض الجنس.",
    b3h: "يقرر موظف دائمًا", b3p: "القطاعات مرتفعة المخاطر والكويت وروابط المجموعة D: تتوقف الأداة وتوضح أي موظف يقرر.",
    b4h: "اسأل بكلماتك", b4p: "تجيب المحادثة من الجداول نفسها وتحيلك إلى موظف بنقرة واحدة.",
    numH: "بنك غاف بالأرقام", n1: "دولة في القواعد", n2: "قطاعًا مُدرجًا", n3: "قاعدة للمستندات", n4: "شركة أجرت التحقق المبدئي*",
    numFine: "* رقم توضيحي لهذا العرض الافتراضي. أما الأرقام الثلاثة الأولى فمن جداول القواعد.",
    clientsH: "شركات تتعامل معنا", clientsSub: "شركات افتراضية لهذا العرض.",
    storyH1: "الجذور أولًا،", storyH2: "ثم النمو", storyTag: "قصة غاف (توضيحية)",
    story1: "2023 — الفكرة: بنك لشركات الإمارات التي تتاجر عبر الحدود.", story2: "2024 — جداول القواعد: الدول والقطاعات والحسابات والمستندات، مكتوبة مرة واحدة.",
    story3: "2025 — التحقق المبدئي: إجابات قبل التقديم، بالعربية والإنجليزية.", story4: "اليوم — صحيح من أول مرة: طلبات مستندات أقل وحسابات أسرع.", today: "اليوم",
    outroMega: "لننمو معًا · لننمو معًا ·", outroH: "اعرف موقفك اليوم.", outroP: "يستغرق التحقق المبدئي بضع دقائق ولا يتطلب تسجيل الدخول.",
    tagline: "خدمات مصرفية للشركات التي تدفع وتستلم عبر الحدود.", fPre: "التحقق المبدئي", fStart: "ابدأ التحقق المبدئي", fAcc: "الحسابات",
    fBiz: "حساب الأعمال", fTre: "حساب الخزينة", fCli: "حساب مدفوعات العملاء",
    fictional: "بنك غاف شركة افتراضية أُنشئت لمختبر Hult للذكاء الاصطناعي. جميع الأرقام والشركات والاقتباسات في هذه الصفحة توضيحية ومصطنعة.",
  };
  const english = new Map();
  $$("[data-t]").forEach((el) => english.set(el, el.textContent));
  let lang = localStorage.getItem("ghaf-lang") === "ar" ? "ar" : "en";

  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    $$("[data-t]").forEach((el) => {
      const arrow = el.querySelector(".pill-arrow");
      const text = lang === "ar" ? AR[el.dataset.t] || english.get(el) : english.get(el);
      if (arrow) { el.firstChild.nodeValue = text.replace("→", "").trim(); } else el.textContent = text;
    });
    const btn = $("#lang-btn");
    btn.textContent = lang === "ar" ? "English" : "العربية";
    btn.lang = lang === "ar" ? "en" : "ar";
    renderClients();
    if (reduce) $$("[data-count]").forEach(setCountFinal);
    if (window.GhafTheme) window.GhafTheme.relabel(lang);
  }
  // The light / dark and reduce-motion switches sit beside the logo (keeps the right side narrow, so the links stay centred).
  if (window.GhafTheme) {
    const box = document.createElement("span");
    box.className = "toggles";
    box.append(window.GhafTheme.button(lang), window.GhafTheme.motionButton(lang));
    $(".nav-start").append(box);
  }
  $("#lang-btn").addEventListener("click", () => { lang = lang === "ar" ? "en" : "ar"; localStorage.setItem("ghaf-lang", lang); applyLang(); });
  // Keep the arrow span intact: make sure the label text is the first node of each pill.
  $$(".pill .pill-arrow").forEach((a) => { const p = a.parentElement; const t = english.get(p); p.textContent = ""; p.append(document.createTextNode(t.replace("→", "").trim()), a); english.set(p, t.replace("→", "").trim()); });

  // ---------------- Invented clients (fictional names and logos, drawn here) ----------------
  const CLIENTS = [
    { en: "Oryx Loop Trading", ar: "أوريكس لوب للتجارة", shape: "loop" },
    { en: "Saltpan Studio", ar: "استوديو سولت بان", shape: "wave" },
    { en: "Mirage Mile Logistics", ar: "ميراج مايل للخدمات اللوجستية", shape: "road" },
    { en: "Lantern Dhow Foods", ar: "لانترن داو للأغذية", shape: "sail" },
    { en: "Kite & Camel Exports", ar: "كايت آند كاميل للتصدير", shape: "kite" },
    { en: "Nakhla Nine Textiles", ar: "نخلة ناين للمنسوجات", shape: "palm" },
    { en: "Falaj Flow Labs", ar: "مختبرات فلج فلو", shape: "drop" },
    { en: "Corniche Craft Co.", ar: "كورنيش كرافت", shape: "arch" },
  ];
  const SHAPES = {
    loop: '<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="24" cy="16" r="10" fill="none" stroke="#5E9B6A" stroke-width="3"/>',
    wave: '<path d="M3 20c5-8 9-8 13 0s8 8 13 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M3 12c5-8 9-8 13 0s8 8 13 0" fill="none" stroke="#5E9B6A" stroke-width="3" stroke-linecap="round"/>',
    road: '<path d="M12 30L18 2M28 30L22 2" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M20 8v4M20 17v4M20 26v3" stroke="#B8893E" stroke-width="2.5" stroke-linecap="round"/>',
    sail: '<path d="M17 3v20L6 23z" fill="#5E9B6A"/><path d="M19 7l9 16h-9z" fill="currentColor"/><path d="M4 26h28l-4 4H8z" fill="currentColor"/>',
    kite: '<path d="M18 2l10 12-10 16L8 14z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M8 14h20M18 2v28" stroke="#5E9B6A" stroke-width="2"/>',
    palm: '<path d="M18 30V14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M18 14c-4-6-10-6-14-3M18 14c4-6 10-6 14-3M18 14c-1-6 2-10 6-11M18 14c1-6-2-10-6-11" fill="none" stroke="#5E9B6A" stroke-width="2.5" stroke-linecap="round"/>',
    drop: '<path d="M18 3c6 9 9 14 9 18a9 9 0 0 1-18 0c0-4 3-9 9-18z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M13 22a5 5 0 0 0 5 5" stroke="#5E9B6A" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
    arch: '<path d="M5 30V16a13 13 0 0 1 26 0v14" fill="none" stroke="currentColor" stroke-width="3"/><path d="M12 30V18a6 6 0 0 1 12 0v12" fill="none" stroke="#5E9B6A" stroke-width="2.5"/>',
  };
  const QUOTES = [
    { c: 0, en: "We trade with suppliers in three countries. The pre-check told us in minutes which of them needed a person to look at, and why.", ar: "نتعامل مع موردين في ثلاث دول. أخبرنا التحقق المبدئي خلال دقائق أيّها يحتاج إلى مراجعة موظف ولماذا.", who: { en: "Finance lead", ar: "مسؤولة المالية" } },
    { c: 3, en: "The document list was right the first time. One request, one upload, no back and forth.", ar: "كانت قائمة المستندات صحيحة من أول مرة. طلب واحد، ورفع واحد، دون ذهاب وإياب.", who: { en: "Operations manager", ar: "مدير العمليات" } },
    { c: 4, en: "Being able to ask in Arabic and get the source of every rule made the whole team trust the answer.", ar: "إمكانية السؤال بالعربية ومعرفة مصدر كل قاعدة جعلت الفريق كله يثق بالإجابة.", who: { en: "Founder", ar: "المؤسس" } },
    { c: 1, en: "We were told plainly that a compliance officer would decide our case, and who to talk to. That honesty mattered.", ar: "قيل لنا بوضوح إن مسؤول الامتثال سيقرر في حالتنا، ومع من نتحدث. هذا الوضوح كان مهمًا.", who: { en: "Co-founder", ar: "الشريك المؤسس" } },
    { c: 2, en: "Checking our trade license dates before sending saved us a week.", ar: "فحص تواريخ الرخصة التجارية قبل الإرسال وفّر علينا أسبوعًا.", who: { en: "Company secretary", ar: "أمين سر الشركة" } },
    { c: 6, en: "Clear, calm and quick. It felt like a bank that wants us to get it right.", ar: "واضح وهادئ وسريع. شعرنا بأنه بنك يريدنا أن ننجح.", who: { en: "Managing director", ar: "المدير العام" } },
  ];
  const logoSvg = (shape) => `<svg viewBox="0 0 36 32" aria-hidden="true">${SHAPES[shape]}</svg>`;
  function renderClients() {
    const track = $("#logo-track");
    if (track) track.innerHTML = [...CLIENTS, ...CLIENTS].map((c) => `<span class="client-logo">${logoSvg(c.shape)}<span>${c[lang]}</span></span>`).join("");
    $("#quotes").innerHTML = QUOTES.map((q) => {
      const c = CLIENTS[q.c];
      return `<blockquote class="quote reveal in"><p>${q[lang]}</p><footer>${logoSvg(c.shape)}<span>${q.who[lang]}, ${c[lang]}<br><small>${lang === "ar" ? "اقتباس توضيحي" : "Illustrative quote"}</small></span></footer></blockquote>`;
    }).join("");
  }

  // ---------------- Chart grid ----------------
  (function grid() {
    const g = $(".chart .grid");
    let s = "";
    for (let x = 30; x <= 500; x += 47) s += `<line x1="${x}" y1="20" x2="${x}" y2="270"/>`;
    for (let y = 20; y <= 270; y += 50) s += `<line x1="30" y1="${y}" x2="500" y2="${y}"/>`;
    g.innerHTML = s;
  })();

  // ---------------- Counters ----------------
  function setCountFinal(el) { el.textContent = Number(el.dataset.count).toLocaleString("en-US") + (el.dataset.suffix || ""); }
  function runCount(el) {
    if (el.dataset.done) return;
    el.dataset.done = "1";
    if (reduce) return setCountFinal(el);
    const end = Number(el.dataset.count), t0 = performance.now(), dur = 1400;
    const tick = (t) => {
      const k = clamp((t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(end * e).toLocaleString("en-US") + (k === 1 ? el.dataset.suffix || "" : "");
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // ---------------- Reveal on view ----------------
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("in");
      $$("[data-count]", e.target).forEach(runCount);
      if (e.target.matches("[data-count]")) runCount(e.target);
      io.unobserve(e.target);
    }
  }, { rootMargin: "0px 0px -12% 0px" });
  $$(".reveal, .roots, .story-copy p, .numbers, .clock").forEach((el) => io.observe(el));

  // ---------------- Floating dust (hero) ----------------
  (function dust() {
    const cv = $("#dust");
    if (!cv) return; // the hero has no dust layer
    const ctx = cv.getContext("2d");
    let w, h, dpr, pts;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(90, (w * h) / 16000));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.6 + .3, s: Math.random() * .25 + .05, a: Math.random() * .6 + .2 }));
    };
    let looping = false;
    const draw = () => {
      looping = false;
      ctx.clearRect(0, 0, w, h);
      for (const p of pts) {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = document.documentElement.dataset.theme === "light" ? `rgba(35, 112, 74, ${p.a * .55})` : `rgba(190, 240, 205, ${p.a})`; ctx.fill();
        if (!reduce) { p.y -= p.s; if (p.y < -5) { p.y = h + 5; p.x = Math.random() * w; } }
      }
      if (!reduce && heroVisible) { looping = true; requestAnimationFrame(draw); }
    };
    const kickDust = () => { if (!looping) requestAnimationFrame(draw); };
    let heroVisible = true;
    new IntersectionObserver(([e]) => { const was = heroVisible; heroVisible = e.isIntersecting; if (heroVisible && !was) kickDust(); }).observe($(".hero"));
    window.addEventListener("ghaf:motion", kickDust);
    window.addEventListener("resize", () => { resize(); if (reduce) draw(); });
    window.addEventListener("ghaf:theme", () => { if (reduce) draw(); });
    resize(); draw();
  })();

  // ---------------- Scroll-linked effects ----------------
  const nav = $("#nav");
  const how = $(".how"), steps = $$(".step"), phSteps = $$(".ph-step"), howBar = $(".how-progress i");
  const card = $(".card3d-sec"), tilt = $("#tilt"), wl = $(".w-left"), wr = $(".w-right"), ring = $(".rc-ring");
  const repeat = $(".repeat"), planet = $(".planet"), chart = $(".chart"), story = $(".story");
  const scrubs = $$("[data-scrub-x]");
  let mx = 0, my = 0;
  // Progress of a section through the screen: 0 when its top enters at the bottom, 1 when its bottom leaves at the top.
  const through = (el) => { const r = el.getBoundingClientRect(); const vh = innerHeight; return clamp((vh - r.top) / (vh + r.height)); };

  function frame() {
    nav.classList.toggle("scrolled", scrollY > 30);
    const rtl = document.documentElement.dir === "rtl" ? -1 : 1;
    if (!reduce) {
      for (const el of scrubs) el.style.transform = `translateX(${(through(el) - .5) * Number(el.dataset.scrubX) * 2 * rtl}%)`;
      const pc = through(card);
      const spread = (pc - .5) * 40;
      wl.style.transform = `translateX(${-Math.abs(spread) * rtl}vw)`;
      wr.style.transform = `translateX(${Math.abs(spread) * rtl}vw)`;
      wl.style.opacity = String(clamp(1.3 - pc * 1.6));
      wr.style.opacity = String(clamp(pc * 1.6 - .3));
      card.style.setProperty("--pc", pc.toFixed(3));
      tilt.style.transform = `rotateX(${(pc - .5) * -30 + my * 8}deg) rotateY(${(pc - .5) * 40 * rtl + mx * 10}deg) translateZ(0)`;
    }
    ring.style.setProperty("--p", String(clamp((through(card) - .25) * 2.2)));
    repeat.querySelector(".horizon-line").style.setProperty("--p", reduce ? "1" : String(clamp((through(repeat) - .2) * 2.4)));
    planet.querySelector(".planet-arc").style.setProperty("--p", reduce ? "1" : String(clamp(through(planet) * 2)));
    if (window.GhafEarth) window.GhafEarth.setRise(clamp(through(planet) * 1.6));
    chart.style.setProperty("--p", reduce ? "1" : String(clamp((through(story) - .15) * 2.2)));
    // Pinned steps: which of the three steps is showing.
    if (getComputedStyle($(".how-sticky")).position === "sticky") {
      const r = how.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - innerHeight));
      const i = Math.min(2, Math.floor(p * 3));
      steps.forEach((s, k) => s.classList.toggle("on", k === i));
      phSteps.forEach((s, k) => s.classList.toggle("on", k === i));
      howBar.style.setProperty("--p", String(p));
    } else phSteps.forEach((s, k) => s.classList.toggle("on", k === 0));
  }
  let queued = false;
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  if (finePointer) {
    card.addEventListener("pointermove", (e) => { if (reduce) return; mx = (e.clientX / innerWidth - .5) * 2; my = (e.clientY / innerHeight - .5) * -2; onScroll(); });
    card.addEventListener("pointerleave", () => { mx = my = 0; onScroll(); });
  }

  // ---------------- Smooth wheel scrolling (mouse wheels only; keyboard, touch and trackpad momentum stay native) ----------------
  if (finePointer) {
    let target = scrollY, current = scrollY, running = false;
    const max = () => document.documentElement.scrollHeight - innerHeight;
    const step = () => {
      current += (target - current) * 0.12;
      if (Math.abs(target - current) < .5) { current = target; running = false; }
      scrollTo(0, current);
      if (running) requestAnimationFrame(step);
    };
    addEventListener("wheel", (e) => {
      if (reduce) return;                                                  // reduced motion: native scrolling
      if (e.ctrlKey || e.deltaMode !== 0 && e.deltaMode !== 1) return; // pinch-zoom and page-mode wheels stay native
      if (Math.abs(e.deltaY) < 40 && e.deltaMode === 0) return;          // small deltas are trackpads: keep their own momentum
      e.preventDefault();
      if (!running) { target = current = scrollY; }
      target = clamp(target + e.deltaY * (e.deltaMode === 1 ? 32 : 1), 0, max());
      if (!running) { running = true; requestAnimationFrame(step); }
    }, { passive: false });
    // Anchor links and keyboard scrolling reset the smooth target.
    addEventListener("keydown", () => { target = current = scrollY; });
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const el = document.getElementById(a.getAttribute("href").slice(1));
      if (!el || reduce) return;
      e.preventDefault();
      target = clamp(el.getBoundingClientRect().top + scrollY - 70, 0, max());
      current = scrollY;
      if (!running) { running = true; requestAnimationFrame(step); }
      el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true });
    }));
  }

  // The reduce-motion switch can change while the page is open: settle everything where it should rest, or start again.
  window.addEventListener("ghaf:motion", () => {
    reduce = window.GhafTheme ? window.GhafTheme.reduced() : reduce;
    if (reduce) {
      for (const el of scrubs) el.style.transform = "";
      wl.style.transform = "";
      wr.style.transform = "";
      tilt.style.transform = "";
      wl.style.opacity = "";
      wr.style.opacity = "";
      card.style.setProperty("--pc", ".5");
      $$("[data-count]").forEach(setCountFinal);
      $$(".reveal").forEach((el) => el.classList.add("in"));
    }
    frame();
  });

  applyLang();
  frame();
})();
