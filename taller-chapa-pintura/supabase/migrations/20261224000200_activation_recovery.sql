
-- Track when an employee completes account activation.
alter table public.profiles
  add column activated_at timestamptz;

-- Replace pending activation codes atomically.
create or replace function public.replace_user_activation_code(
  p_user_id uuid,
  p_code_hash text,
  p_expires_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  target_profile record;
begin
  select role, activated_at
  into target_profile
  from public.profiles
  where id = p_user_id
  for update;

  if not found
    or target_profile.role = 'OWNER'
    or target_profile.activated_at is not null
  then
    return false;
  end if;

  -- Invalidate every previous pending code before inserting the new one.
  update public.user_activation_codes
  set consumed_at = now()
  where user_id = p_user_id
    and consumed_at is null;

  insert into public.user_activation_codes (
    user_id,
    code_hash,
    expires_at
  )
  values (
    p_user_id,
    p_code_hash,
    p_expires_at
  );

  return true;
end;
$$;

revoke all on function public.replace_user_activation_code(uuid, text, timestamptz)
  from public, anon, authenticated;

grant execute on function public.replace_user_activation_code(uuid, text, timestamptz)
  to service_role;
