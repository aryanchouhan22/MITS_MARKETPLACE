select check_name, expected, actual,
  case when expected = 'info' then 'INFO'
       when actual = expected then 'OK'
       else 'PROBLEM' end as result
from (
  select 1 as ord, 'Tables in public schema' as check_name, '11' as expected,
    (select count(*)::text from pg_tables where schemaname = 'public') as actual
  union all select 2, 'Tables without row security', '0',
    (select count(*)::text from pg_tables where schemaname = 'public' and not rowsecurity)
  union all select 3, 'Missing functions', 'none',
    (select coalesce(string_agg(n, ', '), 'none') from (
       select n from unnest(array['is_eligible','is_admin','handle_new_user','hook_restrict_signup_domain',
         'set_updated_at','create_listing','change_my_listing_status','confirm_display_name',
         'photo_is_referenced','is_blocked_between','start_conversation','send_message',
         'mark_conversation_read','get_inbox','block_user','unblock_user','report_content',
         'admin_moderate_listing','admin_set_user_status','admin_resolve_report','delete_my_account']) as n
       except
       select p.proname::text from pg_proc p join pg_namespace s on s.oid = p.pronamespace
        where s.nspname = 'public') m)
  union all select 4, 'Migration 003 applied (names not copied from Google)', 'yes',
    (select case when exists (select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'profiles' and column_name = 'name_confirmed')
      and exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace
        where s.nspname = 'public' and p.proname = 'handle_new_user' and p.prosrc not like '%full_name%')
      then 'yes' else 'no' end)
  union all select 5, 'Migration 004 applied (suspension restore)', 'yes',
    (select case when exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace
        where s.nspname = 'public' and p.proname = 'admin_set_user_status' and p.prosrc like '%suspend_hide_%')
      then 'yes' else 'no' end)
  union all select 6, 'Signup trigger exists', 'yes',
    (select case when exists (select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'auth' and c.relname = 'users' and t.tgname = 'on_auth_user_created' and not t.tgisinternal)
      then 'yes' else 'no' end)
  union all select 7, 'Allowed email domain setting', 'mitsgwl.ac.in',
    (select coalesce((select value from public.app_settings where key = 'allowed_email_domain'), 'missing'))
  union all select 8, 'Photo bucket (public / size limit / types)', 'true / 3145728 / image/jpeg,image/png,image/webp',
    (select coalesce((select public::text || ' / ' || file_size_limit::text || ' / ' || array_to_string(allowed_mime_types, ',')
        from storage.buckets where id = 'listing-photos'), 'missing'))
  union all select 9, 'Photo storage policies', '2',
    (select count(*)::text from pg_policies where schemaname = 'storage' and tablename = 'objects'
        and policyname in ('Eligible students upload to own folder', 'Students delete own unused photos'))
  union all select 10, 'Live chat enabled on messages', 'yes',
    (select case when exists (select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages')
      then 'yes' else 'no' end)
  union all select 11, 'Visitor can read profiles', 'no',
    (select case when has_table_privilege('anon', 'public.profiles', 'SELECT') then 'yes' else 'no' end)
  union all select 12, 'Visitor can read messages', 'no',
    (select case when has_table_privilege('anon', 'public.messages', 'SELECT') then 'yes' else 'no' end)
  union all select 13, 'Visitor can read listings', 'yes',
    (select case when has_table_privilege('anon', 'public.listings', 'SELECT') then 'yes' else 'no' end)
  union all select 14, 'Students can directly edit any profile column', 'no',
    (select case when has_any_column_privilege('authenticated', 'public.profiles', 'UPDATE') then 'yes' else 'no' end)
  union all select 15, 'Students can change listing status directly', 'no',
    (select case when has_column_privilege('authenticated', 'public.listings', 'status', 'UPDATE') then 'yes' else 'no' end)
  union all select 16, 'Students can edit listing title', 'yes',
    (select case when has_column_privilege('authenticated', 'public.listings', 'title', 'UPDATE') then 'yes' else 'no' end)
  union all select 17, 'Students can insert messages directly', 'no',
    (select case when has_table_privilege('authenticated', 'public.messages', 'INSERT') then 'yes' else 'no' end)
  union all select 18, 'Students can read private settings', 'no',
    (select case when has_table_privilege('authenticated', 'public.app_settings', 'SELECT') then 'yes' else 'no' end)
  union all select 19, 'Visitor can run create_listing', 'no',
    (select case when has_function_privilege('anon', 'public.create_listing(text,text,numeric,text,text,smallint,text[])', 'EXECUTE') then 'yes' else 'no' end)
  union all select 20, 'Students can run create_listing', 'yes',
    (select case when has_function_privilege('authenticated', 'public.create_listing(text,text,numeric,text,text,smallint,text[])', 'EXECUTE') then 'yes' else 'no' end)
  union all select 21, 'Students can call the signup hook', 'no',
    (select case when has_function_privilege('authenticated', 'public.hook_restrict_signup_domain(jsonb)', 'EXECUTE') then 'yes' else 'no' end)
  union all select 22, 'Auth service can call the signup hook', 'yes',
    (select case when has_function_privilege('supabase_auth_admin', 'public.hook_restrict_signup_domain(jsonb)', 'EXECUTE') then 'yes' else 'no' end)
  union all select 23, 'Leftover security-test rows', '0',
    (select count(*)::text from public.profiles where id::text like '00000000-0000-4000-8000-%')
  union all select 24, 'Login accounts with a non-college email', '0',
    (select count(*)::text from auth.users u
      where split_part(lower(coalesce(u.email, '')), '@', 2)
        is distinct from (select value from public.app_settings where key = 'allowed_email_domain'))
  union all select 25, 'Profiles (not deleted) with a non-college email', '0',
    (select count(*)::text from public.profiles p
      where p.account_status <> 'deleted'
        and split_part(lower(p.email), '@', 2)
          is distinct from (select value from public.app_settings where key = 'allowed_email_domain'))
  union all select 26, 'Profiles (not deleted) with no login account', '0',
    (select count(*)::text from public.profiles p
      where p.account_status <> 'deleted' and not exists (select 1 from auth.users u where u.id = p.id))
  union all select 27, 'Active or sold listings with no photos', '0',
    (select count(*)::text from public.listings l
      where l.status in ('active','sold')
        and not exists (select 1 from public.listing_images i where i.listing_id = l.id))
  union all select 28, 'Active admins', '2',
    (select count(*)::text from public.profiles where role = 'admin' and account_status = 'active')
  union all select 29, 'Migration 005 applied (delete account)', 'yes',
    (select case when exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace
        where s.nspname = 'public' and p.proname = 'delete_my_account') then 'yes' else 'no' end)
  union all select 30, 'Total profiles', 'info',
    (select count(*)::text from public.profiles)
  union all select 31, 'Listings by status', 'info',
    (select coalesce(string_agg(status || ': ' || n, ', ' order by status), 'none')
       from (select status, count(*) as n from public.listings group by status) s)
  union all select 32, 'Open reports', 'info',
    (select count(*)::text from public.reports where status = 'open')
  union all select 33, 'Deleted accounts whose login still exists (remove by hand)', 'info',
    (select count(*)::text from auth.users u join public.profiles p on p.id = u.id
      where p.account_status = 'deleted')
) c
order by (case when expected = 'info' then 2 when actual = expected then 1 else 0 end), ord;