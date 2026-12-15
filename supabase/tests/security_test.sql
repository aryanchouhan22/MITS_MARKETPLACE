-- Cleanup helper: removes only fake test rows (ids starting 00000000-0000-4000-8000-)
create or replace function pg_temp.cleanup() returns void language plpgsql as $$
declare p text := '00000000-0000-4000-8000-%';
begin
  delete from public.report_evidence
    where sender_id::text like p
       or report_id in (select id from public.reports where reporter_id::text like p);
  delete from public.reports where reporter_id::text like p;
  delete from public.moderation_actions where admin_id::text like p;
  delete from public.messages
    where sender_id::text like p
       or conversation_id in (select id from public.conversations
                              where buyer_id::text like p or seller_id::text like p);
  delete from public.conversations where buyer_id::text like p or seller_id::text like p;
  delete from public.blocked_users where blocker_id::text like p or blocked_id::text like p;
  delete from public.listing_images
    where listing_id in (select id from public.listings where seller_id::text like p);
  delete from public.listings where seller_id::text like p;
  delete from public.profiles where id::text like p;
end $$;

drop table if exists pg_temp.results;
create temp table results (n serial primary key, test text, expect text, got text);

-- Runs one statement as a chosen role/user and records what happened
create or replace function pg_temp.t(
  p_test text, p_role text, p_uid uuid, p_stmt text, p_mode text, p_expect text
) returns void language plpgsql as $$
declare g text; n bigint;
begin
  perform set_config('request.jwt.claims',
    case when p_role = 'anon' then '{"role":"anon"}'
         else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, true);
  if p_role = 'anon' then set local role anon; else set local role authenticated; end if;
  begin
    if p_mode = 'count' then
      execute p_stmt into n;
      g := 'ok:' || n;
    else
      execute p_stmt;
      g := 'ok';
    end if;
  exception when others then
    g := 'error: ' || sqlerrm;
  end;
  reset role;
  insert into pg_temp.results (test, expect, got) values (p_test, p_expect, g);
end $$;

do $$
declare
  s1 uuid := '00000000-0000-4000-8000-000000000001'; -- seller
  s2 uuid := '00000000-0000-4000-8000-000000000002'; -- buyer
  s3 uuid := '00000000-0000-4000-8000-000000000003'; -- stranger
  s4 uuid := '00000000-0000-4000-8000-000000000004'; -- non-college email
  s5 uuid := '00000000-0000-4000-8000-000000000005'; -- suspended
  ad uuid := '00000000-0000-4000-8000-000000000009'; -- admin
  l1 uuid := '00000000-0000-4000-8000-0000000000a1'; -- active listing
  l2 uuid := '00000000-0000-4000-8000-0000000000a2'; -- hidden listing
  c1 uuid := '00000000-0000-4000-8000-0000000000c1'; -- chat s2 <-> s1
  m1 uuid := '00000000-0000-4000-8000-0000000000d1'; -- message
  r1 uuid := '00000000-0000-4000-8000-0000000000e1'; -- report
