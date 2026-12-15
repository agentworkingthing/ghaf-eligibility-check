-- Ghaf Bank: rate limits in the database (review findings: unlimited tickets and log entries, weak in-memory limit).
-- Every public action is counted in a private table, per visitor IP and in total, over a rolling hour.
-- The IP is Cloudflare's CF-Connecting-IP, which a caller cannot fake (a forged one is refused by Cloudflare);
-- the first X-Forwarded-For address can be faked, so it is never used. The total caps hold even if an IP changes,
-- so spam stays bounded. Limits are generous for real use and small enough to keep the log readable.
-- Run once, after migration_3.sql.

drop function if exists public.tmp_ip_headers();

create table if not exists public.rate_hits (
  bucket text not null,
  ip text not null,
  at timestamptz not null default now()
);
create index if not exists rate_hits_bucket_at on public.rate_hits (bucket, at desc);
create index if not exists rate_hits_bucket_ip_at on public.rate_hits (bucket, ip, at desc);
alter table public.rate_hits enable row level security;   -- no policies and no grants: only definer functions touch it
revoke all on public.rate_hits from anon, authenticated;

-- Counts one hit and refuses it if this IP or everyone together went over the cap in the last hour.
create or replace function public._rate_hit(_bucket text, _ip text, _per_ip int, _global int) returns void
language plpgsql security definer set search_path = public as $$
declare n_ip int; n_all int; who text := coalesce(nullif(trim(_ip), ''), 'unknown');
begin
  select count(*) into n_all from public.rate_hits where bucket = _bucket and at > now() - interval '1 hour';
  if n_all >= _global then raise exception 'rate_limited'; end if;
  select count(*) into n_ip from public.rate_hits where bucket = _bucket and ip = who and at > now() - interval '1 hour';
  if n_ip >= _per_ip then raise exception 'rate_limited'; end if;
  insert into public.rate_hits (bucket, ip) values (_bucket, who);
  if random() < 0.02 then delete from public.rate_hits where at < now() - interval '1 day'; end if;
end $$;
revoke all on function public._rate_hit(text, text, int, int) from public, anon, authenticated;

-- The caller's IP as Cloudflare saw it.
create or replace function public._client_ip() returns text
language sql stable set search_path = public as $$
  select coalesce(current_setting('request.headers', true)::jsonb->>'cf-connecting-ip', 'unknown')
$$;
revoke all on function public._client_ip() from public, anon, authenticated;

-- For the Edge Function (service role only): it passes the visitor's CF-Connecting-IP itself.
create or replace function public.rate_check(_bucket text, _ip text, _per_ip int, _global int) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  perform public._rate_hit('fn:' || left(_bucket, 20), left(_ip, 64), _per_ip, _global);
  return true;
end $$;
revoke all on function public.rate_check(text, text, int, int) from public, anon, authenticated;
grant execute on function public.rate_check(text, text, int, int) to service_role;

-- Tickets: 5 an hour per visitor, 100 an hour in total.
create or replace function public.create_ticket(_question text, _language text, _app_answer text, _app_source text,
  _handover_reason text, _who_decides text, _customer_name text, _customer_email text)
returns bigint language plpgsql security definer set search_path = public as $$
declare new_id bigint; n text := trim(coalesce(_customer_name, '')); e text := lower(trim(coalesce(_customer_email, ''))); owner uuid := null;
begin
  if coalesce(length(trim(_question)), 0) = 0 then raise exception 'question required'; end if;
  if length(n) = 0 or length(n) > 100 then raise exception 'invalid name'; end if;
  if length(e) > 200 or e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'invalid email'; end if;
  if _language not in ('en', 'ar') then raise exception 'invalid language'; end if;
  perform public._rate_hit('ticket', public._client_ip(), 5, 100);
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

-- Log entries from the browser: 60 an hour per visitor, 1500 an hour in total.
create or replace function public.log_activity(_action text, _inputs jsonb, _summary text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if _action not in ('chat_question', 'open_result', 'filter', 'ai_draft_request') then raise exception 'unknown action'; end if;
  if _action in ('open_result', 'filter', 'ai_draft_request') and not public.is_staff(auth.uid()) then raise exception 'not allowed'; end if;
  perform public._rate_hit('log', public._client_ip(), 60, 1500);
  perform public._log(_action, _inputs, _summary);
end $$;
revoke execute on function public.log_activity(text, jsonb, text) from public;
grant execute on function public.log_activity(text, jsonb, text) to anon, authenticated;

-- Decisions and the AI switch: the demo logins are public, so these are capped too.
create or replace function public.record_decision(_result_id uuid, _decision text) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); em text; new_id uuid;
begin
  if uid is null or not public.is_decision_owner(uid) then raise exception 'not allowed'; end if;
  if _decision not in ('Accept', 'Refuse') then raise exception 'invalid decision'; end if;
  if not exists (select 1 from public.precheck_results where id = _result_id) then raise exception 'unknown result'; end if;
  perform public._rate_hit('decision', public._client_ip(), 60, 300);
  select email into em from auth.users where id = uid;
  insert into public.compliance_decisions (precheck_result_id, decision, decided_by, decided_by_email)
  values (_result_id, _decision, uid, em) returning id into new_id;
  perform public._log('record_decision', jsonb_build_object('result', _result_id, 'decision', _decision), 'Compliance decision: ' || _decision);
  return new_id;
end $$;
revoke execute on function public.record_decision(uuid, text) from public, anon;
grant execute on function public.record_decision(uuid, text) to authenticated;

create or replace function public.set_ai_enabled(_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); em text;
begin
  if uid is null or not public.is_decision_owner(uid) then raise exception 'not allowed'; end if;
  perform public._rate_hit('ai_switch', public._client_ip(), 20, 60);
  select email into em from auth.users where id = uid;
  update public.app_settings set ai_enabled = _on, updated_by_email = em, updated_at = now() where id = 1;
  perform public._log('ai_switch', jsonb_build_object('ai_enabled', _on), case when _on then 'AI switched on' else 'AI switched off' end);
  return _on;
end $$;
revoke all on function public.set_ai_enabled(boolean) from public, anon;
grant execute on function public.set_ai_enabled(boolean) to authenticated;

-- Ticket changes by staff (status, reply): 120 an hour per visitor, 600 in total.
create or replace function public.tickets_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    perform public._rate_hit('ticket_update', public._client_ip(), 120, 600);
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
revoke execute on function public.tickets_guard() from public, anon, authenticated;
