alter table public.media_press_releases
  add column if not exists article_format text not null default 'standard'
    check (article_format in ('standard', 'holiday', 'memorial', 'announcement', 'warning')),
  add column if not exists is_important boolean not null default false,
  add column if not exists sections jsonb not null default '[]'::jsonb
    check (jsonb_typeof(sections) = 'array');
