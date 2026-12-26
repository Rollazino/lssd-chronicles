alter table public.wanted_cases
  add column if not exists photo_positions jsonb not null default '[]'::jsonb
    check (jsonb_typeof(photo_positions) = 'array');

drop view if exists public.public_wanted_cases;
create or replace view public.public_wanted_cases
with (security_barrier = true)
as
select
  id, case_type, case_number, person_name, age, summary, physical_description,
  last_seen_location, last_seen_date, contact_information, photo_url, status,
  expires_on, view_count, published_at, created_at, aliases, reward, build,
  origin, height_weight, hair_eyes, charges, photo_paths, photo_positions
from public.wanted_cases
where status = 'published'
  and (expires_on is null or expires_on >= current_date);

grant select on public.public_wanted_cases to anon, authenticated;

create table if not exists public.static_content_views (
  content_key text primary key
    check (content_key ~ '^(media|home)-[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  view_count bigint not null default 0 check (view_count >= 0)
);

insert into public.static_content_views (content_key)
values
  ('media-2026-12-25'),
  ('media-2026-12-24'),
  ('media-2026-11-18'),
  ('media-2026-11-01'),
  ('media-2026-10-28'),
  ('media-2026-10-15'),
  ('media-2026-09-11'),
  ('media-2026-07-30'),
  ('media-2026-07-05'),
  ('media-2026-07-04'),
  ('media-2026-06-29'),
  ('media-2026-05-27'),
  ('media-2026-03-08'),
  ('media-2026-02-22'),
  ('media-2026-02-11'),
  ('media-2026-02-04'),
  ('media-2026-01-31'),
  ('media-2026-01-28'),
  ('media-2026-01-09'),
  ('media-2025-12-31'),
  ('media-2025-10-12'),
  ('media-2025-09-30'),
  ('media-2025-09-19'),
  ('media-2025-09-09'),
  ('media-2025-08-28'),
  ('media-2025-08-19'),
  ('media-2025-08-03'),
  ('media-2025-07-09'),
  ('media-2025-05-11'),
  ('media-2020-03-05'),
  ('home-2026-07-05'),
  ('home-2025-10-28'),
  ('home-2025-09-01'),
  ('home-2025-08-19'),
  ('home-2025-08-18'),
  ('home-2025-08-15'),
  ('home-2024-08-13')
on conflict (content_key) do nothing;

alter table public.static_content_views enable row level security;
drop policy if exists "Static content view counts are public"
  on public.static_content_views;
create policy "Static content view counts are public"
  on public.static_content_views for select to anon, authenticated
  using (true);

revoke all on public.static_content_views from public, anon, authenticated;
grant select on public.static_content_views to anon, authenticated;

create or replace function public.record_static_content_view(p_content_key text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_count bigint;
begin
  update public.static_content_views
  set view_count = view_count + 1
  where static_content_views.content_key = p_content_key
  returning view_count into updated_count;

  return updated_count;
end;
$$;

revoke all on function public.record_static_content_view(text) from public;
grant execute on function public.record_static_content_view(text) to anon, authenticated;
