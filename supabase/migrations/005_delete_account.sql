begin;

create or replace function public.delete_my_account() returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_status text;
  v_paths text[];
begin
  select role, account_status into v_role, v_status
    from public.profiles where id = v_uid for update;
  if v_role is null then raise exception 'Account not found'; end if;
  if v_status = 'deleted' then raise exception 'Account already deleted'; end if;
  if v_status = 'suspended' then
    raise exception 'Suspended accounts cannot be deleted. Contact the admins.';
  end if;
  if v_role = 'admin' then
    raise exception 'Admins must be changed to student before deleting';
  end if;

  select coalesce(array_agg(li.storage_path), '{}') into v_paths
    from public.listing_images li
    join public.listings l on l.id = li.listing_id
   where l.seller_id = v_uid;

  delete from public.listing_images
   where listing_id in (select id from public.listings where seller_id = v_uid);
  update public.listings set status = 'deleted' where seller_id = v_uid;
  update public.conversations set status = 'closed'
   where buyer_id = v_uid or seller_id = v_uid;
  delete from public.blocked_users where blocker_id = v_uid or blocked_id = v_uid;

  update public.profiles
     set display_name = 'Deleted user',
         avatar_url = null,
         email = 'deleted-' || v_uid::text || '@deleted.invalid',
         account_status = 'deleted',
         name_confirmed = true
   where id = v_uid;

  return v_paths;
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;