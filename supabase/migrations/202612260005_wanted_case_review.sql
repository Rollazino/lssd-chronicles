alter table public.wanted_cases
  drop constraint if exists wanted_cases_status_check;

alter table public.wanted_cases
  add constraint wanted_cases_status_check
  check (status in ('draft', 'pending', 'published', 'rejected', 'resolved'));

drop policy if exists "Wanted editors can update their submissions" on public.wanted_cases;
create policy "Wanted editors can update their submissions"
  on public.wanted_cases for update
  using (
    (select public.is_media_admin())
    or (
      (select public.has_web_permission('wanted'))
      and created_by = (select auth.uid())
      and status in ('draft', 'pending', 'rejected')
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
