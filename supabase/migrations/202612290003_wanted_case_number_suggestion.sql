create or replace function public.suggest_next_wanted_case_number(p_year integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_number numeric;
begin
  if p_year is null or p_year < 1000 or p_year > 9999 then
    raise exception 'Invalid case year'
      using errcode = '22023';
  end if;

  if not coalesce(public.has_web_permission('wanted'), false) then
    raise exception 'Not authorized to create wanted cases'
      using errcode = '42501';
  end if;

  select coalesce(
    max(substring(w.case_number from ('^LSSD-' || p_year::text || '-([0-9]+)$'))::numeric),
    0
  ) + 1
  into next_number
  from public.wanted_cases as w
  where w.case_number ~ ('^LSSD-' || p_year::text || '-[0-9]+$');

  return 'LSSD-' || p_year::text || '-'
    || lpad(next_number::text, greatest(3, length(next_number::text)), '0');
end;
$$;

revoke all on function public.suggest_next_wanted_case_number(integer) from public, anon;
grant execute on function public.suggest_next_wanted_case_number(integer) to authenticated;
