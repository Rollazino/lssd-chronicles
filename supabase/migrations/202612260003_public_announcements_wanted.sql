alter table public.media_profiles
  add column if not exists can_manage_wanted boolean not null default false;

create or replace function public.has_web_permission(permission_name text)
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
      and (
        role = 'admin'
        or case permission_name
          when 'media' then can_manage_media
          when 'command' then can_manage_command
          when 'endofwatch' then can_manage_end_of_watch
          when 'wanted' then can_manage_wanted
          else false
        end
      )
  );
$$;

alter table public.media_press_releases
  add column if not exists view_count bigint not null default 0
    check (view_count >= 0),
  add column if not exists published_at timestamptz;

update public.media_press_releases
set published_at = coalesce(updated_at, created_at)
where status = 'published' and published_at is null;

create or replace function public.set_media_press_release_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' then
    if tg_op = 'INSERT' then
      new.published_at = coalesce(new.published_at, now());
    elsif old.status <> 'published' then
      new.published_at = now();
    end if;
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_media_press_release_updated_at on public.media_press_releases;
create trigger set_media_press_release_updated_at
  before insert or update on public.media_press_releases
  for each row execute procedure public.set_media_press_release_updated_at();

create table if not exists public.wanted_cases (
  id uuid primary key default gen_random_uuid(),
  case_type text not null check (case_type in ('wanted', 'missing')),
  case_number text not null check (char_length(case_number) between 1 and 40),
  person_name text not null check (char_length(person_name) between 1 and 120),
  age integer check (age is null or age between 0 and 120),
  summary text not null check (char_length(summary) between 1 and 600),
  physical_description text not null default '' check (char_length(physical_description) <= 3000),
  last_seen_location text not null default '' check (char_length(last_seen_location) <= 300),
  last_seen_date date,
  contact_information text not null check (char_length(contact_information) between 1 and 500),
  photo_url text not null default '' check (char_length(photo_url) <= 2000),
  status text not null default 'draft' check (status in ('draft', 'pending', 'published', 'resolved')),
  expires_on date,
  view_count bigint not null default 0 check (view_count >= 0),
  published_at timestamptz,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists wanted_cases_status_created_at_idx
  on public.wanted_cases (status, created_at desc);

alter table public.wanted_cases enable row level security;

drop policy if exists "Active wanted cases are public" on public.wanted_cases;
create policy "Active wanted cases are public"
  on public.wanted_cases for select to anon, authenticated
  using (status = 'published' and (expires_on is null or expires_on >= current_date));

drop policy if exists "Editors can read their unpublished wanted cases" on public.wanted_cases;
create policy "Editors can read their unpublished wanted cases"
  on public.wanted_cases for select to authenticated
  using (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('wanted'))
      and created_by = (select auth.uid())
    )
  );

drop policy if exists "Wanted editors can submit cases" on public.wanted_cases;
create policy "Wanted editors can submit cases"
  on public.wanted_cases for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select public.has_web_permission('wanted'))
    and (
      status in ('draft', 'pending')
      or (status = 'published' and (select public.is_media_admin()))
    )
  );

drop policy if exists "Wanted editors can update their submissions" on public.wanted_cases;
create policy "Wanted editors can update their submissions"
  on public.wanted_cases for update to authenticated
  using (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('wanted'))
      and created_by = (select auth.uid())
      and status in ('draft', 'pending')
    )
  )
  with check (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('wanted'))
      and created_by = (select auth.uid())
      and status in ('draft', 'pending')
    )
  );

drop policy if exists "Wanted editors can delete their unpublished cases" on public.wanted_cases;
create policy "Wanted editors can delete their unpublished cases"
  on public.wanted_cases for delete to authenticated
  using (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('wanted'))
      and created_by = (select auth.uid())
      and status in ('draft', 'pending')
    )
  );

revoke select on public.wanted_cases from anon;
grant select on public.wanted_cases to authenticated;
grant insert, update, delete on public.wanted_cases to authenticated;

drop view if exists public.public_wanted_cases;
create or replace view public.public_wanted_cases
with (security_barrier = true)
as
select
  id,
  case_type,
  case_number,
  person_name,
  age,
  summary,
  physical_description,
  last_seen_location,
  last_seen_date,
  contact_information,
  photo_url,
  status,
  expires_on,
  view_count,
  published_at,
  created_at
from public.wanted_cases
where status = 'published'
  and (expires_on is null or expires_on >= current_date);

grant select on public.public_wanted_cases to anon, authenticated;

create or replace function public.set_wanted_case_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' then
    if tg_op = 'INSERT' then
      new.published_at = coalesce(new.published_at, now());
    elsif old.status <> 'published' then
      new.published_at = now();
    end if;
  end if;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_wanted_case_updated_at on public.wanted_cases;
create trigger set_wanted_case_updated_at
  before insert or update on public.wanted_cases
  for each row execute procedure public.set_wanted_case_updated_at();

create or replace function public.record_public_content_view(content_type text, content_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if content_type = 'article' then
    update public.media_press_releases
    set view_count = view_count + 1
    where id = content_id and status = 'published';
  elsif content_type = 'wanted' then
    update public.wanted_cases
    set view_count = view_count + 1
    where id = content_id
      and status = 'published'
      and (expires_on is null or expires_on >= current_date);
  else
    raise exception 'Unsupported public content type'
      using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.record_public_content_view(text, uuid) from public;
grant execute on function public.record_public_content_view(text, uuid) to anon, authenticated;
