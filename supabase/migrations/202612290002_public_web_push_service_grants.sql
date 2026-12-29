-- Keep the push publisher able to read and initialize publication timestamps
-- across every table used by public-web-push.
grant usage on schema public to service_role;
grant select, update on public.media_press_releases to service_role;
grant select, update on public.home_announcements to service_role;
grant select, update on public.wanted_cases to service_role;
