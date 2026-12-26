alter table public.media_press_releases
  add column if not exists important_color text not null default 'sky',
  add column if not exists important_icon text not null default 'alert-triangle';