// Small client for the site's own Supabase project (not Lovable). No library, plain fetch.
// The publishable key below is meant to be public: row level security in the database decides what it can do.
// Never put a secret key in this file.
window.GhafDB = (function () {
  const URL = "https://hqulbothnmpowmaruxqb.supabase.co";
  const KEY = "sb_publishable_zzv3Gt2xBsiMyZiYV4NIxg_9sZ7zE1E";
  const SESSION = "ghaf-session";

  const headers = (token) => ({ apikey: KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) });

  async function call(path, { method = "GET", body, token, prefer } = {}) {
    const res = await fetch(`${URL}${path}`, {
      method, body: body ? JSON.stringify(body) : undefined,
      headers: { ...headers(token), ...(prefer ? { Prefer: prefer } : {}) },
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) { const e = new Error((data && (data.message || data.msg || data.error_description || data.error)) || res.statusText); e.status = res.status; throw e; }
    return data;
  }

  // ---- Session (customers and staff alike). It lives in sessionStorage: it ends when the tab closes. ----
  const load = () => { try { return JSON.parse(sessionStorage.getItem(SESSION)); } catch { return null; } };
  const store = (s, roles) => sessionStorage.setItem(SESSION, JSON.stringify({
    access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at,
    email: s.user && s.user.email, user_id: s.user && s.user.id,
    name: s.user && s.user.user_metadata && typeof s.user.user_metadata.full_name === "string" ? s.user.user_metadata.full_name : "",
    roles: roles || (load() || {}).roles || [] }));

  async function session() {
    const s = load();
    if (!s) return null;
    if (s.expires_at && s.expires_at * 1000 < Date.now() + 60000) {
      try { store(await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: s.refresh_token } }), s.roles); }
      catch { sessionStorage.removeItem(SESSION); return null; }
      return load();
    }
    return s;
  }
  // Role priority as in the Lovable app: decision_owner > staff > customer.
  const topRole = (roles) => ["decision_owner", "staff", "customer"].find((r) => roles.includes(r)) || null;

  // Signs in and keeps the session only if the account has one of the roles this page wants.
  async function signIn(email, password, wanted) {
    const s = await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password } });
    const rows = await call(`/rest/v1/user_roles?select=role&user_id=eq.${encodeURIComponent(s.user.id)}`, { token: s.access_token });
    const roles = (rows || []).map((r) => r.role);
    if (!roles.some((r) => wanted.includes(r))) {
      try { await call("/auth/v1/logout", { method: "POST", token: s.access_token }); } catch { /* ignore */ }
      const e = new Error("wrong role"); e.status = 403; throw e;
    }
    store(s, roles);
    return { roles, role: topRole(roles) };
  }
  async function me() {
    const s = await session();
    return s ? { email: s.email, name: s.name, userId: s.user_id, roles: s.roles || [], role: topRole(s.roles || []) } : { roles: [], role: null };
  }
  async function signOut() {
    const s = load();
    sessionStorage.removeItem(SESSION);
    if (s) { try { await call("/auth/v1/logout", { method: "POST", token: s.access_token }); } catch { /* already gone */ } }
  }
  async function authed(path, opts = {}) {
    const s = await session();
    if (!s) { const e = new Error("signed out"); e.status = 401; throw e; }
    return call(path, { ...opts, token: s.access_token });
  }
  const tokenOrNull = async () => ((await session()) || {}).access_token || null;

  // ---- Everyone ----
  // Ticket ("Talk to a person"). A signed-in customer's ticket is linked to them by the database.
  async function createTicket(t) {
    return call("/rest/v1/rpc/create_ticket", { method: "POST", token: await tokenOrNull(), body: {
      _question: t.question, _language: t.language, _app_answer: t.answer || "", _app_source: t.source || "",
      _handover_reason: t.why || "", _who_decides: t.who || "", _customer_name: t.name, _customer_email: t.email } });
  }
  async function log(action, inputs, summary) {
    return call("/rest/v1/rpc/log_activity", { method: "POST", token: await tokenOrNull(),
      body: { _action: action, _inputs: inputs, _summary: String(summary || "").slice(0, 500) } });
  }

  // ---- The "assistant" Edge Function (Gemini key and service role stay in Supabase) ----
  async function assistant(body) {
    const res = await fetch(`${URL}/functions/v1/assistant`, {
      method: "POST", body: JSON.stringify(body), headers: headers(await tokenOrNull()), signal: AbortSignal.timeout(45000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data.error || res.statusText); e.status = res.status; e.data = data; throw e; }
    return data;
  }
  // Customer chat: the rules answer first; this only asks Gemini to reword that answer.
  const word = (question, lang) => assistant({ action: "word", question, lang });
  // Pre-check result: the server re-runs the check and saves what it found (the browser never sends the outcome).
  const saveResult = (form, businessName, lang) => assistant({ action: "save", form, businessName, lang });
  // Staff: a document-request draft built from document_rules and the record picked.
  const draft = (p) => assistant({ action: "draft", ...p });

  // ---- The AI off switch (Session 8 guardrails): anyone can read it, only a decision owner can change it ----
  async function aiSetting() {
    const rows = await call("/rest/v1/app_settings?select=ai_enabled,updated_by_email,updated_at&id=eq.1");
    return rows && rows[0] ? rows[0] : { ai_enabled: false };
  }
  const setAI = (on) => authed("/rest/v1/rpc/set_ai_enabled", { method: "POST", body: { _on: !!on } });

  // ---- Customers ----
  const myTickets = () => authed("/rest/v1/tickets?select=id,question,status,reply,created_at&order=created_at.desc&limit=50");
  const myLatestBusiness = () => authed("/rest/v1/rpc/my_latest_business", { method: "POST", body: {} });

  // ---- Staff and decision owners ----
  const results = () => authed("/rest/v1/precheck_results?select=*&order=created_at.desc&limit=200");
  const tickets = () => authed("/rest/v1/tickets?select=*&order=created_at.desc&limit=200");
  const decisions = () => authed("/rest/v1/compliance_decisions?select=precheck_result_id,decision,decided_by_email,created_at&order=created_at.desc");
  const updateTicket = (id, patch) => authed(`/rest/v1/tickets?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: patch, prefer: "return=minimal" });
  const recordDecision = (resultId, decision) => authed("/rest/v1/rpc/record_decision", { method: "POST", body: { _result_id: resultId, _decision: decision } });
  const activity = () => authed("/rest/v1/activity_log?select=*&order=created_at.desc&limit=500");

  return { session, signIn, signOut, me, createTicket, log, word, saveResult, draft, myTickets, myLatestBusiness,
    results, tickets, decisions, updateTicket, recordDecision, activity, aiSetting, setAI };
})();
