begin;

-- ===== Conversations =====
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id),
  buyer_id uuid not null references public.profiles(id),
  seller_id uuid not null references public.profiles(id),
  status text not null default 'active' check (status in ('active','closed')),
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  unique (listing_id, buyer_id),
  check (buyer_id <> seller_id)
);
create index conversations_buyer_idx on public.conversations (buyer_id);
create index conversations_seller_idx on public.conversations (seller_id);

-- ===== Messages =====
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  client_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  deleted_at timestamptz,
  unique (sender_id, client_id)
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);

-- ===== Blocks =====
create table public.blocked_users (
  blocker_id uuid not null references public.profiles(id),
  blocked_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- ===== Reports =====
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id),
  target_type text not null check (target_type in ('listing','user','conversation','message')),
  target_id uuid not null,
  reason text not null check (reason in ('spam','scam','prohibited_item','harassment','wrong_info','other')),
  details text check (details is null or char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open','dismissed','actioned')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id),
  unique (reporter_id, target_type, target_id)
);

create table public.report_evidence (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  message_id uuid,
  sender_id uuid not null,
  body text not null,
  sent_at timestamptz not null
);
create index report_evidence_report_idx on public.report_evidence (report_id);

-- ===== Moderation audit log =====
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id),
  target_type text not null,
  target_id uuid not null,
  action text not null,
  reason text not null check (char_length(btrim(reason)) >= 3),
  report_id uuid references public.reports(id),
  created_at timestamptz not null default now()
);

-- ===== Lock tables, then allow only reads through RLS =====
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.blocked_users enable row level security;
alter table public.reports enable row level security;
alter table public.report_evidence enable row level security;
alter table public.moderation_actions enable row level security;

revoke all on table public.conversations, public.messages, public.blocked_users,
  public.reports, public.report_evidence, public.moderation_actions from anon, authenticated;
grant select on public.conversations, public.messages, public.blocked_users,
  public.reports, public.report_evidence, public.moderation_actions to authenticated;

create policy "Participants read conversations" on public.conversations
  for select to authenticated
  using ((buyer_id = (select auth.uid()) or seller_id = (select auth.uid()))
         and (select public.is_eligible()));

create policy "Participants read messages" on public.messages
  for select to authenticated
  using (deleted_at is null and (select public.is_eligible())
         and exists (select 1 from public.conversations c where c.id = messages.conversation_id));

create policy "Read own blocks" on public.blocked_users
  for select to authenticated
  using (blocker_id = (select auth.uid()) and (select public.is_eligible()));

create policy "Read own reports or admin" on public.reports
  for select to authenticated
  using ((reporter_id = (select auth.uid()) and (select public.is_eligible()))
         or (select public.is_admin()));

create policy "Admins read evidence" on public.report_evidence
  for select to authenticated using ((select public.is_admin()));

create policy "Admins read audit log" on public.moderation_actions
  for select to authenticated using ((select public.is_admin()));

-- ===== Helper: blocked in either direction (internal only) =====
create function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocked_users
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

