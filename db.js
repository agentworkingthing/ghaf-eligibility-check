// Small client for the site's own Supabase project (not Lovable). No library, plain fetch.
// The publishable key below is meant to be public: the database's row level security decides
// what it can do (visitors can only add results and open tickets; only officers can read).
// Never put a secret key in this file.
window.GhafDB = (function () {
  const URL = "https://hqulbothnmpowmaruxqb.supabase.co";
  const KEY = "sb_publishable_zzv3Gt2xBsiMyZiYV4NIxg_9sZ7zE1E";
  const SESSION = "ghaf-staff-session";

  const headers = (token) => ({ apikey: KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) });

  async function call(path, { method = "GET", body, token, prefer } = {}) {
    const res = await fetch(`${URL}${path}`, {
      method, body: body ? JSON.stringify(body) : undefined,
      headers: { ...headers(token), ...(prefer ? { Prefer: prefer } : {}) },
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) { const e = new Error((data && (data.message || data.msg || data.error_description)) || res.statusText); e.status = res.status; throw e; }
    return data;
  }

  // ---- Visitors (no sign-in) ----
  const saveResult = (row) => call("/rest/v1/precheck_results", { method: "POST", body: row, prefer: "return=minimal" });
  const createTicket = (t) => call("/rest/v1/rpc/create_ticket", { method: "POST", body: {
    _question: t.question, _language: t.language, _app_answer: t.answer || "", _app_source: t.source || "",
    _handover_reason: t.why || "", _who_decides: t.who || "", _customer_name: t.name, _customer_email: t.email } });

  // ---- Staff ----
  // The session lives in sessionStorage: it ends when the browser tab closes.
  const load = () => { try { return JSON.parse(sessionStorage.getItem(SESSION)); } catch { return null; } };
  const store = (s) => sessionStorage.setItem(SESSION, JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, email: s.user && s.user.email }));

  async function signIn(email, password) {
    const s = await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password } });
    store(s);
    return s;
  }
  async function session() {
    const s = load();
    if (!s) return null;
    if (s.expires_at && s.expires_at * 1000 < Date.now() + 60000) {
      try { store(await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: s.refresh_token } })); }
      catch { sessionStorage.removeItem(SESSION); return null; }
      return load();
    }
    return s;
  }
  async function signOut() {
    const s = load();
    sessionStorage.removeItem(SESSION);
    if (s) { try { await call("/auth/v1/logout", { method: "POST", token: s.access_token }); } catch { /* already gone */ } }
  }
  async function isOfficer() {
    const s = await session();
    if (!s) return false;
    const rows = await call("/rest/v1/user_roles?select=role", { token: s.access_token });
    return rows.some((r) => r.role === "officer");
  }
  async function authed(path, opts = {}) {
    const s = await session();
    if (!s) { const e = new Error("signed out"); e.status = 401; throw e; }
    return call(path, { ...opts, token: s.access_token });
  }
  const results = () => authed("/rest/v1/precheck_results?select=*&order=created_at.desc&limit=200");
  const tickets = () => authed("/rest/v1/tickets?select=*&order=created_at.desc&limit=200");
  const updateTicket = (id, patch) => authed(`/rest/v1/tickets?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: patch, prefer: "return=minimal" });

  // ---- Gemini through the "assistant" Edge Function (the key stays in Supabase secrets) ----
  async function assistant(body, token) {
    const res = await fetch(`${URL}/functions/v1/assistant`, {
      method: "POST", body: JSON.stringify(body), headers: headers(token), signal: AbortSignal.timeout(45000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data.error || res.statusText); e.status = res.status; throw e; }
    return data;
  }
  // Customer chat: the rules answer first; this only asks Gemini to reword that answer.
  const word = (question, lang) => assistant({ action: "word", question, lang });
  // Staff: a document-request draft built from document_rules.
  async function draft(request, ticketId, lang) {
    const s = await session();
    if (!s) { const e = new Error("signed out"); e.status = 401; throw e; }
    return assistant({ action: "draft", request, ticketId, lang }, s.access_token);
  }

  return { saveResult, createTicket, signIn, signOut, session, isOfficer, results, tickets, updateTicket, word, draft, currentEmail: () => (load() || {}).email };
})();
