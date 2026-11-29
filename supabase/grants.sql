-- Newer Supabase projects don't expose new tables to the website automatically.
-- These lines let visitors use the tables. The row rules in schema.sql still decide
-- what each visitor can see or change.
grant usage on schema public to anon, authenticated;
grant select on public.doodles, public.guestbook to anon, authenticated;
grant insert, update on public.doodles to authenticated;
grant insert on public.guestbook to authenticated;
grant select, insert on public.letters to authenticated;
grant usage, select on all sequences in schema public to authenticated;
