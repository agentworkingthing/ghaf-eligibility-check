// Invented companies for trying the screen (from the Lovable app's src/lib/samples.ts).
// No real company names, people or e-mail addresses.
window.GhafSamples = (function () {
  const base = () => window.GhafRules.emptyForm();
  const trading = "Trading or services company";
  const tl = "TL|Trade license or certificate of incorporation";
  return [
    { name: { en: "Al Waha General Trading LLC", ar: "الواحة للتجارة العامة ذ.م.م" },
      form: (l) => ({ ...base(), incorporation: "AE", linked: ["BH"], industry: "__other",
        otherIndustry: l === "ar" ? "التجارة العامة" : "General trading", businessType: trading,
        accounts: ["Business account"], amount: "450000", license: "DED-784512", holdsBank: "yes",
        docType: tl, issue: "2026-03-01", expiry: "2027-02-28" }) },
    { name: { en: "Gulf Pearl Holdings", ar: "لؤلؤة الخليج القابضة" },
      form: (l) => ({ ...base(), incorporation: "KW", linked: ["KW"], industry: "__other",
        otherIndustry: l === "ar" ? "الخدمات اللوجستية" : "Logistics services", businessType: trading,
        accounts: ["Business account"], amount: "600000", license: "KW-2291044", holdsBank: "yes",
        docType: tl, issue: "2026-05-10", expiry: "2027-05-09" }) },
    { name: { en: "Card Souq FZ-LLC", ar: "كارد سوق م.م.ح" },
      form: () => ({ ...base(), incorporation: "AE", linked: ["AE"], industry: "Resale of prepaid cards and gift cards",
        businessType: trading, accounts: ["Business account"], amount: "250000", license: "DMCC-55120", holdsBank: "no",
        docType: tl, issue: "2026-06-15", expiry: "2027-06-14" }) },
    { name: { en: "Desert Line Trading LLC", ar: "خط الصحراء للتجارة ذ.م.م" },
      form: (l) => ({ ...base(), incorporation: "AE", linked: ["AE", "IR"], industry: "__other",
        otherIndustry: l === "ar" ? "تجارة مواد البناء" : "Building materials trading", businessType: trading,
        accounts: ["Business account"], amount: "900000", license: "DED-660318", holdsBank: "yes",
        docType: tl, issue: "2026-01-20", expiry: "2027-01-19" }) },
    { name: { en: "Falcon Pay Ltd", ar: "فالكون باي المحدودة" },
      form: () => ({ ...base(), incorporation: "AE", linked: ["AE", "GB"], industry: "Licensed payment and stored value firms",
        businessType: "Licensed payment or financial firm", accounts: ["Client payments account", "Treasury account"],
        amount: "3500000", regulator: "Dubai Financial Services Authority", license: "F008712", holdsBank: "yes",
        docType: "LIC|License from the financial regulator", issue: "2026-02-01", expiry: "2027-01-31" }) },
  ];
})();
