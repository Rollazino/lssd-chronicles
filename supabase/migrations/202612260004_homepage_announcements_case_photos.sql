alter table public.media_profiles
  add column if not exists can_manage_announcements boolean not null default false;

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
          when 'announcements' then can_manage_announcements
          else false
        end
      )
  );
$$;

create table if not exists public.home_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 180),
  date date not null default current_date,
  excerpt text not null check (char_length(excerpt) between 1 and 600),
  content text not null check (char_length(content) between 1 and 30000),
  author text not null check (char_length(author) between 1 and 120),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  image_paths text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'pending', 'published', 'rejected')),
  view_count bigint not null default 0 check (view_count >= 0),
  published_at timestamptz,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.home_announcements enable row level security;
drop policy if exists "Published home announcements are public" on public.home_announcements;
drop policy if exists "Announcement editors can read their own submissions" on public.home_announcements;
drop policy if exists "Announcement editors can submit announcements" on public.home_announcements;
drop policy if exists "Announcement editors can update their submissions" on public.home_announcements;
drop policy if exists "Announcement admins can delete announcements" on public.home_announcements;

create policy "Published home announcements are public"
  on public.home_announcements for select to authenticated
  using (status = 'published');

create policy "Announcement editors can read their own submissions"
  on public.home_announcements for select to authenticated
  using (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('announcements'))
      and created_by = (select auth.uid())
    )
  );

create policy "Announcement editors can submit announcements"
  on public.home_announcements for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select public.has_web_permission('announcements'))
    and (
      status in ('draft', 'pending')
      or (status = 'published' and (select public.is_media_admin()))
    )
  );

create policy "Announcement editors can update their submissions"
  on public.home_announcements for update to authenticated
  using (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('announcements'))
      and created_by = (select auth.uid())
      and status in ('draft', 'pending', 'rejected')
    )
  )
  with check (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('announcements'))
      and created_by = (select auth.uid())
      and status in ('draft', 'pending')
    )
  );

create policy "Announcement admins can delete announcements"
  on public.home_announcements for delete to authenticated
  using ((select public.is_media_admin()));

revoke select on public.home_announcements from anon;
grant select on public.home_announcements to authenticated;
grant insert, update, delete on public.home_announcements to authenticated;

create or replace function public.set_home_announcement_updated_at()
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

drop trigger if exists set_home_announcement_updated_at on public.home_announcements;
create trigger set_home_announcement_updated_at
  before insert or update on public.home_announcements
  for each row execute procedure public.set_home_announcement_updated_at();

drop view if exists public.public_home_announcements;
create or replace view public.public_home_announcements
with (security_barrier = true)
as
select id, title, date, excerpt, content, author, priority, image_paths, status,
       view_count, published_at, created_at
from public.home_announcements
where status = 'published';

grant select on public.public_home_announcements to anon, authenticated;

alter table public.wanted_cases
  add column if not exists aliases text not null default '',
  add column if not exists reward text not null default '',
  add column if not exists build text not null default '',
  add column if not exists origin text not null default '',
  add column if not exists height_weight text not null default '',
  add column if not exists hair_eyes text not null default '',
  add column if not exists charges text[] not null default '{}',
  add column if not exists photo_paths text[] not null default '{}';

alter table public.wanted_cases
  drop constraint if exists wanted_cases_photo_paths_limit;
alter table public.wanted_cases
  add constraint wanted_cases_photo_paths_limit check (cardinality(photo_paths) <= 8);

drop view if exists public.public_wanted_cases;
create or replace view public.public_wanted_cases
with (security_barrier = true)
as
select
  id, case_type, case_number, person_name, age, summary, physical_description,
  last_seen_location, last_seen_date, contact_information, photo_url, status,
  expires_on, view_count, published_at, created_at, aliases, reward, build,
  origin, height_weight, hair_eyes, charges, photo_paths
from public.wanted_cases
where status = 'published'
  and (expires_on is null or expires_on >= current_date);

grant select on public.public_wanted_cases to anon, authenticated;

drop policy if exists "Web editors can upload announcement and wanted images" on storage.objects;
create policy "Web editors can upload announcement and wanted images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'media-press-release-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (
      (select public.has_web_permission('announcements'))
      or (select public.has_web_permission('wanted'))
    )
  );

drop policy if exists "Web editors can remove their announcement and wanted images" on storage.objects;
create policy "Web editors can remove their announcement and wanted images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'media-press-release-images'
    and (
      (select public.is_media_admin())
      or (
        (storage.foldername(name))[1] = (select auth.uid())::text
        and (
          (select public.has_web_permission('announcements'))
          or (select public.has_web_permission('wanted'))
        )
      )
    )
  );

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
  elsif content_type = 'announcement' then
    update public.home_announcements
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
