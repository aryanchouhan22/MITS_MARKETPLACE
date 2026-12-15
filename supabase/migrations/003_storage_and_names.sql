begin;

-- ===== Display names: confirmed by the user, never copied from Google =====
alter table public.profiles add column name_confirmed boolean not null default false;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, lower(new.email), 'Student');
  return new;
end $$;

update public.profiles set display_name = 'Student' where name_confirmed = false;

-- Profile columns can now only change through functions
revoke update on table public.profiles from authenticated;

create function public.confirm_display_name(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare n text := btrim(coalesce(p_name, ''));
begin
  if not public.is_eligible() then raise exception 'Not eligible'; end if;
  if char_length(n) not between 2 and 50 then
    raise exception 'Name must be 2 to 50 characters';
  end if;
  if n ~ '[0-9]{3,}' or n like '%@%' then
    raise exception 'Use your name without ID numbers or email';
  end if;
  update public.profiles set display_name = n, name_confirmed = true
   where id = (select auth.uid());
end $$;
revoke all on function public.confirm_display_name(text) from public, anon;
grant execute on function public.confirm_display_name(text) to authenticated;

-- ===== Photo bucket =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 3145728,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create function public.photo_is_referenced(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listing_images where storage_path = p);
$$;
revoke all on function public.photo_is_referenced(text) from public, anon;
grant execute on function public.photo_is_referenced(text) to authenticated;

create policy "Eligible students upload to own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_eligible())
  );

create policy "Students delete own unused photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'listing-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not public.photo_is_referenced(name)
  );

commit;