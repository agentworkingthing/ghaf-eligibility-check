-- Ghaf Bank: second database step. Brings the site's own Supabase project up to the Lovable app's final design
-- (its migrations 0002-0007), adapted for a static site:
--   * roles: 'officer' becomes 'staff'; new roles 'decision_owner' and 'customer'
--   * pre-check results: business name and the signed-in user; the new outcome "Some rules not met yet";
--     only the server (the "assistant" Edge Function, service role) writes them: the browser cannot pick the outcome
--   * tickets: linked to a signed-in customer, who can read their own requests and replies
--   * compliance decisions (Accept / Refuse), recorded only by a decision owner
--   * an append-only activity log that only decision owners read
-- Run once, after setup.sql: Dashboard > SQL Editor > New query > paste > Run.

-- Roles -------------------------------------------------------------------------------------------
alter type public.app_role rename value 'officer' to 'staff';
alter type public.app_role add value if not exists 'decision_owner';
alter type public.app_role add value if not exists 'customer';

create or replace function public.is_staff(_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user and role::text in ('staff', 'decision_owner'))
$$;
create or replace function public.is_decision_owner(_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user and role::text = 'decision_owner')
$$;
revoke execute on function public.is_staff(uuid) from public, anon;
revoke execute on function public.is_decision_owner(uuid) from public, anon;
grant execute on function public.is_staff(uuid) to authenticated, service_role;
grant execute on function public.is_decision_owner(uuid) to authenticated, service_role;

-- Pre-check results ---------------------------------------------------------------------------------
alter table public.precheck_results add column if not exists user_id uuid references auth.users on delete cascade;
alter table public.precheck_results add column if not exists business_name text check (char_length(business_name) <= 200);
alter table public.precheck_results drop constraint if exists precheck_results_outcome_check;
update public.precheck_results set outcome = case outcome
  when 'Looks complete' then 'Passes' when 'With a person' then 'A person decides' when 'Needs attention' then 'Needs information'
  else outcome end;
alter table public.precheck_results add constraint precheck_results_outcome_check
  check (outcome in ('Passes', 'Needs information', 'Some rules not met yet', 'A person decides'));
create index if not exists precheck_results_user_idx on public.precheck_results (user_id, created_at desc);

drop policy if exists "Anyone adds results" on public.precheck_results;
drop policy if exists "Officers read results" on public.precheck_results;
revoke insert, update, delete, truncate on public.precheck_results from anon, authenticated;
grant select on public.precheck_results to authenticated;
grant all on public.precheck_results to service_role;
create policy "Staff read results" on public.precheck_results for select to authenticated
  using ((select public.is_staff((select auth.uid()))));

-- A signed-in customer gets back only the business name of their newest saved pre-check.
create or replace function public.my_latest_business() returns text
language sql stable security definer set search_path = public as $$
  select business_name from public.precheck_results
  where user_id = auth.uid() and business_name is not null
  order by created_at desc limit 1
$$;
revoke all on function public.my_latest_business() from public, anon;
grant execute on function public.my_latest_business() to authenticated;

-- Tickets -------------------------------------------------------------------------------------------
alter table public.tickets add column if not exists user_id uuid references auth.users on delete cascade;
create index if not exists tickets_user_created_idx on public.tickets (user_id, created_at desc);
drop policy if exists "Officers read tickets" on public.tickets;
drop policy if exists "Officers update tickets" on public.tickets;
create policy "Staff or owner read tickets" on public.tickets for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff((select auth.uid()))));
create policy "Staff update tickets" on public.tickets for update to authenticated
  using ((select public.is_staff((select auth.uid())))) with check ((select public.is_staff((select auth.uid()))));

create or replace function public.tickets_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.id := old.id; new.user_id := old.user_id; new.question := old.question; new.language := old.language;
    new.customer_name := old.customer_name; new.customer_email := old.customer_email;
    new.app_answer := old.app_answer; new.app_source := old.app_source;
    new.handover_reason := old.handover_reason; new.who_decides := old.who_decides;
    new.created_at := old.created_at; new.updated_at := now();
  end if;
  new.question := public.scrub_pii(new.question);
  if new.reply is not null then new.reply := public.scrub_pii(new.reply); end if;
  return new;
end $$;

