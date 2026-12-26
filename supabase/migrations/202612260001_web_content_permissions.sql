alter table public.media_profiles
  add column if not exists can_manage_media boolean not null default true,
  add column if not exists can_manage_command boolean not null default false,
  add column if not exists can_manage_end_of_watch boolean not null default false;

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
          else false
        end
      )
  );
$$;

revoke all on function public.has_web_permission(text) from public, anon;
grant execute on function public.has_web_permission(text) to authenticated;

drop policy if exists "Users can update their own unpublished releases" on public.media_press_releases;
drop policy if exists "Authors can edit their own unpublished releases" on public.media_press_releases;
drop policy if exists "Media contributors can edit their own unpublished releases" on public.media_press_releases;
create policy "Media contributors can edit their own unpublished releases"
  on public.media_press_releases for update to authenticated
  using (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('media'))
      and created_by = (select auth.uid())
      and status in ('draft', 'pending', 'rejected')
    )
  )
  with check (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('media'))
      and created_by = (select auth.uid())
      and status in ('draft', 'pending')
    )
  );

drop policy if exists "Contributors can create their own drafts" on public.media_press_releases;
drop policy if exists "Media contributors can create their own drafts" on public.media_press_releases;
create policy "Media contributors can create their own drafts"
  on public.media_press_releases for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and status in ('draft', 'pending')
    and (select public.has_web_permission('media'))
  );

drop policy if exists "Authors and admins can read unpublished releases" on public.media_press_releases;
drop policy if exists "Media editors and admins can read unpublished releases" on public.media_press_releases;
create policy "Media editors and admins can read unpublished releases"
  on public.media_press_releases for select to authenticated
  using (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('media'))
      and created_by = (select auth.uid())
    )
  );

drop policy if exists "Users can update their media profile permissions" on public.media_profiles;
drop policy if exists "Admins can update web permissions" on public.media_profiles;
create policy "Admins can update web permissions"
  on public.media_profiles for update to authenticated
  using ((select public.is_media_admin()))
  with check ((select public.is_media_admin()));

create table if not exists public.site_content (
  section text primary key check (section in ('command', 'endofwatch')),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.site_content_submissions (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('command', 'endofwatch')),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz
);

create index if not exists site_content_submissions_status_created_at_idx
  on public.site_content_submissions (status, created_at desc);

alter table public.site_content enable row level security;
alter table public.site_content_submissions enable row level security;

drop policy if exists "Published site content is public" on public.site_content;
create policy "Published site content is public"
  on public.site_content for select to anon, authenticated
  using (true);

drop policy if exists "Users can read their own site content submissions" on public.site_content_submissions;
create policy "Users can read their own site content submissions"
  on public.site_content_submissions for select to authenticated
  using (
    created_by = (select auth.uid())
    or (select public.is_media_admin())
  );

drop policy if exists "Editors can submit content for their permitted sections" on public.site_content_submissions;
create policy "Editors can submit content for their permitted sections"
  on public.site_content_submissions for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and status = 'pending'
    and (select public.has_web_permission(section))
  );

create or replace function public.review_site_content_submission(
  submission_id uuid,
  decision text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_submission public.site_content_submissions%rowtype;
begin
  if not (select public.is_media_admin()) then
    raise exception 'Only web administrators can review content submissions'
      using errcode = '42501';
  end if;

  if decision is null or decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected'
      using errcode = '22023';
  end if;

  select *
  into selected_submission
  from public.site_content_submissions
  where id = submission_id
  for update;

  if not found or selected_submission.status <> 'pending' then
    raise exception 'Pending content submission was not found'
      using errcode = 'P0002';
  end if;

  if decision = 'approved' then
    insert into public.site_content (section, content, updated_by)
    values (selected_submission.section, selected_submission.content, (select auth.uid()))
    on conflict (section) do update
      set content = excluded.content,
          updated_by = excluded.updated_by,
          updated_at = now();
  end if;

  update public.site_content_submissions
  set status = decision,
      reviewed_by = (select auth.uid()),
      reviewed_at = now()
  where id = submission_id;
end;
$$;

revoke all on function public.review_site_content_submission(uuid, text) from public, anon;
grant execute on function public.review_site_content_submission(uuid, text) to authenticated;

grant select on public.site_content to anon, authenticated;
grant select, insert on public.site_content_submissions to authenticated;
grant update on public.media_profiles to authenticated;

drop policy if exists "Contributors upload press release images to their folder" on storage.objects;
drop policy if exists "Media editors upload press release images to their folder" on storage.objects;
create policy "Media editors upload press release images to their folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'media-press-release-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (
      (select public.has_web_permission('media'))
      or (select public.has_web_permission('command'))
      or (select public.has_web_permission('endofwatch'))
    )
  );

drop policy if exists "Owners and admins delete press release images" on storage.objects;
drop policy if exists "Web editors and admins delete press release images" on storage.objects;
create policy "Web editors and admins delete press release images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'media-press-release-images'
    and (
      (
        (storage.foldername(name))[1] = (select auth.uid())::text
        and (
          (select public.has_web_permission('media'))
          or (select public.has_web_permission('command'))
          or (select public.has_web_permission('endofwatch'))
        )
      )
      or (select public.is_media_admin())
    )
  );
