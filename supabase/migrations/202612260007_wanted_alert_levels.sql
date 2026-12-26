alter table public.wanted_cases
  add column if not exists alert_level text not null default 'standard';

alter table public.wanted_cases
  drop constraint if exists wanted_cases_alert_level_check;

alter table public.wanted_cases
  add constraint wanted_cases_alert_level_check
  check (alert_level in ('standard', 'elevated', 'high', 'critical'));

drop view if exists public.public_wanted_cases;
create or replace view public.public_wanted_cases
with (security_barrier = true)
as
select
  id, case_type, case_number, person_name, age, summary, physical_description,
  last_seen_location, last_seen_date, contact_information, photo_url, status,
  expires_on, view_count, published_at, created_at, aliases, reward, build,
  origin, height_weight, hair_eyes, charges, photo_paths, photo_positions,
  alert_level
from public.wanted_cases
where status = 'published'
  and (expires_on is null or expires_on >= current_date);

grant select on public.public_wanted_cases to anon, authenticated;
