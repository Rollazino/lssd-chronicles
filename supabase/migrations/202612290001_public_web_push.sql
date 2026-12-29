create table if not exists public.public_push_subscriptions (
  endpoint text primary key check (char_length(endpoint) between 1 and 2048),
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.public_push_subscriptions enable row level security;
revoke all on public.public_push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on public.public_push_subscriptions to service_role;

create table if not exists public.public_push_notification_claims (
  notification_key text primary key,
  created_at timestamptz not null default now()
);

alter table public.public_push_notification_claims enable row level security;
revoke all on public.public_push_notification_claims from public, anon, authenticated;
grant select, insert, delete on public.public_push_notification_claims to service_role;

-- The push Edge Function verifies publication records with the service-role key.
grant usage on schema public to service_role;
grant select, update on public.media_press_releases to service_role;
grant select, update on public.home_announcements to service_role;
grant select, update on public.wanted_cases to service_role;
