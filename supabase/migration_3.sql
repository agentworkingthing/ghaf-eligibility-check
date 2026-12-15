-- Ghaf Bank: the AI off switch (Session 8 guardrails, "Around the AI: caps and an off switch").
-- One row of settings. Anyone may read whether the AI is on (the website and the Edge Function need to know);
-- only a decision owner can change it, through set_ai_enabled(), and every change is written to the activity log.
-- With the AI off, the site still answers from the rule tables; only Gemini's wording and drafts stop.
-- Run once, after migration_2.sql.

create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  ai_enabled boolean not null default true,
  updated_by_email text,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;
alter table public.app_settings enable row level security;
grant select on public.app_settings to anon, authenticated;
grant all on public.app_settings to service_role;
drop policy if exists "Anyone reads settings" on public.app_settings;
create policy "Anyone reads settings" on public.app_settings for select to anon, authenticated using (true);

create or replace function public.set_ai_enabled(_on boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); em text;
begin
  if uid is null or not public.is_decision_owner(uid) then raise exception 'not allowed'; end if;
  select email into em from auth.users where id = uid;
  update public.app_settings set ai_enabled = _on, updated_by_email = em, updated_at = now() where id = 1;
  perform public._log('ai_switch', jsonb_build_object('ai_enabled', _on), case when _on then 'AI switched on' else 'AI switched off' end);
  return _on;
end $$;
revoke all on function public.set_ai_enabled(boolean) from public, anon;
grant execute on function public.set_ai_enabled(boolean) to authenticated;
