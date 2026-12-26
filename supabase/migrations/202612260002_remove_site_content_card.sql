create or replace function public.remove_site_content_card(
  target_section text,
  card_group text,
  target_card jsonb,
  fallback_content jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_content jsonb;
  current_cards jsonb;
  updated_cards jsonb;
  target_ordinal bigint;
  name_match_count bigint;
begin
  if not (select public.is_media_admin()) then
    raise exception 'Only web administrators can remove published content'
      using errcode = '42501';
  end if;

  if not (
    (target_section = 'command' and card_group in ('commandStaff', 'supervisorStaff'))
    or (target_section = 'endofwatch' and card_group = 'officers')
  ) then
    raise exception 'The content section and card group do not match'
      using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(target_section));

  select content
  into current_content
  from public.site_content
  where section = target_section
  for update;

  if not found then
    current_content := fallback_content;
  end if;

  if jsonb_typeof(current_content) <> 'object' then
    raise exception 'Published content was not found or is invalid'
      using errcode = 'P0002';
  end if;

  current_cards := current_content -> card_group;
  if jsonb_typeof(current_cards) <> 'array' then
    raise exception 'The selected card group is invalid'
      using errcode = '22023';
  end if;

  if jsonb_array_length(current_cards) <= 1 then
    raise exception 'At least one card must remain in the group'
      using errcode = '22023';
  end if;

  select min(ordinality)
  into target_ordinal
  from jsonb_array_elements(current_cards) with ordinality as cards(card, ordinality)
  where cards.card = target_card;

  if target_ordinal is null then
    select min(ordinality), count(*)
    into target_ordinal, name_match_count
    from jsonb_array_elements(current_cards) with ordinality as cards(card, ordinality)
    where cards.card ->> 'name' = target_card ->> 'name';

    if name_match_count <> 1 then
      target_ordinal := null;
    end if;
  end if;

  if target_ordinal is null then
    raise exception 'The selected published card no longer exists'
      using errcode = 'P0002';
  end if;

  select jsonb_agg(card order by ordinality)
  into updated_cards
  from jsonb_array_elements(current_cards) with ordinality as cards(card, ordinality)
  where ordinality <> target_ordinal;

  current_content := jsonb_set(current_content, array[card_group], updated_cards, false);

  insert into public.site_content (section, content, updated_by)
  values (target_section, current_content, (select auth.uid()))
  on conflict (section) do update
    set content = excluded.content,
        updated_by = excluded.updated_by,
        updated_at = now();
end;
$$;

revoke all on function public.remove_site_content_card(text, text, jsonb, jsonb) from public, anon;
grant execute on function public.remove_site_content_card(text, text, jsonb, jsonb) to authenticated;
