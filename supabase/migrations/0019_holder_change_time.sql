-- Keep apply_changes atomic. Compare the effective client timestamps under the
-- row lock already held by its upsert. Older unversioned rows may be upgraded.
create or replace function public.keep_newest_holder()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.delete_date is not null then
    return null;
  end if;
  if old.data ->> 'modifiedAt' is not null and
     (new.data ->> 'modifiedAt' is null or
      (new.data ->> 'modifiedAt')::timestamptz < (old.data ->> 'modifiedAt')::timestamptz) then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists keep_newest_holder on public.entities;
create trigger keep_newest_holder before update on public.entities
for each row when (old.kind = 'holder')
execute function public.keep_newest_holder();
