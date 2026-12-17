// Shared parts of the app pages: elements, icons, language, header, "Talk to a person" dialog and the chat bubble.
// Port of the Lovable app's SiteHeader, TalkDialog and ChatPanel, in plain JavaScript.
window.Ghaf = (function () {
  const I = window.GhafI18n, DB = window.GhafDB, R = window.GhafRules;

  // ---------- Elements ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "html") el.innerHTML = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "value") el.value = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid);
    return el;
  }
  const svg = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
  const ICON = {
    home: svg('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>'),
    msg: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
    logout: svg('<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>'),
    scroll: svg('<path d="M8 4h11v14a2 2 0 0 1-2 2H7"/><path d="M8 4a2 2 0 0 0-4 0v3h4"/><path d="M11 9h5M11 13h5"/>'),
    back: svg('<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>'),
    check: svg('<path d="M5 12l5 5 9-10"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><path d="M12 17h.01"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    building: svg('<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>'),
    clip: svg('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M9 12h6M9 16h4"/>'),
    spark: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.7 1.8 1.8.7-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z"/>'),
    arrowEnd: svg('<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>'),
    tree: '<svg viewBox="0 0 64 64" width="20" height="20" aria-hidden="true"><path d="M22 20a10 8 0 0 1 20 0z" fill="#5E9B6A"/><path d="M12 27c4-6 10-7 20-7s16 1 20 7z" fill="currentColor"/><rect x="15" y="33" width="34" height="2.6" rx="1.3" fill="#B8893E"/><path d="M32 27v31M32 46l-9 9M32 46l9 9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>',
    logo: '<svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true"><path d="M22 20a10 8 0 0 1 20 0z" fill="#5E9B6A"/><path d="M12 27c4-6 10-7 20-7s16 1 20 7z" fill="currentColor"/><rect x="15" y="33" width="34" height="2.6" rx="1.3" fill="#B8893E"/><path d="M32 27v31M32 46l-9 9M32 46l9 9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>',
  };
  const icon = (name) => h("span", { html: ICON[name], style: "display:contents" });

  // ---------- Language (shared with the landing page under the same key) ----------
  let lang = localStorage.getItem("ghaf-lang") === "ar" ? "ar" : "en";
  const langListeners = [];
  function applyLang() { document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"; }
  function setLang(l) { if (l === lang) return; lang = l; localStorage.setItem("ghaf-lang", l); applyLang(); langListeners.forEach((f) => f(l)); }
  // Skip link and footer, in the page language.
  const CHROME = {
    en: { skip: "Skip to content", foot: "Ghaf Bank is a fictional company created for the Hult AI Lab. Nothing here is a real bank decision." },
    ar: { skip: "تخطي إلى المحتوى", foot: "بنك غاف شركة افتراضية أُنشئت لمختبر الذكاء الاصطناعي في Hult. لا شيء هنا قرار مصرفي حقيقي." },
  };
  function chrome() {
    const s = document.getElementById("skip"), f = document.getElementById("foot");
    if (s) s.textContent = CHROME[lang].skip;
    if (f) f.textContent = CHROME[lang].foot;
  }
  langListeners.push(chrome);
  document.addEventListener("DOMContentLoaded", chrome);
  applyLang();

  // ---------- Small helpers ----------
  const data = window.GHAF_DATA;
  let arNames = null;
  try { arNames = new Intl.DisplayNames(["ar"], { type: "region" }); } catch { arNames = null; }
  function countryName(code, l = lang) {
    if (!code) return "—";
    if (l === "ar") { try { return (arNames && arNames.of(code)) || code; } catch { return code; } }
    return (data.countries.find((c) => c.code === code) || {}).country || code;
  }
  const fmtDate = (d, l = lang, time = "short") => new Date(d).toLocaleString(l === "ar" ? "ar-AE-u-nu-latn" : "en-GB", { dateStyle: "medium", timeStyle: time });
  const reduced = () => (window.GhafTheme ? window.GhafTheme.reduced() : window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // ---------- Header ----------
  let horizonDrawn = false;
  // actions(l) returns the page-specific buttons; it is called again when the language changes.
  function header({ actions = () => [], roleTag = null } = {}) {
    const host = document.getElementById("header");
    function draw() {
      const p = I.page[lang];
      const seg = h("div", { class: "seg", role: "group", "aria-label": p.langGroup },
        ["en", "ar"].map((l) => h("button", { type: "button", lang: l, "aria-pressed": lang === l ? "true" : "false", onclick: () => setLang(l) }, l === "en" ? "English" : "العربية")));
      const other = lang === "en" ? "ar" : "en";
      const one = h("button", { type: "button", class: "hbtn lang-one", lang: other, "aria-label": p.switchLang, onclick: () => setLang(other) }, other === "en" ? "English" : "العربية");
      host.replaceChildren(h("header", { class: "app-header" },
        h("div", { class: "row" },
          h("a", { class: "brand", href: "./", "aria-label": p.homeLink, dir: "ltr" }, h("span", { html: ICON.logo, style: "display:contents" }), h("span", { class: "brand-word" }, h("b", {}, "ghaf"), " bank")),
          h("div", { class: "head-end" }, roleTag ? h("span", { class: "role-tag" }, roleTag(lang)) : null, window.GhafTheme ? h("span", { class: "toggles" }, window.GhafTheme.button(lang), window.GhafTheme.motionButton(lang)) : null, seg, one, actions(lang))),
        h("div", { class: `horizon${horizonDrawn ? "" : " enter"}` })));
      horizonDrawn = true; // the line draws in once per page, not again on a language switch
    }
    draw();
    langListeners.push(draw);
    return { redraw: draw };
  }
  // A header button: icon always, label hidden on phones (the aria-label keeps the name).
  function hbtn({ href, onclick, label, iconName, primary = false }) {
    const kids = [icon(iconName), h("span", { class: "lbl" }, label)];
    return href ? h("a", { class: `hbtn${primary ? " primary" : ""}`, href, "aria-label": label }, kids)
      : h("button", { type: "button", class: `hbtn${primary ? " primary" : ""}`, "aria-label": label, onclick }, kids);
  }

  // ---------- Talk to a person ----------
  const dlg = h("dialog", { class: "dlg", "aria-labelledby": "talk-h" });
  document.addEventListener("DOMContentLoaded", () => document.body.append(dlg));
  let prefill = { name: "", email: "" };
  function setPrefill(p) { prefill = { name: p.name || "", email: p.email || "" }; }
  // ctx: { answer, source, why, who } or null.
  function openTalk(ctx) {
    const a = I.appText[lang], u = I.ui[lang];
    const name = h("input", { id: "tn", class: "in", maxlength: "100", autocomplete: "name", value: prefill.name });
    const email = h("input", { id: "te", class: "in", type: "email", dir: "ltr", maxlength: "200", autocomplete: "email", value: prefill.email });
    const q = h("textarea", { id: "tq", class: "in", rows: "4", maxlength: "1000" });
    const nameErr = h("p", { class: "err", id: "tn-err", hidden: true }, I.fieldErr[lang].name);
    const emailErr = h("p", { class: "err", id: "te-err", hidden: true }, I.fieldErr[lang].email);
    const sendHint = h("p", { class: "hint", id: "tq-hint" }, I.confirmText[lang].sendHint);
    const alert = h("p", { class: "err", role: "alert" });
    const send = h("button", { type: "submit", class: "btn btn-primary btn-sm", disabled: true }, a.send);
    q.addEventListener("input", () => { send.disabled = !q.value.trim(); sendHint.hidden = !send.disabled; });
    send.setAttribute("aria-describedby", "tq-hint");
    const close = () => dlg.close();
    const form = h("form", { novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      if (!q.value.trim()) return;
      alert.textContent = "";
      const bad = R.validateContact(name.value, email.value);
      for (const [el, err, k] of [[name, nameErr, "name"], [email, emailErr, "email"]]) {
        el.setAttribute("aria-invalid", bad[k] ? "true" : "false");
        err.hidden = !bad[k];
        if (bad[k]) { el.setAttribute("aria-describedby", err.id); el.parentElement.classList.remove("shake"); void el.offsetWidth; el.parentElement.classList.add("shake"); }
      }
      if (bad.name || bad.email) { (bad.name ? name : email).focus(); return; }
      send.disabled = true; send.setAttribute("aria-busy", "true");
      try {
        const id = await DB.createTicket({ question: q.value.trim().slice(0, 1000), language: lang, answer: ctx && ctx.answer, source: ctx && ctx.source,
          why: (ctx && ctx.why) || (lang === "ar" ? "طلب التحدث إلى موظف" : "Asked for a person"),
          who: (ctx && ctx.who) || (lang === "ar" ? "موظف خدمة" : "Service officer"), name: name.value.trim(), email: email.value.trim() });
        if (id == null) throw new Error("no id");
        const done = h("p", { role: "status", class: "fade-in", tabindex: "-1", style: "font-weight:600" }, `${a.sent}${id}`);
        form.replaceWith(done); done.focus();
        document.dispatchEvent(new CustomEvent("ghaf:ticket"));
      } catch {
        alert.textContent = a.sendFail;
        send.disabled = false; send.removeAttribute("aria-busy");
      }
    } },
      ctx && ctx.why ? h("p", { class: "ctx" }, `${ctx.who}: ${ctx.why}`) : null,
      h("div", { class: "field" }, h("label", { for: "tn" }, a.name), name, nameErr),
      h("div", { class: "field" }, h("label", { for: "te" }, a.emailLabel), email, emailErr),
      h("div", { class: "field" }, h("label", { for: "tq" }, a.question), q, sendHint),
      h("p", { class: "hint" }, a.ticketNote), alert,
      h("div", { class: "dlg-actions" }, send, h("button", { type: "button", class: "btn btn-ghost btn-sm", onclick: close }, a.cancel)));
    dlg.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    dlg.replaceChildren(h("div", { class: "dlg-head" }, h("h2", { id: "talk-h" }, u.talk), h("button", { type: "button", class: "x-btn", "aria-label": I.page[lang].close, onclick: close }, "×")), form);
    if (!dlg.open) dlg.showModal();
    (prefill.name ? q : name).focus();
  }
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  // ---------- Chat bubble ----------
  const C = window.GhafChat;
  const items = C.buildIndex(data);
  // 20 AI wordings an hour per device. Past that the chat still answers every question (the rule answer is
  // instant and free); it only stops asking Gemini to reword, which protects the free plan.
  const LIMIT = 20;
  function overLimit() {
    const now = Date.now();
    let times = [];
    try { times = JSON.parse(localStorage.getItem("ghaf-chat-times") || "[]").filter((t) => now - t < 3600000); } catch { times = []; }
    if (times.length >= LIMIT) return true;
    times.push(now); localStorage.setItem("ghaf-chat-times", JSON.stringify(times));
    return false;
  }
  // "English", "Arabic", "العربية"… typed on its own answers the opening question.
  function languageChoice(t) {
    const s = t.trim().toLowerCase().replace(/[.!?؟،,]/g, "").trim();
    if (/^(english|in english|en|انجليزي|الانجليزيه|الإنجليزية|بالانجليزي|بالإنجليزية)$/.test(s)) return "en";
    if (/^(arabic|in arabic|ar|عربي|العربيه|العربية|بالعربي|بالعربية)$/.test(s)) return "ar";
    return null;
  }
  const chat = { open: false, hint: true, msgs: null, topic: null, seen: 0, busy: false };
  function mountChat() {
    // While a form field on the page has focus, body.filling lets the bubble step aside on phones (see app.css).
    const isField = (el) => !!el && !!el.closest && !!el.closest("main") && el.matches("input, select, textarea");
    document.addEventListener("focusin", (e) => document.body.classList.toggle("filling", isField(e.target)));
    document.addEventListener("focusout", () => setTimeout(() => document.body.classList.toggle("filling", isField(document.activeElement)), 0));
    const dock = h("div", { class: "chat-dock", id: "chat" });
    document.body.append(dock);
    drawChat();
    langListeners.push(drawChat);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chat.open) { chat.open = false; drawChat(); document.querySelector(".chat-fab")?.focus(); } });
  }
  function drawChat() {
    const dock = document.getElementById("chat");
    if (!dock) return;
    // Entrance animations play only when a part first appears, never on a redraw (new message, AI wording, language).
    const showHint = !chat.open && chat.hint;
    const enterWin = chat.open && !chat.wasOpen, enterHint = showHint && !chat.hintDrawn;
    chat.wasOpen = chat.open; chat.hintDrawn = showHint;
    const p = I.page[lang], u = I.ui[lang];
    if (!chat.msgs) chat.msgs = [{ from: "bot", text: I.CHAT_OPENING, intro: true }];
    const seen = chat.seen; chat.seen = chat.msgs.length;
    const focusInput = () => document.getElementById("chat-q")?.focus();
    const push = (me, reply) => { const m = { from: "bot", text: reply.text, reply, question: me }; chat.msgs.push({ from: "me", text: me }, m); chat.topic = null; return m; };
    async function ask(raw) {
      const q = raw.trim().slice(0, 500);
      if (!q || chat.busy) return;
      const pick = languageChoice(q);
      if (pick) {
        chat.msgs.push({ from: "me", text: q });
        setLang(pick);
        chat.msgs.push({ from: "bot", text: I.page[pick].openChat });
        drawChat(); focusInput(); return;
      }
      const ql = /[؀-ۿ]/.test(q) ? "ar" : (/[a-z]/i.test(q) ? "en" : lang);
      const reply = C.answer(q, items, ql);
      const m = push(q, reply);
      DB.log("chat_question", { question: q, language: ql, ...(reply.blocked ? { blocked: reply.blocked } : {}) }, reply.text).catch(() => {});
      drawChat(); focusInput();
      // Then ask Gemini for friendlier wording, only while the decision owner has the AI switched on.
      if (!reply.names || !reply.names.length) return;
      if (overLimit()) return; // over 20 AI wordings this hour on this device: the rule answer stays
      const msgs = chat.msgs;
      let aiOn = false;
      try { aiOn = (await DB.aiSetting()).ai_enabled; } catch { aiOn = false; }
      if (!aiOn || chat.msgs !== msgs) return;
      m.wording = true; drawChat();
      DB.word(q, ql).then((r) => { if (r && r.ai && r.text) { m.text = r.text; m.ai = true; } })
        .catch(() => { /* AI busy or offline: the rule answer stays */ })
        .finally(() => { m.wording = false; if (chat.msgs === msgs) drawChat(); });
    }
    const msgEls = chat.msgs.map((m, i) => {
      const r = m.reply;
      return h("div", { class: `msg msg-${m.from}${i >= seen && i > 0 ? " new" : ""}` },
        m.text.split(/\n\s*\n/).map((para) => h("p", { dir: "auto" }, para)),
        m.wording ? h("p", { class: "ai-tag ai-working", style: `animation-delay:-${Math.round(performance.now() % 2400)}ms` }, u.aiWorking) : m.ai ? h("p", { class: "ai-tag" }, u.aiTag) : null,
        r && r.handover ? h("div", { class: "hand" },
          h("span", { class: "st person" }, h("span", { class: "visually-hidden" }, `${p.handTo} `), `${lang === "ar" ? "← " : "→ "}${r.handover.who}`),
          h("button", { type: "button", class: "link", onclick: () => openTalk({ answer: r.text, source: r.handover.source || "", why: r.handover.why || "", who: r.handover.who || "" }) }, u.talk)) : null,
        r && r.suggestions ? h("div", { class: "mini-row" }, r.suggestions.map((s) => h("button", { type: "button", class: "mini",
          onclick: () => { const it = items.find((x) => x.kind === s.kind && x.key === s.key); push(s.label, it ? C.answerItem(it, lang) : C.fallback(lang)); drawChat(); focusInput(); } }, s.label))) : null,
        r && r.topics ? h("div", {},
          h("div", { class: "mini-row" }, C.TOPICS.map((tp) => h("button", { type: "button", class: "mini", "aria-expanded": chat.topic === `${i}${tp.id}` ? "true" : "false",
            onclick: () => { chat.topic = chat.topic === `${i}${tp.id}` ? null : `${i}${tp.id}`; drawChat(); } }, tp.label[lang]))),
          C.TOPICS.filter((tp) => chat.topic === `${i}${tp.id}`).map((tp) => h("div", { class: "topic-qs" },
            tp.qs.map((x) => h("button", { type: "button", class: "link", onclick: () => ask(x[lang]) }, x[lang]))))) : null);
    });
    if (chat.msgs.length === 1) msgEls.push(h("div", { class: "mini-row" }, p.chips.map((c) => h("button", { type: "button", class: "mini", onclick: () => ask(c) }, c))));
    const log = h("div", { class: "chat-log", role: "log", "aria-live": "polite" }, msgEls);
    const input = h("input", { id: "chat-q", class: "in", type: "text", maxlength: "500", autocomplete: "off", "aria-label": p.question, placeholder: p.placeholder });
    const win = chat.open ? h("section", { class: `chat-win${enterWin ? " enter" : ""}`, role: "dialog", "aria-label": p.assistant, dir: lang === "ar" ? "rtl" : "ltr" },
      h("div", { class: "chat-top" }, h("span", { class: "tile", html: ICON.tree }), h("b", {}, p.assistant), h("span", { class: "tag" }, p.aiShort),
        h("button", { type: "button", class: "x-btn", "aria-label": p.close, onclick: () => { chat.open = false; drawChat(); document.querySelector(".chat-fab")?.focus(); } }, "×")),
      log,
      h("form", { class: "chat-form", onsubmit: (e) => { e.preventDefault(); const v = input.value; input.value = ""; ask(v); } },
        input, h("button", { type: "submit", class: "btn btn-primary btn-sm" }, p.send)),
      h("div", { class: "chat-foot" }, h("span", {}, p.noPersonal),
        h("button", { type: "button", class: "link", onclick: () => openTalk(null) }, u.talk)),
      // Clearing wipes the conversation, so it sits apart and asks first.
      h("div", { class: "chat-clear" }, chat.confirmClear
        ? [h("span", { role: "alert" }, I.confirmText[lang].clearAsk),
           h("button", { type: "button", class: "link danger", onclick: () => { chat.msgs = null; chat.seen = 0; chat.confirmClear = false; drawChat(); focusInput(); } }, I.confirmText[lang].clearYes),
           h("button", { type: "button", class: "link", onclick: () => { chat.confirmClear = false; drawChat(); focusInput(); } }, I.confirmText[lang].clearNo)]
        : h("button", { type: "button", class: "link quiet", onclick: () => { chat.confirmClear = true; drawChat(); } }, p.clear))) : null;
    const hint = showHint ? h("div", { class: `chat-hint${enterHint ? " enter" : ""}` },
      h("button", { type: "button", class: "open", onclick: () => { chat.open = true; chat.hint = false; drawChat(); focusInput(); } }, p.openChat),
      h("button", { type: "button", class: "x-btn", "aria-label": p.close, onclick: () => { chat.hint = false; drawChat(); } }, "×")) : null;
    const fab = h("button", { type: "button", class: "chat-fab", "aria-label": p.openChat, "aria-expanded": chat.open ? "true" : "false",
      onclick: () => { chat.open = !chat.open; chat.hint = false; drawChat(); if (chat.open) focusInput(); } },
      h("span", { html: ICON.msg, style: "display:contents" }), showHint ? h("span", { class: `chat-badge${enterHint ? " enter" : ""}`, "aria-hidden": "true" }, "1") : null);
    // Keep what is being typed (and the cursor) across a redraw, e.g. when the AI wording arrives.
    const old = document.getElementById("chat-q");
    const typed = old ? old.value : "", hadFocus = old && document.activeElement === old;
    dock.replaceChildren(...[win, hint, fab].filter(Boolean));
    if (typed && document.getElementById("chat-q")) document.getElementById("chat-q").value = typed;
    if (hadFocus) document.getElementById("chat-q")?.focus();
    log.scrollTop = log.scrollHeight;
  }

  // ---------- Page guard helpers ----------
  async function signOutTo(url) { await DB.signOut(); location.href = url; }

  return { h, icon, ICON, I, DB, R, data, get lang() { return lang; }, setLang, onLang: (f) => langListeners.push(f),
    countryName, fmtDate, reduced, header, hbtn, openTalk, setPrefill, mountChat, signOutTo };
})();
