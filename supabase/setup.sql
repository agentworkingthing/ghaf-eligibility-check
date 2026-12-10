-- Ghaf Bank eligibility pre-check: database for staff login, saved results and tickets.
-- Run once in a NEW, empty Supabase project: Dashboard > SQL Editor > New query > paste > Run.
-- Adapted from the Lovable project's migrations 0001-0003. No AI, no eligibility rules here:
-- the rule tables stay in the website (data.js). This file only stores what visitors send.
--
-- Who can do what (row level security):
--   visitors (anon key)  : add a pre-check result, open a ticket. They can never read anything back.
--   staff (officer role) : read results and tickets, change a ticket's status and reply.
--   nobody else          : no access.

-- Roles ---------------------------------------------------------------------------------------
create type public.app_role as enum ('officer');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
alter table public.user_roles enable row level security;
grant select on public.user_roles to authenticated;
create policy "Users read own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

create function public.has_role(_user uuid, _role public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;

-- Pre-check results (no names, no e-mail: only what the check used and what it decided) -------
create table public.precheck_results (
  id uuid primary key default gen_random_uuid(),
  country text check (char_length(country) <= 2),
  industry text check (char_length(industry) <= 200),
  account text check (char_length(account) <= 200),
  outcome text not null check (outcome in ('Looks complete','Needs attention','With a person')),
  who_decides text check (char_length(who_decides) <= 100),
  reason text check (char_length(reason) <= 500),
  language text not null check (language in ('en','ar')),
  created_at timestamptz not null default now()
);
create index precheck_results_created_idx on public.precheck_results (created_at desc);
alter table public.precheck_results enable row level security;
grant insert on public.precheck_results to anon, authenticated;
grant select on public.precheck_results to authenticated;
create policy "Anyone adds results" on public.precheck_results for insert to anon, authenticated with check (true);
create policy "Officers read results" on public.precheck_results for select to authenticated
  using ((select public.has_role((select auth.uid()), 'officer')));

-- Tickets ("Talk to a person") ----------------------------------------------------------------
create table public.tickets (
  id bigint generated always as identity primary key,
  question text not null check (char_length(question) between 1 and 1000),
  language text not null check (language in ('en','ar')),
  customer_name text not null check (char_length(customer_name) between 1 and 100),
  customer_email text not null check (char_length(customer_email) <= 200),
  app_answer text check (char_length(app_answer) <= 2000),
  app_source text check (char_length(app_source) <= 300),
  handover_reason text check (char_length(handover_reason) <= 300),
  who_decides text check (char_length(who_decides) <= 100),
  status text not null default 'Open' check (status in ('Open','In progress','Resolved')),
  reply text check (char_length(reply) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tickets_created_idx on public.tickets (created_at desc);
alter table public.tickets enable row level security;
grant select, update on public.tickets to authenticated;
create policy "Officers read tickets" on public.tickets for select to authenticated
  using ((select public.has_role((select auth.uid()), 'officer')));
create policy "Officers update tickets" on public.tickets for update to authenticated
  using ((select public.has_role((select auth.uid()), 'officer')))
  with check ((select public.has_role((select auth.uid()), 'officer')));

-- Phone numbers and e-mail addresses typed into the question or reply are blanked.
create function public.scrub_pii(t text) returns text language sql immutable set search_path = public as $$
  select regexp_replace(regexp_replace(t, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[removed]', 'g'),
    '\+?[0-9][0-9 ()-]{6,}[0-9]', '[removed]', 'g')
$$;

-- Staff may change only status and reply; everything the visitor sent stays as sent.
create function public.tickets_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.id := old.id; new.question := old.question; new.language := old.language;
    new.customer_name := old.customer_name; new.customer_email := old.customer_email;
    new.app_answer := old.app_answer; new.app_source := old.app_source;
    new.handover_reason := old.handover_reason; new.who_decides := old.who_decides;
    new.created_at := old.created_at; new.updated_at := now();
  end if;
  new.question := public.scrub_pii(new.question);
  if new.reply is not null then new.reply := public.scrub_pii(new.reply); end if;
  return new;
end $$;
create trigger tickets_guard before insert or update on public.tickets
  for each row execute function public.tickets_guard();

-- Visitors open a ticket only through this function, which checks the name and e-mail and
-- returns only the new ticket number.
create function public.create_ticket(_question text, _language text, _app_answer text, _app_source text,
  _handover_reason text, _who_decides text, _customer_name text, _customer_email text)
returns bigint language plpgsql security definer set search_path = public as $$
declare new_id bigint; n text := trim(coalesce(_customer_name, '')); e text := lower(trim(coalesce(_customer_email, '')));
begin
  if coalesce(length(trim(_question)), 0) = 0 then raise exception 'question required'; end if;
  if length(n) = 0 or length(n) > 100 then raise exception 'invalid name'; end if;
  if length(e) > 200 or e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'invalid email'; end if;
  if _language not in ('en', 'ar') then raise exception 'invalid language'; end if;
  insert into public.tickets (question, language, app_answer, app_source, handover_reason, who_decides, customer_name, customer_email)
  values (left(trim(_question), 1000), _language, left(_app_answer, 2000), left(_app_source, 300),
          left(_handover_reason, 300), left(_who_decides, 100), n, e)
  returning id into new_id;
  return new_id;
end $$;
revoke all on function public.create_ticket(text, text, text, text, text, text, text, text) from public;
grant execute on function public.create_ticket(text, text, text, text, text, text, text, text) to anon, authenticated;

-- After you add a staff user (Authentication > Users > Add user), make them an officer:
--   insert into public.user_roles (user_id, role)
--   select id, 'officer' from auth.users where email = 'STAFF-EMAIL-HERE';
