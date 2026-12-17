-- Define the application's available user roles.
create type public.app_role as enum (
  'OWNER',
  'MANAGER',
  'STAFF'
);

-- Store application-specific information for each authenticated user.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.app_role not null default 'STAFF',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_full_name_not_empty
    check (length(trim(full_name)) > 0)
);

alter table public.profiles enable row level security;

grant select on public.profiles to authenticated;
revoke all on public.profiles from anon;

-- Return the active role of the authenticated user.
create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = (select auth.uid())
    and is_active = true
  limit 1;
$$;

-- Check whether the authenticated user is an active owner.
create or replace function public.is_active_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'OWNER'
      and is_active = true
  );
$$;

-- Allow the first authenticated account to claim the OWNER role exactly once.
create or replace function public.bootstrap_first_owner(
  p_full_name text
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  created_profile public.profiles;
  current_user_id uuid;
begin
  current_user_id := auth.uid();

  if current_user_id is null then
    raise exception 'AUTHENTICATION_REQUIRED';
  end if;

  if p_full_name is null or length(trim(p_full_name)) = 0 then
    raise exception 'INVALID_FULL_NAME';
  end if;

  perform pg_advisory_xact_lock(72026017);

  if exists (
    select 1
    from public.profiles
    where role = 'OWNER'
  ) then
    raise exception 'OWNER_ALREADY_CONFIGURED';
  end if;

  if exists (
    select 1
    from public.profiles
    where id = current_user_id
  ) then
    raise exception 'PROFILE_ALREADY_EXISTS';
  end if;

  insert into public.profiles (
    id,
    full_name,
    role
  )
  values (
    current_user_id,
    trim(p_full_name),
    'OWNER'
  )
  returning * into created_profile;

  return created_profile;
end;
$$;

revoke all on function public.current_app_role() from public, anon;
revoke all on function public.is_active_owner() from public, anon;
revoke all on function public.bootstrap_first_owner(text) from public, anon;

grant execute on function public.current_app_role() to authenticated;
grant execute on function public.is_active_owner() to authenticated;
grant execute on function public.bootstrap_first_owner(text) to authenticated;

-- Users can read their own profile; active owners can read all profiles.
create policy "profiles_select_own_or_owner"
on public.profiles
for select
to authenticated
using (
  id = (select auth.uid())
  or (select public.is_active_owner())
);