-- Activity log (append-only) ----------------------------------------------------------------------
create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  actor_email text,
  actor_role text not null,
  action text not null,
  inputs jsonb not null default '{}'::jsonb,
  summary text,
  created_at timestamptz not null default now()
);
create index if not exists activity_log_created_idx on public.activity_log (created_at desc);
alter table public.activity_log enable row level security;
grant select on public.activity_log to authenticated;
grant all on public.activity_log to service_role;
drop policy if exists "Decision owners read log" on public.activity_log;
create policy "Decision owners read log" on public.activity_log for select to authenticated
  using ((select public.is_decision_owner((select auth.uid()))));

create or replace function public.activity_log_immutable() returns trigger language plpgsql set search_path = public as $$
begin raise exception 'activity_log rows cannot be changed or deleted'; end $$;
drop trigger if exists activity_log_no_change on public.activity_log;
drop trigger if exists activity_log_no_truncate on public.activity_log;
create trigger activity_log_no_change before update or delete on public.activity_log
  for each row execute function public.activity_log_immutable();
create trigger activity_log_no_truncate before truncate on public.activity_log
  for each statement execute function public.activity_log_immutable();

-- Internal writer: who did it comes from the session, never from the caller. Text that may hold
-- personal details is scrubbed.
create or replace function public._log(_action text, _inputs jsonb, _summary text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); em text; rl text := 'visitor'; clean jsonb := '{}'::jsonb; k text; v jsonb;
begin
  if uid is not null then
    select email into em from auth.users where id = uid;
    select case when bool_or(role::text = 'decision_owner') then 'decision_owner'
                when bool_or(role::text = 'staff') then 'staff'
                when bool_or(role::text = 'customer') then 'customer' else 'signed in' end
      into rl from public.user_roles where user_id = uid;
    rl := coalesce(rl, 'signed in');
  end if;
  if jsonb_typeof(_inputs) = 'object' and length(_inputs::text) <= 4000 then
    for k, v in select key, value from jsonb_each(_inputs) loop
      if jsonb_typeof(v) = 'string' and k in ('question', 'reply', 'why', 'summary', 'request') then
        clean := clean || jsonb_build_object(k, public.scrub_pii(v #>> '{}'));
      else
        clean := clean || jsonb_build_object(k, v);
      end if;
    end loop;
  else
    clean := '{"note":"inputs removed"}'::jsonb;
  end if;
  insert into public.activity_log (actor_email, actor_role, action, inputs, summary)
  values (em, rl, left(_action, 50), clean, left(public.scrub_pii(coalesce(_summary, '')), 500));
end $$;
revoke execute on function public._log(text, jsonb, text) from public, anon, authenticated;

-- What the browser may log: chat questions (anyone); opening a result, filters and AI drafts (staff only).
create or replace function public.log_activity(_action text, _inputs jsonb, _summary text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if _action not in ('chat_question', 'open_result', 'filter', 'ai_draft_request') then raise exception 'unknown action'; end if;
  if _action in ('open_result', 'filter', 'ai_draft_request') and not public.is_staff(auth.uid()) then raise exception 'not allowed'; end if;
  perform public._log(_action, _inputs, _summary);
end $$;
revoke execute on function public.log_activity(text, jsonb, text) from public;
grant execute on function public.log_activity(text, jsonb, text) to anon, authenticated;

create or replace function public.log_precheck_result() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public._log('precheck_result',
    jsonb_build_object('business_name', new.business_name, 'country', new.country, 'industry', new.industry,
                       'account', new.account, 'language', new.language),
    new.outcome || coalesce(' – ' || new.who_decides, '') || coalesce(': ' || new.reason, ''));
  return new;
end $$;
revoke execute on function public.log_precheck_result() from public, anon, authenticated;
drop trigger if exists precheck_results_log on public.precheck_results;
create trigger precheck_results_log after insert on public.precheck_results
  for each row execute function public.log_precheck_result();

create or replace function public.log_ticket_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    perform public._log('ticket_status', jsonb_build_object('ticket', new.id, 'from', old.status, 'to', new.status),
      'Ticket #' || new.id || ' status ' || new.status);
  end if;
  if new.reply is distinct from old.reply then
    perform public._log('ticket_reply', jsonb_build_object('ticket', new.id, 'reply', new.reply),
      'Reply saved on ticket #' || new.id);
  end if;
  return new;
end $$;
revoke execute on function public.log_ticket_change() from public, anon, authenticated;
drop trigger if exists tickets_log on public.tickets;
create trigger tickets_log after update on public.tickets for each row execute function public.log_ticket_change();

-- Tickets are still opened only through this function; a signed-in customer's ticket is linked to them.
create or replace function public.create_ticket(_question text, _language text, _app_answer text, _app_source text,
  _handover_reason text, _who_decides text, _customer_name text, _customer_email text)
returns bigint language plpgsql security definer set search_path = public as $$
declare new_id bigint; n text := trim(coalesce(_customer_name, '')); e text := lower(trim(coalesce(_customer_email, ''))); owner uuid := null;
begin
  if coalesce(length(trim(_question)), 0) = 0 then raise exception 'question required'; end if;
  if length(n) = 0 or length(n) > 100 then raise exception 'invalid name'; end if;
  if length(e) > 200 or e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'invalid email'; end if;
  if _language not in ('en', 'ar') then raise exception 'invalid language'; end if;
  if auth.uid() is not null and exists (select 1 from public.user_roles where user_id = auth.uid() and role::text = 'customer') then
    owner := auth.uid();
  end if;
  insert into public.tickets (user_id, question, language, app_answer, app_source, handover_reason, who_decides, customer_name, customer_email)
  values (owner, left(trim(_question), 1000), _language, left(_app_answer, 2000), left(_app_source, 300),
          left(_handover_reason, 300), left(_who_decides, 100), n, e)
  returning id into new_id;
  perform public._log('ask_person',
    jsonb_build_object('question', left(trim(_question), 1000), 'language', _language, 'who_decides', _who_decides, 'why', _handover_reason),
    'Ticket #' || new_id || ' opened for ' || coalesce(nullif(_who_decides, ''), 'a person'));
  return new_id;
end $$;
revoke all on function public.create_ticket(text, text, text, text, text, text, text, text) from public;
grant execute on function public.create_ticket(text, text, text, text, text, text, text, text) to anon, authenticated;

-- Compliance decisions ------------------------------------------------------------------------------
create table if not exists public.compliance_decisions (
  id uuid primary key default gen_random_uuid(),
  precheck_result_id uuid not null references public.precheck_results(id),
  decision text not null check (decision in ('Accept', 'Refuse')),
  decided_by uuid not null references auth.users(id),
  decided_by_email text not null,
  created_at timestamptz not null default now()
);
create index if not exists compliance_decisions_result_idx on public.compliance_decisions (precheck_result_id, created_at desc);
alter table public.compliance_decisions enable row level security;
grant select on public.compliance_decisions to authenticated;
grant all on public.compliance_decisions to service_role;
drop policy if exists "Staff read decisions" on public.compliance_decisions;
create policy "Staff read decisions" on public.compliance_decisions for select to authenticated
  using ((select public.is_staff((select auth.uid()))));

create or replace function public.record_decision(_result_id uuid, _decision text) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); em text; new_id uuid;
begin
  if uid is null or not public.is_decision_owner(uid) then raise exception 'not allowed'; end if;
  if _decision not in ('Accept', 'Refuse') then raise exception 'invalid decision'; end if;
  if not exists (select 1 from public.precheck_results where id = _result_id) then raise exception 'unknown result'; end if;
  select email into em from auth.users where id = uid;
  insert into public.compliance_decisions (precheck_result_id, decision, decided_by, decided_by_email)
  values (_result_id, _decision, uid, em) returning id into new_id;
  perform public._log('record_decision', jsonb_build_object('result', _result_id, 'decision', _decision), 'Compliance decision: ' || _decision);
  return new_id;
end $$;
revoke execute on function public.record_decision(uuid, text) from public, anon;
grant execute on function public.record_decision(uuid, text) to authenticated;

-- Giving someone a role (run after adding the user in Authentication > Users, with Auto Confirm):
--   insert into public.user_roles (user_id, role) select id, 'staff'          from auth.users where email = '...';
--   insert into public.user_roles (user_id, role) select id, 'decision_owner' from auth.users where email = '...';
--   insert into public.user_roles (user_id, role) select id, 'customer'       from auth.users where email = '...';
