-- Ghaf Bank: demo-day limits. On campus Wi-Fi the whole room shares one internet address, so the per-address
-- limits go up (tickets 5 -> 50, browser log entries 60 -> 400 an hour). The overall caps for everyone stay as they
-- were (100 tickets and 1,500 log entries an hour), so spam is still bounded. Run once, after migration_4.sql.

create or replace function public.create_ticket(_question text, _language text, _app_answer text, _app_source text,
  _handover_reason text, _who_decides text, _customer_name text, _customer_email text)
returns bigint language plpgsql security definer set search_path = public as $$
declare new_id bigint; n text := trim(coalesce(_customer_name, '')); e text := lower(trim(coalesce(_customer_email, ''))); owner uuid := null;
begin
  if coalesce(length(trim(_question)), 0) = 0 then raise exception 'question required'; end if;
  if length(n) = 0 or length(n) > 100 then raise exception 'invalid name'; end if;
  if length(e) > 200 or e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'invalid email'; end if;
  if _language not in ('en', 'ar') then raise exception 'invalid language'; end if;
  perform public._rate_hit('ticket', public._client_ip(), 50, 100);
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

create or replace function public.log_activity(_action text, _inputs jsonb, _summary text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if _action not in ('chat_question', 'open_result', 'filter', 'ai_draft_request') then raise exception 'unknown action'; end if;
  if _action in ('open_result', 'filter', 'ai_draft_request') and not public.is_staff(auth.uid()) then raise exception 'not allowed'; end if;
  perform public._rate_hit('log', public._client_ip(), 400, 1500);
  perform public._log(_action, _inputs, _summary);
end $$;
revoke execute on function public.log_activity(text, jsonb, text) from public;
grant execute on function public.log_activity(text, jsonb, text) to anon, authenticated;
