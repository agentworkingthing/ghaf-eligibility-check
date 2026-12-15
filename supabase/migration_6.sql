-- Ghaf Bank: saved AI wordings. Each chat answer that Gemini reworded and that passed every strict check is kept,
-- keyed by a hash of (language + the rule answer). Asking the same thing again reuses it: no new Gemini request,
-- which matters on the free plan (Gemini 3.1 Flash Lite allows 500 requests a day).
-- Only the Edge Function (service role) reads or writes it. No personal data: the key is the rule answer, not the question.
-- Run once, after migration_5.sql.

create table if not exists public.ai_wordings (
  key text primary key,
  lang text not null check (lang in ('en', 'ar')),
  text text not null check (char_length(text) <= 2000),
  model text,
  created_at timestamptz not null default now()
);
alter table public.ai_wordings enable row level security;
revoke all on public.ai_wordings from anon, authenticated;
grant all on public.ai_wordings to service_role;
