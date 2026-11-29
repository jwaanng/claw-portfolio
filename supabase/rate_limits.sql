-- Rate limits and tighter rules. Run once in Supabase > SQL Editor (safe to run again).
--
-- Every visitor gets their own anonymous account, so per-visitor limits alone can't stop a flood
-- from someone making lots of accounts. These add limits across everyone, and make sure the
-- times on each row come from the database instead of the visitor.

-- 1. Visitors may only fill in the columns they're meant to. Times are set by the database,
--    so nobody can backdate a note to get around the "10 a day" rule or pin one to the top.
revoke insert, update on public.doodles from authenticated;
grant insert (owner, strokes), update (owner, strokes) on public.doodles to authenticated;
revoke insert on public.guestbook from authenticated;
grant insert (msg, name, kind, color) on public.guestbook to authenticated;
revoke insert on public.letters from authenticated;
grant insert (name, email, message) on public.letters to authenticated;

-- 2. Doodles: a creation time (to count new walls), a cap on strokes per visitor,
--    and saves no faster than once a second per visitor.
alter table public.doodles add column if not exists created_at timestamptz not null default now();
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'strokes_not_too_many') then
    alter table public.doodles add constraint strokes_not_too_many check (jsonb_array_length(strokes) <= 300);
  end if;
end $$;

create or replace function public.doodles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_at := now();
    -- at most 40 brand-new walls every 10 minutes, across everyone
    -- (a save from someone who already has a wall also passes through here first, so skip them)
    if not exists (select 1 from public.doodles where owner = new.owner)
       and (select count(*) from public.doodles where created_at > now() - interval '10 minutes') >= 40 then
      raise exception 'doodle wall is busy, slow down';
    end if;
  else
    new.created_at := old.created_at;
    if old.updated_at > now() - interval '1 second' then
      raise exception 'slow down: saving doodles too fast';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists doodles_guard on public.doodles;
create trigger doodles_guard before insert or update on public.doodles
  for each row execute function public.doodles_guard();

-- 3. Guest book: at most 60 new notes every 10 minutes, across everyone
--    (on top of the 10-a-day limit per visitor in schema.sql).
create or replace function public.guestbook_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  if (select count(*) from public.guestbook where created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'guest book is busy, try again soon';
  end if;
  return new;
end $$;
drop trigger if exists guestbook_guard on public.guestbook;
create trigger guestbook_guard before insert on public.guestbook
  for each row execute function public.guestbook_guard();

-- 4. Letters: at most 20 an hour, across everyone (on top of 5 a day per visitor).
create or replace function public.letters_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  if (select count(*) from public.letters where created_at > now() - interval '1 hour') >= 20 then
    raise exception 'letters are busy, try again soon';
  end if;
  return new;
end $$;
drop trigger if exists letters_guard on public.letters;
create trigger letters_guard before insert on public.letters
  for each row execute function public.letters_guard();

-- These are only for the triggers above; nobody should be able to call them directly.
revoke execute on function public.doodles_guard(), public.guestbook_guard(), public.letters_guard() from public, anon, authenticated;
