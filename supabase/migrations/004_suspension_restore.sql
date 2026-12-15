begin;

create or replace function public.admin_set_user_status(p_user_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
  v_admin uuid := (select auth.uid());
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_status not in ('active','suspended') then raise exception 'Invalid status'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'A reason is required'; end if;
  if p_user_id = v_admin then raise exception 'You cannot change your own status'; end if;
  select role into v_role from public.profiles where id = p_user_id for update;
  if v_role is null then raise exception 'User not found'; end if;
  if v_role = 'admin' then raise exception 'Admins cannot be changed here'; end if;

  update public.profiles set account_status = p_status where id = p_user_id;

  if p_status = 'suspended' then
    -- remember each listing's previous status so it can be restored later
    insert into public.moderation_actions (admin_id, target_type, target_id, action, reason)
    select v_admin, 'listing', l.id, 'suspend_hide_' || l.status, 'Hidden because the seller was suspended'
    from public.listings l
    where l.seller_id = p_user_id and l.status in ('active','sold');

    update public.listings set status = 'hidden'
     where seller_id = p_user_id and status in ('active','sold');
  else
    -- restore only listings whose latest action was the suspension hide
    update public.listings l
       set status = case when m.action = 'suspend_hide_sold' then 'sold' else 'active' end
      from (
        select distinct on (target_id) target_id, action
        from public.moderation_actions
        where target_type = 'listing'
        order by target_id, created_at desc
      ) m
     where l.id = m.target_id and l.seller_id = p_user_id
       and l.status = 'hidden' and m.action like 'suspend_hide_%';
  end if;

  insert into public.moderation_actions (admin_id, target_type, target_id, action, reason)
  values (v_admin, 'user', p_user_id,
          case when p_status = 'suspended' then 'suspend' else 'reactivate' end, btrim(p_reason));
end $$;

commit;