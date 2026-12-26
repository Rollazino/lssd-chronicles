create table if not exists public.discord_approval_notifications (
  notification_key text primary key,
  created_at timestamptz not null default now()
);

alter table public.discord_approval_notifications enable row level security;
revoke all on public.discord_approval_notifications from public, anon, authenticated;
grant select, insert, delete on public.discord_approval_notifications to service_role;