begin
  perform pg_temp.cleanup();

  insert into public.profiles (id, email, display_name, role, account_status, name_confirmed) values
    (s1, 's1@mitsgwl.ac.in', 'Test Seller', 'student', 'active', true),
    (s2, 's2@mitsgwl.ac.in', 'Test Buyer', 'student', 'active', true),
    (s3, 's3@mitsgwl.ac.in', 'Test Stranger', 'student', 'active', true),
    (s4, 'outsider@gmail.com', 'Test Outsider', 'student', 'active', true),
    (s5, 's5@mitsgwl.ac.in', 'Test Suspended', 'student', 'suspended', true),
    (ad, 'admin@mitsgwl.ac.in', 'Test Admin', 'admin', 'active', true);
  insert into public.listings (id, seller_id, category_id, title, description, price, condition, status) values
    (l1, s1, (select min(id) from public.categories), 'Test listing one', 'A listing used by the security test', 100, 'good', 'active'),
    (l2, s1, (select min(id) from public.categories), 'Test listing two', 'A hidden listing used by the test', 100, 'good', 'hidden');
  insert into public.listing_images (listing_id, storage_path) values (l1, s1::text || '/test.webp');
  insert into public.conversations (id, listing_id, buyer_id, seller_id, last_message_at) values (c1, l1, s2, s1, now());
  insert into public.messages (id, conversation_id, sender_id, body) values (m1, c1, s2, 'Secret hello');
  insert into public.reports (id, reporter_id, target_type, target_id, reason) values (r1, s1, 'listing', l1, 'spam');
  insert into public.report_evidence (report_id, sender_id, body, sent_at) values (r1, s2, 'Evidence text', now());

  -- ===== Visitor (not signed in) =====
  perform pg_temp.t('Visitor cannot read profiles', 'anon', null, 'select count(*) from public.profiles', 'count', 'permission denied');
  perform pg_temp.t('Visitor cannot read messages', 'anon', null, 'select count(*) from public.messages', 'count', 'permission denied');
  perform pg_temp.t('Visitor cannot read conversations', 'anon', null, 'select count(*) from public.conversations', 'count', 'permission denied');
  perform pg_temp.t('Visitor sees no hidden listings', 'anon', null, 'select count(*) from public.listings where status = ''hidden''', 'count', 'ok:0');
  perform pg_temp.t('Visitor CAN see an active listing', 'anon', null, format($q$select count(*) from public.listings where id = %L$q$, l1), 'count', 'ok:1');
  perform pg_temp.t('Visitor cannot create a listing', 'anon', null, $q$select public.create_listing('abc','abcdefghijk',1,'good',null,1::smallint,array['x'])$q$, 'run', 'permission denied');

  -- ===== Stranger: eligible student not in the chat =====
  perform pg_temp.t('Stranger sees no conversations', 'authenticated', s3, 'select count(*) from public.conversations', 'count', 'ok:0');
  perform pg_temp.t('Stranger sees no messages', 'authenticated', s3, 'select count(*) from public.messages', 'count', 'ok:0');
  perform pg_temp.t('Stranger cannot send into the chat', 'authenticated', s3, format($q$select public.send_message(%L,'hi',null)$q$, c1), 'run', 'Conversation not found');
  perform pg_temp.t('Stranger cannot mark the chat read', 'authenticated', s3, format($q$select public.mark_conversation_read(%L)$q$, c1), 'run', 'Conversation not found');
  perform pg_temp.t('Stranger cannot report the chat', 'authenticated', s3, format($q$select public.report_content('conversation',%L,'spam')$q$, c1), 'run', 'Target not found');
  perform pg_temp.t('Stranger sees no reports', 'authenticated', s3, 'select count(*) from public.reports', 'count', 'ok:0');
  perform pg_temp.t('Stranger sees no report evidence', 'authenticated', s3, 'select count(*) from public.report_evidence', 'count', 'ok:0');
  perform pg_temp.t('Stranger sees no audit log', 'authenticated', s3, 'select count(*) from public.moderation_actions', 'count', 'ok:0');

  -- ===== Buyer: a normal student in the chat =====
  perform pg_temp.t('Buyer CAN read own chat', 'authenticated', s2, format($q$select count(*) from public.messages where conversation_id = %L$q$, c1), 'count', 'ok:1');
  perform pg_temp.t('Buyer cannot edit a message', 'authenticated', s2, format($q$with u as (update public.messages set body = 'hacked' where id = %L returning 1) select count(*) from u$q$, m1), 'count', 'permission denied');
  perform pg_temp.t('Buyer cannot insert a message directly', 'authenticated', s2, format($q$with i as (insert into public.messages (conversation_id, sender_id, body) values (%L, %L, 'fake') returning 1) select count(*) from i$q$, c1, s1), 'count', 'permission denied');
  perform pg_temp.t('Buyer cannot make self admin', 'authenticated', s2, format($q$with u as (update public.profiles set role = 'admin' where id = %L returning 1) select count(*) from u$q$, s2), 'count', 'permission denied');
  perform pg_temp.t('Buyer cannot edit profile directly', 'authenticated', s2, format($q$with u as (update public.profiles set display_name = 'x' where id = %L returning 1) select count(*) from u$q$, s2), 'count', 'permission denied');
  perform pg_temp.t('Buyer cannot read other emails', 'authenticated', s2, format($q$select count(*) from public.profiles where id = %L$q$, s1), 'count', 'ok:0');
  perform pg_temp.t('Buyer CAN read own profile', 'authenticated', s2, format($q$select count(*) from public.profiles where id = %L$q$, s2), 'count', 'ok:1');
  perform pg_temp.t('Buyer cannot change listing status', 'authenticated', s2, format($q$with u as (update public.listings set status = 'active' where id = %L returning 1) select count(*) from u$q$, l2), 'count', 'permission denied');
  perform pg_temp.t('Buyer cannot edit seller listing', 'authenticated', s2, format($q$with u as (update public.listings set title = 'hacked' where id = %L returning 1) select count(*) from u$q$, l1), 'count', 'ok:0');
  perform pg_temp.t('Buyer CAN send a normal message', 'authenticated', s2, format($q$select public.send_message(%L,'Hello seller',null)$q$, c1), 'run', 'ok');
  perform pg_temp.t('Buyer cannot call internal block helper', 'authenticated', s2, format($q$select public.is_blocked_between(%L,%L)$q$, s1, s2), 'run', 'permission denied');
  perform pg_temp.t('Buyer cannot moderate listings', 'authenticated', s2, format($q$select public.admin_moderate_listing(%L,'hide','security test reason')$q$, l1), 'run', 'Not allowed');
  perform pg_temp.t('Buyer cannot suspend users', 'authenticated', s2, format($q$select public.admin_set_user_status(%L,'suspended','security test reason')$q$, s1), 'run', 'Not allowed');
  perform pg_temp.t('Buyer cannot read private settings', 'authenticated', s2, 'select count(*) from public.app_settings', 'count', 'permission denied');
  perform pg_temp.t('Buyer cannot call the signup hook', 'authenticated', s2, $q$select public.hook_restrict_signup_domain('{}'::jsonb)$q$, 'run', 'permission denied');
  perform pg_temp.t('Buyer cannot upload into seller folder', 'authenticated', s2, format($q$with i as (insert into storage.objects (bucket_id, name) values ('listing-photos', %L) returning 1) select count(*) from i$q$, s1::text || '/evil.webp'), 'count', 'row-level security');

  -- ===== Seller =====
  perform pg_temp.t('Seller cannot restore hidden listing directly', 'authenticated', s1, format($q$with u as (update public.listings set status = 'active' where id = %L returning 1) select count(*) from u$q$, l2), 'count', 'permission denied');
  perform pg_temp.t('Seller cannot restore hidden listing via function', 'authenticated', s1, format($q$select public.change_my_listing_status(%L,'active')$q$, l2), 'run', 'Listing cannot be changed');
  perform pg_temp.t('Seller cannot chat with self', 'authenticated', s1, format($q$select public.start_conversation(%L)$q$, l1), 'run', 'You cannot message yourself');
  perform pg_temp.t('Seller cannot use another user''s photo path', 'authenticated', s1, format($q$select public.create_listing('Test item','A long enough description',10,'good',null,1::smallint,array[%L])$q$, s2::text || '/x.webp'), 'run', 'Invalid photo path');
  perform pg_temp.t('Seller cannot publish without photos', 'authenticated', s1, $q$select public.create_listing('Test item','A long enough description',10,'good',null,1::smallint,array[]::text[])$q$, 'run', 'Add 1 to 4 photos');
  perform pg_temp.t('Seller CAN see own report', 'authenticated', s1, 'select count(*) from public.reports', 'count', 'ok:1');
  perform pg_temp.t('Seller CAN block the buyer', 'authenticated', s1, format($q$select public.block_user(%L)$q$, s2), 'run', 'ok');
  perform pg_temp.t('Blocked buyer cannot send', 'authenticated', s2, format($q$select public.send_message(%L,'still there?',null)$q$, c1), 'run', 'Message could not be sent');

  -- ===== Non-college and suspended accounts =====
  perform pg_temp.t('Non-college email cannot create a listing', 'authenticated', s4, $q$select public.create_listing('abc','abcdefghijk',1,'good',null,1::smallint,array['x'])$q$, 'run', 'Not eligible');
  perform pg_temp.t('Non-college email cannot start a chat', 'authenticated', s4, format($q$select public.start_conversation(%L)$q$, l1), 'run', 'Not eligible');
  perform pg_temp.t('Suspended student cannot create a listing', 'authenticated', s5, $q$select public.create_listing('abc','abcdefghijk',1,'good',null,1::smallint,array['x'])$q$, 'run', 'Not eligible');

  -- ===== Admin =====
  perform pg_temp.t('Admin CAN read reports', 'authenticated', ad, 'select count(*) from public.reports', 'count', 'ok:1');
  perform pg_temp.t('Admin CAN hide a listing', 'authenticated', ad, format($q$select public.admin_moderate_listing(%L,'hide','security test reason')$q$, l1), 'run', 'ok');
  perform pg_temp.t('Hidden listing vanishes for visitors', 'anon', null, format($q$select count(*) from public.listings where id = %L$q$, l1), 'count', 'ok:0');
  perform pg_temp.t('Seller cannot undo admin hide', 'authenticated', s1, format($q$select public.change_my_listing_status(%L,'active')$q$, l1), 'run', 'Listing cannot be changed');
  perform pg_temp.t('Admin cannot suspend self', 'authenticated', ad, format($q$select public.admin_set_user_status(%L,'suspended','security test reason')$q$, ad), 'run', 'You cannot change your own status');
end $$;

select pg_temp.cleanup();

select test, expect, got,
       case when got ilike '%' || expect || '%' then 'PASS' else 'FAIL' end as result
from pg_temp.results
order by (got ilike '%' || expect || '%'), n;