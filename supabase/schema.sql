
-- 1. Shared crayon wall: one row per visitor with all of their strokes.
create table if not exists public.doodles (
  owner uuid primary key default auth.uid() references auth.users on delete cascade,
  strokes jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint strokes_is_list check (jsonb_typeof(strokes) = 'array'),
  constraint strokes_not_huge check (pg_column_size(strokes) < 200000)
);
alter table public.doodles enable row level security;
create policy "anyone can see the wall" on public.doodles for select using (true);
create policy "add your own doodles" on public.doodles for insert to authenticated with check (owner = auth.uid());
create policy "change only your own doodles" on public.doodles for update to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

-- 2. Guest book: every note becomes a creature.
create table if not exists public.guestbook (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  msg text not null check (char_length(btrim(msg)) between 1 and 30),
  name text not null check (char_length(btrim(name)) between 1 and 20),
  kind smallint not null check (kind between 0 and 7),
  color smallint not null check (color between 0 and 7),
  created_at timestamptz not null default now()
);
alter table public.guestbook enable row level security;
create policy "anyone can meet the creatures" on public.guestbook for select using (true);
-- at most 10 notes per visitor per day, so nobody can flood it
create policy "add your own note" on public.guestbook for insert to authenticated with check (
  owner = auth.uid()
  and (select count(*) from public.guestbook g where g.owner = auth.uid() and g.created_at > now() - interval '1 day') < 10
);
-- To remove a note, delete its row in Table Editor > guestbook. It disappears for everyone.

-- 3. Letters: visitors can send, nobody but you (in the dashboard) can read.
create table if not exists public.letters (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  email text not null check (char_length(email) <= 200 and email ~ '^\S+@\S+\.\S+$'),
  message text not null check (char_length(btrim(message)) between 1 and 4000),
  created_at timestamptz not null default now()
);
alter table public.letters enable row level security;
create policy "see only your own letters" on public.letters for select to authenticated using (owner = auth.uid());
create policy "send a letter" on public.letters for insert to authenticated with check (
  owner = auth.uid()
  and (select count(*) from public.letters l where l.owner = auth.uid() and l.created_at > now() - interval '1 day') < 5
);

-- Newer Supabase projects don't expose new tables to the website automatically.
-- These lines let visitors use the tables. The row rules in schema.sql still decide
-- what each visitor can see or change.
grant usage on schema public to anon, authenticated;
grant select on public.doodles, public.guestbook to anon, authenticated;
grant insert, update on public.doodles to authenticated;
grant insert on public.guestbook to authenticated;
grant select, insert on public.letters to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Rate limits, column rules and server-set times live in rate_limits.sql: run it after this file.

-- Live updates for the wall and the guest book.
alter publication supabase_realtime add table public.doodles, public.guestbook;
