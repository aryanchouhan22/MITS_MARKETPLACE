begin;

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

create or replace function public.purge_old_data() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.report_evidence e
  using public.reports r
  where r.id = e.report_id
    and r.status <> 'open'
    and r.resolved_at < now() - interval '90 days';

  delete from public.conversations c
  where c.last_message_at is null
    and c.created_at < now() - interval '30 days'
    and not exists (select 1 from public.messages m where m.conversation_id = c.id);
end $$;

revoke all on function public.purge_old_data() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'purge-old-data';
select cron.schedule('purge-old-data', '30 21 * * *', $$select public.purge_old_data()$$);

commit;