-- ===== Start (or reopen) a conversation =====
create function public.start_conversation(p_listing_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
  v_seller uuid;
  v_status text;
begin
  if not public.is_eligible() then raise exception 'Not eligible'; end if;

  select id into v_id from public.conversations
    where listing_id = p_listing_id and buyer_id = v_uid;
  if v_id is not null then return v_id; end if;

  select seller_id, status into v_seller, v_status
    from public.listings where id = p_listing_id;
  if v_seller is null or v_status <> 'active' then raise exception 'Listing is not available'; end if;
  if v_seller = v_uid then raise exception 'You cannot message yourself'; end if;
  if public.is_blocked_between(v_uid, v_seller) then raise exception 'Chat is not available'; end if;
  if (select count(*) from public.conversations
      where buyer_id = v_uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Daily conversation limit reached';
  end if;

  insert into public.conversations (listing_id, buyer_id, seller_id)
  values (p_listing_id, v_uid, v_seller)
  on conflict (listing_id, buyer_id) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.conversations
      where listing_id = p_listing_id and buyer_id = v_uid;
  end if;
  return v_id;
end $$;

-- ===== Send a message (safe to retry with the same client_id) =====
create function public.send_message(p_conversation_id uuid, p_body text, p_client_id uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_buyer uuid; v_seller uuid; v_cstatus text; v_lstatus text;
  v_other uuid; v_id uuid;
begin
  if not public.is_eligible() then raise exception 'Not eligible'; end if;

  select c.buyer_id, c.seller_id, c.status, l.status
    into v_buyer, v_seller, v_cstatus, v_lstatus
    from public.conversations c join public.listings l on l.id = c.listing_id
    where c.id = p_conversation_id;
  if v_buyer is null or v_uid not in (v_buyer, v_seller) then
    raise exception 'Conversation not found';
  end if;
  if v_cstatus <> 'active' or v_lstatus not in ('active','sold') then
    raise exception 'This conversation is closed';
  end if;

  v_other := case when v_uid = v_buyer then v_seller else v_buyer end;
  if public.is_blocked_between(v_uid, v_other) then raise exception 'Message could not be sent'; end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then
    raise exception 'Message must be 1 to 2000 characters';
  end if;
  if (select count(*) from public.messages
      where sender_id = v_uid and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Slow down and try again shortly';
  end if;

  insert into public.messages (conversation_id, sender_id, body, client_id)
  values (p_conversation_id, v_uid, btrim(p_body), p_client_id)
  on conflict (sender_id, client_id) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.messages where sender_id = v_uid and client_id = p_client_id;
    return v_id;
  end if;

  update public.conversations set last_message_at = now() where id = p_conversation_id;
  return v_id;
end $$;

-- ===== Mark the other person's messages as read =====
create function public.mark_conversation_read(p_conversation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if not public.is_eligible() then raise exception 'Not eligible'; end if;
  if not exists (select 1 from public.conversations
                 where id = p_conversation_id and v_uid in (buyer_id, seller_id)) then
    raise exception 'Conversation not found';
  end if;
  update public.messages set read_at = now()
   where conversation_id = p_conversation_id and sender_id <> v_uid and read_at is null;
end $$;

-- ===== Inbox with partner name, last message and unread count =====
create function public.get_inbox() returns table (
  conversation_id uuid, listing_id uuid, listing_title text, listing_status text,
  partner_id uuid, partner_name text, partner_avatar text,
  last_message_at timestamptz, last_message_body text, unread_count bigint
) language sql stable security definer set search_path = '' as $$
  select c.id, c.listing_id, l.title, l.status,
         p.id, p.display_name, p.avatar_url, c.last_message_at,
         (select m.body from public.messages m
           where m.conversation_id = c.id and m.deleted_at is null
           order by m.created_at desc limit 1),
         (select count(*) from public.messages m
           where m.conversation_id = c.id and m.sender_id <> (select auth.uid())
             and m.read_at is null and m.deleted_at is null)
  from public.conversations c
  join public.listings l on l.id = c.listing_id
  join public.profiles p on p.id = case when c.buyer_id = (select auth.uid())
                                        then c.seller_id else c.buyer_id end
  where (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
    and public.is_eligible()
  order by c.last_message_at desc nulls last, c.created_at desc;
$$;

-- ===== Block / unblock =====
create function public.block_user(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_eligible() then raise exception 'Not eligible'; end if;
  if p_user_id = (select auth.uid()) then raise exception 'You cannot block yourself'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'User not found';
  end if;
  insert into public.blocked_users (blocker_id, blocked_id)
  values ((select auth.uid()), p_user_id) on conflict do nothing;
end $$;

create function public.unblock_user(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_eligible() then raise exception 'Not eligible'; end if;
  delete from public.blocked_users
   where blocker_id = (select auth.uid()) and blocked_id = p_user_id;
end $$;

-- ===== Report content (saves up to 6 recent messages as evidence) =====
create function public.report_content(
  p_target_type text, p_target_id uuid, p_reason text, p_details text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_report uuid; v_conv uuid; v_anchor timestamptz;
begin
  if not public.is_eligible() then raise exception 'Not eligible'; end if;
  if (select count(*) from public.reports
      where reporter_id = v_uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Daily report limit reached';
  end if;

  if p_target_type = 'listing' then
    if not exists (select 1 from public.listings
                   where id = p_target_id and status in ('active','sold')) then
      raise exception 'Target not found';
    end if;
  elsif p_target_type = 'user' then
    if p_target_id = v_uid or not exists (select 1 from public.profiles where id = p_target_id) then
      raise exception 'Target not found';
    end if;
  elsif p_target_type = 'conversation' then
    select id into v_conv from public.conversations
      where id = p_target_id and v_uid in (buyer_id, seller_id);
    if v_conv is null then raise exception 'Target not found'; end if;
    select coalesce(max(created_at), now()) into v_anchor
      from public.messages where conversation_id = v_conv;
  elsif p_target_type = 'message' then
    select m.conversation_id, m.created_at into v_conv, v_anchor
      from public.messages m join public.conversations c on c.id = m.conversation_id
      where m.id = p_target_id and m.deleted_at is null and v_uid in (c.buyer_id, c.seller_id);
    if v_conv is null then raise exception 'Target not found'; end if;
  else
    raise exception 'Invalid target type';
  end if;

  insert into public.reports (reporter_id, target_type, target_id, reason, details)
  values (v_uid, p_target_type, p_target_id, p_reason, nullif(btrim(p_details), ''))
  on conflict (reporter_id, target_type, target_id) do nothing
  returning id into v_report;
  if v_report is null then raise exception 'You already reported this'; end if;

  if v_conv is not null then
    insert into public.report_evidence (report_id, message_id, sender_id, body, sent_at)
    select v_report, m.id, m.sender_id, m.body, m.created_at
    from public.messages m
    where m.conversation_id = v_conv and m.deleted_at is null and m.created_at <= v_anchor
    order by m.created_at desc limit 6;
  end if;
  return v_report;
end $$;

-- ===== Admin: hide / remove / restore a listing =====
create function public.admin_moderate_listing(
  p_listing_id uuid, p_action text, p_reason text, p_report_id uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare v_status text; v_new text;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'A reason is required'; end if;
  select status into v_status from public.listings where id = p_listing_id for update;
  if v_status is null or v_status = 'deleted' then raise exception 'Listing not found'; end if;
  v_new := case p_action when 'hide' then 'hidden' when 'remove' then 'removed' when 'restore' then 'active' end;
  if v_new is null then raise exception 'Invalid action'; end if;
  if p_action = 'restore' and v_status not in ('hidden','removed') then
    raise exception 'Nothing to restore';
  end if;
  update public.listings set status = v_new where id = p_listing_id;
  insert into public.moderation_actions (admin_id, target_type, target_id, action, reason, report_id)
  values ((select auth.uid()), 'listing', p_listing_id, p_action, btrim(p_reason), p_report_id);
  if p_report_id is not null then
    update public.reports set status = 'actioned', resolved_at = now(), resolved_by = (select auth.uid())
     where id = p_report_id and status = 'open';
  end if;
end $$;

-- ===== Admin: suspend or reactivate a student =====
create function public.admin_set_user_status(p_user_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_role text;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_status not in ('active','suspended') then raise exception 'Invalid status'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'A reason is required'; end if;
  if p_user_id = (select auth.uid()) then raise exception 'You cannot change your own status'; end if;
  select role into v_role from public.profiles where id = p_user_id for update;
  if v_role is null then raise exception 'User not found'; end if;
  if v_role = 'admin' then raise exception 'Admins cannot be changed here'; end if;
  update public.profiles set account_status = p_status where id = p_user_id;
  if p_status = 'suspended' then
    update public.listings set status = 'hidden'
     where seller_id = p_user_id and status in ('active','sold');
  end if;
  insert into public.moderation_actions (admin_id, target_type, target_id, action, reason)
  values ((select auth.uid()), 'user', p_user_id,
          case when p_status = 'suspended' then 'suspend' else 'reactivate' end, btrim(p_reason));
end $$;

-- ===== Admin: close a report without other action =====
create function public.admin_resolve_report(p_report_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_status not in ('dismissed','actioned') then raise exception 'Invalid status'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'A reason is required'; end if;
  update public.reports set status = p_status, resolved_at = now(), resolved_by = (select auth.uid())
   where id = p_report_id and status = 'open';
  if not found then raise exception 'Report not found or already resolved'; end if;
  insert into public.moderation_actions (admin_id, target_type, target_id, action, reason, report_id)
  values ((select auth.uid()), 'report', p_report_id, p_status, btrim(p_reason), p_report_id);
end $$;

-- ===== Function permissions =====
revoke all on function public.is_blocked_between(uuid,uuid) from public, anon, authenticated;

revoke all on function public.start_conversation(uuid) from public, anon;
revoke all on function public.send_message(uuid,text,uuid) from public, anon;
revoke all on function public.mark_conversation_read(uuid) from public, anon;
revoke all on function public.get_inbox() from public, anon;
revoke all on function public.block_user(uuid) from public, anon;
revoke all on function public.unblock_user(uuid) from public, anon;
revoke all on function public.report_content(text,uuid,text,text) from public, anon;
revoke all on function public.admin_moderate_listing(uuid,text,text,uuid) from public, anon;
revoke all on function public.admin_set_user_status(uuid,text,text) from public, anon;
revoke all on function public.admin_resolve_report(uuid,text,text) from public, anon;

grant execute on function public.start_conversation(uuid) to authenticated;
grant execute on function public.send_message(uuid,text,uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.get_inbox() to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.report_content(text,uuid,text,text) to authenticated;
grant execute on function public.admin_moderate_listing(uuid,text,text,uuid) to authenticated;
grant execute on function public.admin_set_user_status(uuid,text,text) to authenticated;
grant execute on function public.admin_resolve_report(uuid,text,text) to authenticated;

-- ===== Live updates for new messages =====
alter publication supabase_realtime add table public.messages;

commit;