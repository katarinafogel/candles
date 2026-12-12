-- Standalone smoke test after migration 0019. Exercises PostgreSQL upsert
-- semantics on a temporary table without touching any account.
begin;
create temporary table holder_clock_test (id int primary key, kind text, data jsonb, delete_date timestamptz);
create trigger keep_newest_holder before update on holder_clock_test
for each row when (old.kind = 'holder') execute function public.keep_newest_holder();
insert into holder_clock_test values (1, 'holder', '{"stage":"drying"}', null);
insert into holder_clock_test values (1,'holder','{"stage":"priming","modifiedAt":"2026-12-06T08:00:00Z"}',null)
on conflict (id) do update set data = excluded.data;
insert into holder_clock_test values (1,'holder','{"stage":"dried","modifiedAt":"2026-12-06T00:00:00Z"}',null)
on conflict (id) do update set data = excluded.data;
do $$
begin
  assert (select data->>'stage' from holder_clock_test) = 'priming', 'old auto transition overwrote a manual step';
  update holder_clock_test set data = '{"stage":"primingDrying","modifiedAt":"2026-12-06T09:00:00Z"}';
  assert (select data->>'stage' from holder_clock_test) = 'primingDrying', 'newer update ignored';
  update holder_clock_test set delete_date = now();
  update holder_clock_test set data = '{}', delete_date = null;
  assert (select delete_date is not null from holder_clock_test), 'resurrected holder';
end;
$$;
rollback;
