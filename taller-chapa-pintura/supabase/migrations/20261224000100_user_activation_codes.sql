-- Store one-time activation codes for newly created users.
create table public.user_activation_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),

  constraint user_activation_codes_attempts_non_negative
    check (attempts >= 0)
);

create unique index user_activation_codes_one_pending_per_user
  on public.user_activation_codes(user_id)
  where consumed_at is null;

create index user_activation_codes_expiration_idx
  on public.user_activation_codes(expires_at);

alter table public.user_activation_codes enable row level security;

-- Activation codes are accessible only through trusted server-side operations.
revoke all on public.user_activation_codes from public, anon, authenticated;
grant all on public.user_activation_codes to service_role;

-- Atomically validate and consume an activation code.
create or replace function public.consume_user_activation_code(
  p_email text,
  p_code_hash text
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  activation record;
begin
  select
    c.id,
    c.user_id,
    c.code_hash,
    c.expires_at,
    c.attempts
  into activation
  from public.user_activation_codes c
  join auth.users u on u.id = c.user_id
  where lower(u.email) = lower(trim(p_email))
    and c.consumed_at is null
  order by c.created_at desc
  limit 1
  for update of c;

  if not found then
    return null;
  end if;

  if activation.expires_at <= now() or activation.attempts >= 5 then
    return null;
  end if;

  update public.user_activation_codes
  set attempts = attempts + 1
  where id = activation.id;

  if activation.code_hash <> p_code_hash then
    return null;
  end if;

  update public.user_activation_codes
  set consumed_at = now()
  where id = activation.id;

  return activation.user_id;
end;
$$;

revoke all on function public.consume_user_activation_code(text, text)
  from public, anon, authenticated;

grant execute on function public.consume_user_activation_code(text, text)
  to service_role;