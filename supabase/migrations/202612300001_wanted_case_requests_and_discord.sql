create table if not exists public.wanted_case_requests (
  id uuid primary key default gen_random_uuid(),
  case_id uuid references public.wanted_cases (id) on delete set null,
  case_type text not null check (case_type in ('wanted', 'missing')),
  case_number text not null check (char_length(case_number) between 1 and 40),
  person_name text not null check (char_length(person_name) between 1 and 120),
  action text not null check (action in ('edit', 'close', 'delete', 'other')),
  details text not null check (char_length(trim(details)) between 5 and 1500),
  requester_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists wanted_case_requests_created_at_idx
  on public.wanted_case_requests (created_at desc);

alter table public.wanted_case_requests enable row level security;
revoke all on public.wanted_case_requests from public, anon, authenticated;
grant insert, select on public.wanted_case_requests to authenticated;

drop policy if exists "Wanted contributors can request case changes" on public.wanted_case_requests;
create policy "Wanted contributors can request case changes"
  on public.wanted_case_requests for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and (select public.has_web_permission('wanted'))
    and case_id is not null
    and exists (
      select 1
      from public.wanted_cases
      where id = case_id
        and status = 'published'
        and (expires_on is null or expires_on >= current_date)
        and case_type = wanted_case_requests.case_type
        and case_number = wanted_case_requests.case_number
        and person_name = wanted_case_requests.person_name
    )
  );

drop policy if exists "Requesters and administrators can read wanted case requests" on public.wanted_case_requests;
create policy "Requesters and administrators can read wanted case requests"
  on public.wanted_case_requests for select to authenticated
  using (
    requester_id = (select auth.uid())
    or (select public.is_media_admin())
  );

create table if not exists public.discord_wanted_notification_claims (
  notification_key text primary key,
  created_at timestamptz not null default now()
);

alter table public.discord_wanted_notification_claims enable row level security;
revoke all on public.discord_wanted_notification_claims from public, anon, authenticated;
grant select, insert, delete on public.discord_wanted_notification_claims to service_role;
