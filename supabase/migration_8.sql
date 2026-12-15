-- Migration 8: the scrubber also removes UAE mobile numbers written without + or 0 (971501234567, 50 123 4567).
-- Everything else as migration 7: Arabic digits become Western digits, emails and numbers starting with + or 0 are removed,
-- dates, amounts and licence numbers stay. Same rule as scrubPii in supabase/functions/assistant/server.js.
create or replace function public.scrub_pii(t text) returns text language sql immutable set search_path = public as $$
  select regexp_replace(
    regexp_replace(
      translate(t, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'),
      '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[removed]', 'g'),
    '(^|[^0-9A-Za-z+])(?![0-9]{2}[-/.][0-9]{2}[-/.][0-9]{4})((\+|0)[0-9][0-9 ()-]{6,}[0-9]|(971[ -]?)?5[0-9][ -]?[0-9]{3}[ -]?[0-9]{4}(?![0-9]))', '\1[removed]', 'g')
$$;

-- Check (each line should read as shown on the right):
-- select public.scrub_pii('send it by 2026-12-20');                -- send it by 2026-12-20
-- select public.scrub_pii('about 2 000 000 AED a month');          -- about 2 000 000 AED a month
-- select public.scrub_pii('call +971 50 123 4567 or 0501234567');  -- call [removed] or [removed]
-- select public.scrub_pii('ring 971501234567 or 50 123 4567');     -- ring [removed] or [removed]
-- select public.scrub_pii('رقمي ٠٥٠١٢٣٤٥٦٧');                      -- رقمي [removed]
-- select public.scrub_pii('mail a@b.com, licence DMCC-55120');     -- mail [removed], licence DMCC-55120
