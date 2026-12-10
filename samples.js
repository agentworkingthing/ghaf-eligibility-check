// Five invented businesses, one for each kind of outcome in the eligibility-check skill.
// No real company names, people or e-mail addresses. License numbers are placeholders.
window.GhafSamples = (function () {
  const base = () => window.GhafRules.emptyForm();
  const trading = "Trading or services company";
  const tl = "TL|Trade license or certificate of incorporation";
  return [
    { name: { en: "Sample 1: UAE general trader", ar: "نموذج 1: شركة تجارة عامة في الإمارات" },
      expect: { en: "Looks complete", ar: "يبدو مكتملًا" },
      form: (l) => ({ ...base(), incorporation: "AE", linked: ["BH"], industry: "__other",
        otherIndustry: l === "ar" ? "التجارة العامة" : "General trading", businessType: trading,
        accounts: ["Business account"], amount: "450000", license: "DEMO-0001", holdsBank: "yes",
        docType: tl, issue: "2026-03-01", expiry: "2027-09-30" }) },
    { name: { en: "Sample 2: Kuwait logistics company", ar: "نموذج 2: شركة خدمات لوجستية في الكويت" },
      expect: { en: "Senior compliance officer", ar: "كبير مسؤولي الامتثال" },
      form: (l) => ({ ...base(), incorporation: "KW", linked: ["KW"], industry: "__other",
        otherIndustry: l === "ar" ? "الخدمات اللوجستية" : "Logistics services", businessType: trading,
        accounts: ["Business account"], amount: "600000", license: "DEMO-0002", holdsBank: "yes" }) },
    { name: { en: "Sample 3: UAE gift-card reseller", ar: "نموذج 3: شركة لإعادة بيع بطاقات الهدايا في الإمارات" },
      expect: { en: "Compliance officer (Refused industry)", ar: "مسؤول الامتثال (قطاع مرفوض)" },
      form: () => ({ ...base(), incorporation: "AE", linked: ["AE"], industry: "Resale of prepaid cards and gift cards",
        businessType: trading, accounts: ["Business account"], amount: "250000", license: "DEMO-0003", holdsBank: "no" }) },
    { name: { en: "Sample 4: UAE trader with a supplier in Iran", ar: "نموذج 4: شركة تجارية إماراتية لها مورد في إيران" },
      expect: { en: "Compliance officer (Group D country)", ar: "مسؤول الامتثال (دولة من المجموعة D)" },
      form: (l) => ({ ...base(), incorporation: "AE", linked: ["AE", "IR"], industry: "__other",
        otherIndustry: l === "ar" ? "تجارة مواد البناء" : "Building materials trading", businessType: trading,
        accounts: ["Business account"], amount: "900000", license: "DEMO-0004", holdsBank: "yes" }) },
    { name: { en: "Sample 5: UAE licensed payment firm", ar: "نموذج 5: شركة دفع مرخّصة في الإمارات" },
      expect: { en: "Senior compliance officer (Higher risk)", ar: "كبير مسؤولي الامتثال (مرتفع المخاطر)" },
      form: () => ({ ...base(), incorporation: "AE", linked: ["AE", "GB"], industry: "Licensed payment and stored value firms",
        businessType: "Licensed payment or financial firm", accounts: ["Client payments account", "Treasury account"],
        amount: "3500000", regulator: "Dubai Financial Services Authority", license: "DEMO-0005", holdsBank: "yes",
        docType: "LIC|License from the financial regulator", issue: "2026-02-01", expiry: "2027-09-30" }) },
  ];
})();
