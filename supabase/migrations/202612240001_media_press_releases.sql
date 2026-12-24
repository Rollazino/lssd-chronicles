create table if not exists public.media_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role text not null default 'contributor' check (role in ('admin', 'contributor')),
  created_at timestamptz not null default now()
);

create table if not exists public.media_press_releases (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 180),
  date date not null default current_date,
  category text not null check (char_length(category) between 1 and 100),
  excerpt text not null check (char_length(excerpt) between 1 and 600),
  content text not null check (char_length(content) between 1 and 30000),
  author text not null check (char_length(author) between 1 and 120),
  status text not null default 'draft' check (status in ('draft', 'pending', 'published', 'rejected')),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists media_press_releases_status_date_idx
  on public.media_press_releases (status, date desc);

create or replace function public.is_media_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.media_profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_media_admin() from public, anon;
grant execute on function public.is_media_admin() to authenticated;

create or replace function public.set_media_press_release_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_media_press_release_updated_at on public.media_press_releases;
create trigger set_media_press_release_updated_at
  before update on public.media_press_releases
  for each row execute procedure public.set_media_press_release_updated_at();

create or replace function public.create_media_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.media_profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists create_media_profile_on_signup on auth.users;
create trigger create_media_profile_on_signup
  after insert on auth.users
  for each row execute procedure public.create_media_profile();

alter table public.media_profiles enable row level security;
alter table public.media_press_releases enable row level security;

drop policy if exists "Users can read their media profile" on public.media_profiles;
create policy "Users can read their media profile"
  on public.media_profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_media_admin()));

drop policy if exists "Published press releases are public" on public.media_press_releases;
create policy "Published press releases are public"
  on public.media_press_releases for select to anon, authenticated
  using (status = 'published');

drop policy if exists "Authors and admins can read unpublished releases" on public.media_press_releases;
create policy "Authors and admins can read unpublished releases"
  on public.media_press_releases for select to authenticated
  using (created_by = (select auth.uid()) or (select public.is_media_admin()));

drop policy if exists "Contributors can create their own drafts" on public.media_press_releases;
create policy "Contributors can create their own drafts"
  on public.media_press_releases for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and status in ('draft', 'pending')
    and exists (
      select 1 from public.media_profiles
      where id = (select auth.uid())
        and role in ('admin', 'contributor')
    )
  );

drop policy if exists "Authors can edit their own unpublished releases" on public.media_press_releases;
create policy "Authors can edit their own unpublished releases"
  on public.media_press_releases for update to authenticated
  using (
    (select public.is_media_admin())
    or (
      created_by = (select auth.uid())
      and status in ('draft', 'pending', 'rejected')
    )
  )
  with check (
    (select public.is_media_admin())
    or (
      created_by = (select auth.uid())
      and status in ('draft', 'pending')
    )
  );

drop policy if exists "Admins can delete press releases" on public.media_press_releases;
create policy "Admins can delete press releases"
  on public.media_press_releases for delete to authenticated
  using ((select public.is_media_admin()));

grant select on public.media_profiles to authenticated;
grant select on public.media_press_releases to anon, authenticated;
grant insert, update, delete on public.media_press_releases to authenticated;

-- After creating the first account in Supabase Auth, promote it with:
-- update public.media_profiles set role = 'admin' where email = 'admin@example.com';
