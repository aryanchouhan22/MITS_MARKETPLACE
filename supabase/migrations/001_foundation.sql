begin;

-- ===== Private settings (no API access) =====
create table public.app_settings (key text primary key, value text not null);
alter table public.app_settings enable row level security;
revoke all on table public.app_settings from anon, authenticated;
insert into public.app_settings values ('allowed_email_domain', 'mitsgwl.ac.in');

-- ===== Categories =====
create table public.categories (
  id smallint generated always as identity primary key,
  name text not null unique,
  slug text not null unique,
  is_active boolean not null default true
);
insert into public.categories (name, slug) values
  ('Books','books'), ('Electronics','electronics'), ('Furniture','furniture'),
  ('Cycles','cycles'), ('Hostel Essentials','hostel-essentials'), ('Others','others');
alter table public.categories enable row level security;
revoke all on table public.categories from anon, authenticated;
grant select on public.categories to anon, authenticated;
create policy "Anyone reads active categories" on public.categories
  for select to anon, authenticated using (is_active);

-- ===== Profiles (no cascade link to auth, so deletion keeps a tombstone) =====
create table public.profiles (
  id uuid primary key,
  email text not null,
  display_name text not null default 'Student'
    check (char_length(display_name) between 1 and 50),
  avatar_url text check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 500)),
  role text not null default 'student' check (role in ('student','admin')),
  account_status text not null default 'active'
    check (account_status in ('active','suspended','deleted')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- ===== Eligibility helpers =====
create function public.is_eligible() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.account_status = 'active'
      and p.email not like '%@%@%'
      and split_part(lower(p.email), '@', 2) =
          (select value from public.app_settings where key = 'allowed_email_domain')
  );
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_eligible() and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

revoke all on function public.is_eligible() from public, anon;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_eligible() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ===== Profile policies and column limits =====
revoke all on table public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

create policy "Read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Admins read profiles" on public.profiles
  for select to authenticated using ((select public.is_admin()));
create policy "Update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and (select public.is_eligible()))
  with check (id = (select auth.uid()));

-- ===== Create profile automatically on signup =====
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id, lower(new.email),
    coalesce(nullif(left(trim(coalesce(new.raw_user_meta_data->>'full_name','')), 50), ''), 'Student')
  );
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== Signup hook: only the allowed domain =====
create function public.hook_restrict_signup_domain(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(event->'user'->>'email');
  d text;
begin
  select value into d from public.app_settings where key = 'allowed_email_domain';
  if e is null or e like '%@%@%' or split_part(e, '@', 2) <> d then
    return jsonb_build_object('error', jsonb_build_object(
      'message', 'Only MITS student Google accounts can sign up.',
      'http_code', 403));
  end if;
  return '{}'::jsonb;
end $$;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_restrict_signup_domain(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_restrict_signup_domain(jsonb) from authenticated, anon, public;

-- ===== Listings =====
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id),
  category_id smallint not null references public.categories(id),
  title text not null check (char_length(title) between 3 and 100),
  description text not null check (char_length(description) between 10 and 2000),
  price numeric(10,2) not null check (price >= 0),
  currency char(3) not null default 'INR' check (currency = 'INR'),
  condition text not null check (condition in ('new','like_new','good','fair','for_parts')),
  area_label text check (area_label is null or char_length(area_label) <= 60),
  status text not null default 'active'
    check (status in ('active','sold','hidden','removed','deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index listings_browse_idx on public.listings (status, category_id, created_at desc);
create index listings_seller_idx on public.listings (seller_id);

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger listings_updated_at before update on public.listings
  for each row execute function public.set_updated_at();

alter table public.listings enable row level security;
revoke all on table public.listings from anon, authenticated;
grant select on public.listings to anon, authenticated;
grant update (category_id, title, description, price, condition, area_label)
  on public.listings to authenticated;

create policy "Public reads active and sold" on public.listings
  for select to anon, authenticated using (status in ('active','sold'));
create policy "Owner reads own" on public.listings
  for select to authenticated
  using (seller_id = (select auth.uid()) and status <> 'deleted');
create policy "Admin reads all" on public.listings
  for select to authenticated using ((select public.is_admin()));
create policy "Owner edits own live listing" on public.listings
  for update to authenticated
  using (seller_id = (select auth.uid()) and status in ('active','sold') and (select public.is_eligible()))
  with check (seller_id = (select auth.uid()) and status in ('active','sold'));

-- ===== Listing images =====
create table public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  storage_path text not null unique,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);
create index listing_images_listing_idx on public.listing_images (listing_id);
alter table public.listing_images enable row level security;
revoke all on table public.listing_images from anon, authenticated;
grant select on public.listing_images to anon, authenticated;
create policy "Images follow listing visibility" on public.listing_images
  for select to anon, authenticated
  using (exists (select 1 from public.listings l where l.id = listing_images.listing_id));

-- ===== Seller names for visible listings only =====
create view public.public_profiles as
  select p.id, p.display_name, p.avatar_url
  from public.profiles p
  where exists (
    select 1 from public.listings l
    where l.seller_id = p.id and l.status in ('active','sold')
  );
revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to anon, authenticated;

-- ===== Create listing (photos must be uploaded to your own folder first) =====
create function public.create_listing(
  p_title text, p_description text, p_price numeric, p_condition text,
  p_area_label text, p_category_id smallint, p_image_paths text[]
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
begin
  if not public.is_eligible() then raise exception 'Not eligible'; end if;
  if coalesce(array_length(p_image_paths, 1), 0) not between 1 and 4 then
    raise exception 'Add 1 to 4 photos';
  end if;
  if exists (
    select 1 from unnest(p_image_paths) as x
    where x not like (v_uid::text || '/%') or x like '%..%'
  ) then raise exception 'Invalid photo path'; end if;
  if (select count(*) from public.listings
      where seller_id = v_uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Daily listing limit reached';
  end if;
  if not exists (select 1 from public.categories where id = p_category_id and is_active) then
    raise exception 'Invalid category';
  end if;

  insert into public.listings (seller_id, category_id, title, description, price, condition, area_label)
  values (v_uid, p_category_id, trim(p_title), trim(p_description), p_price,
          p_condition, nullif(trim(p_area_label), ''))
  returning id into v_id;

  insert into public.listing_images (listing_id, storage_path, sort_order)
  select v_id, t.path, (t.ord - 1)::smallint
  from unnest(p_image_paths) with ordinality as t(path, ord);

  return v_id;
end $$;

-- ===== Seller status changes: sold, relist, delete =====
create function public.change_my_listing_status(p_id uuid, p_new text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_old text;
begin
  if not public.is_eligible() then raise exception 'Not eligible'; end if;
  if p_new not in ('active','sold','deleted') then raise exception 'Invalid status'; end if;
  select status into v_old from public.listings
    where id = p_id and seller_id = (select auth.uid()) for update;
  if v_old is null or v_old not in ('active','sold') then
    raise exception 'Listing cannot be changed';
  end if;
  if v_old <> p_new then
    update public.listings set status = p_new where id = p_id;
  end if;
end $$;

revoke all on function public.create_listing(text,text,numeric,text,text,smallint,text[]) from public, anon;
revoke all on function public.change_my_listing_status(uuid,text) from public, anon;
grant execute on function public.create_listing(text,text,numeric,text,text,smallint,text[]) to authenticated;
grant execute on function public.change_my_listing_status(uuid,text) to authenticated;

commit;