-- Migration 9: demo-day limits.
-- 1. Chat questions logged from one address: 1,200 an hour (was 400), so a whole room on one campus Wi-Fi address
--    is still logged. The overall cap stays at 1,500 an hour.
-- 2. gemini_gate: every Gemini call from the Edge Function asks here first, so the free plan is never exceeded.
--    Counted per model, for everyone together: at most _per_min in the last minute and _per_day in the last 24 hours.
--    Returns false (no call) when either is used up. Service role only.

create or replace function public.log_activity(_action text, _inputs jsonb, _summary text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if _action not in ('chat_question', 'open_result', 'filter', 'ai_draft_request') then raise exception 'unknown action'; end if;
  if _action in ('open_result', 'filter', 'ai_draft_request') and not public.is_staff(auth.uid()) then raise exception 'not allowed'; end if;
  perform public._rate_hit('log', public._client_ip(), 1200, 1500);
  perform public._log(_action, _inputs, _summary);
end $$;
revoke execute on function public.log_activity(text, jsonb, text) from public;
grant execute on function public.log_activity(text, jsonb, text) to anon, authenticated;

create or replace function public.gemini_gate(_model text, _per_min int, _per_day int) returns boolean
language plpgsql security definer set search_path = public as $$
declare b text := 'gemini:' || left(_model, 12); n_min int; n_day int;
begin
  -- One caller at a time per model, so two requests at the same moment cannot both take the last place.
  perform pg_advisory_xact_lock(hashtext(b));
  select count(*) filter (where at > now() - interval '1 minute'), count(*)
    into n_min, n_day from public.rate_hits where bucket = b and at > now() - interval '1 day';
  if n_min >= _per_min or n_day >= _per_day then return false; end if;
  insert into public.rate_hits (bucket, ip) values (b, 'all');
  return true;
end $$;
revoke all on function public.gemini_gate(text, int, int) from public, anon, authenticated;
grant execute on function public.gemini_gate(text, int, int) to service_role;

-- Check: Gemini calls counted in the last 24 hours, per model.
-- select bucket, count(*) from public.rate_hits where bucket like 'gemini:%' and at > now() - interval '1 day' group by bucket;
