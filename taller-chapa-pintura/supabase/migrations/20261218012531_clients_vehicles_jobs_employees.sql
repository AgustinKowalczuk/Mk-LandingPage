-- Creates the workshop's operational, employee, and production data model.

begin;

-- ---------------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------------

create type public.job_status as enum (
  'RECEIVED',
  'IN_PROGRESS',
  'WAITING_FOR_PARTS',
  'COMPLETED',
  'DELIVERED',
  'CANCELLED'
);

create type public.job_stage_status as enum (
  'PENDING',
  'IN_PROGRESS',
  'BLOCKED',
  'COMPLETED'
);

-- ---------------------------------------------------------------------------
-- UPDATED_AT
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- AUTHORIZATION HELPERS
-- ---------------------------------------------------------------------------

create or replace function public.can_manage_workshop()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() in ('OWNER', 'MANAGER'), false);
$$;

-- ---------------------------------------------------------------------------
-- CLIENTS
-- ---------------------------------------------------------------------------

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  document_number text,
  address text,
  notes text,
  is_active boolean not null default true,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint clients_full_name_not_empty
    check (length(trim(full_name)) > 0),

  constraint clients_phone_not_empty
    check (length(trim(phone)) > 0)
);

create index clients_full_name_idx
  on public.clients (lower(full_name));

create index clients_phone_idx
  on public.clients (phone);

-- ---------------------------------------------------------------------------
-- VEHICLES
-- ---------------------------------------------------------------------------

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id),
  plate text not null,
  make text not null,
  model text not null,
  year integer,
  color text,
  vin text,
  notes text,
  is_active boolean not null default true,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint vehicles_plate_not_empty
    check (length(trim(plate)) > 0),

  constraint vehicles_make_not_empty
    check (length(trim(make)) > 0),

  constraint vehicles_model_not_empty
    check (length(trim(model)) > 0),

  constraint vehicles_year_valid
    check (year is null or year between 1886 and 2100)
);

create unique index vehicles_plate_normalized_uidx
  on public.vehicles (
    regexp_replace(upper(plate), '[^A-Z0-9]', '', 'g')
  );

create index vehicles_client_id_idx
  on public.vehicles (client_id);

-- ---------------------------------------------------------------------------
-- EMPLOYEES
-- ---------------------------------------------------------------------------

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id),
  full_name text not null,
  phone text,
  notes text,
  is_active boolean not null default true,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint employees_full_name_not_empty
    check (length(trim(full_name)) > 0)
);

create index employees_full_name_idx
  on public.employees (lower(full_name));

-- ---------------------------------------------------------------------------
-- EMPLOYEE SKILLS
-- ---------------------------------------------------------------------------

create table public.employee_skills (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  created_at timestamptz not null default now(),

  constraint employee_skills_code_not_empty
    check (length(trim(code)) > 0)
);

insert into public.employee_skills (code, name, description)
values
  ('PREPARADOR', 'Preparador', 'Preparación de piezas, lijado y masillado.'),
  ('CHAPISTA', 'Chapista', 'Reparaciones y trabajos de chapa.'),
  ('PINTOR', 'Pintor', 'Preparación de colores y pintado de piezas.'),
  ('DETALLISTA', 'Detallista', 'Limpieza de interiores y lavado.'),
  ('PULIDOR', 'Pulidor', 'Pulidos y tratamientos de pintura.'),
  ('SOLDADOR', 'Soldador', 'Soldadura de plástico y metales.'),
  ('MICROBOLLERO', 'Microbollero', 'Tratamiento de pequeñas abolladuras.');

create table public.employee_skill_assignments (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id),
  skill_id uuid not null references public.employee_skills(id),
  assigned_by uuid not null references public.profiles(id),
  assigned_at timestamptz not null default now(),
  revoked_by uuid references public.profiles(id),
  revoked_at timestamptz,
  notes text,

  constraint employee_skill_revocation_consistent
    check (
      (revoked_at is null and revoked_by is null)
      or (revoked_at is not null and revoked_by is not null)
    )
);

create unique index employee_skill_active_uidx
  on public.employee_skill_assignments (employee_id, skill_id)
  where revoked_at is null;

create index employee_skill_assignments_employee_idx
  on public.employee_skill_assignments (employee_id);

-- Validate and audit employee skill assignments.

create or replace function public.prepare_employee_skill_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_workshop() then
    raise exception 'WORKSHOP_MANAGER_REQUIRED';
  end if;

  perform 1
  from public.employees e
  where e.id = new.employee_id
    and e.is_active = true
  for update;

  if not found then
    raise exception 'ACTIVE_EMPLOYEE_REQUIRED';
  end if;

  new.assigned_by := auth.uid();
  new.assigned_at := now();
  new.revoked_by := null;
  new.revoked_at := null;

  return new;
end;
$$;

create trigger employee_skill_assignment_prepare
before insert on public.employee_skill_assignments
for each row
execute function public.prepare_employee_skill_assignment();

-- ---------------------------------------------------------------------------
-- JOBS
-- ---------------------------------------------------------------------------

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  job_number bigint generated always as identity unique,
  client_id uuid not null references public.clients(id),
  vehicle_id uuid not null references public.vehicles(id),
  description text not null,
  status public.job_status not null default 'RECEIVED',
  received_at timestamptz not null default now(),
  estimated_delivery_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  delivered_at timestamptz,
  notes text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint jobs_description_not_empty
    check (length(trim(description)) > 0)
);

create index jobs_client_id_idx on public.jobs (client_id);
create index jobs_vehicle_id_idx on public.jobs (vehicle_id);
create index jobs_status_idx on public.jobs (status);
create index jobs_received_at_idx on public.jobs (received_at desc);


-- Validate the vehicle's current owner when a job is registered.
-- Lock the vehicle row to prevent concurrent ownership changes during validation.

create or replace function public.validate_job_vehicle_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform 1
  from public.vehicles v
  where v.id = new.vehicle_id
    and v.client_id = new.client_id
  for share;

  if not found then
    raise exception 'VEHICLE_CLIENT_MISMATCH';
  end if;

  return new;
end;
$$;

create trigger jobs_validate_vehicle_owner
before insert or update of vehicle_id, client_id
on public.jobs
for each row
execute function public.validate_job_vehicle_owner();

-- ---------------------------------------------------------------------------
-- JOB STAGES
-- ---------------------------------------------------------------------------

create table public.stage_types (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.stage_types (code, name, description)
values
  ('PREPARATION', 'Preparación', 'Preparación de piezas para reparación y pintura.'),
  ('BODYWORK', 'Chapa', 'Reparación y trabajo de chapa.'),
  ('PAINTING', 'Pintura', 'Preparación de color y pintado.'),
  ('DETAILING', 'Detallado', 'Limpieza interior y lavado.'),
  ('POLISHING', 'Pulido', 'Pulido y tratamiento de pintura.'),
  ('WELDING', 'Soldadura', 'Soldadura de piezas plásticas y metálicas.'),
  ('DENT_REPAIR', 'Microbollero', 'Reparación de pequeñas abolladuras.');

create table public.stage_type_required_skills (
  stage_type_id uuid not null references public.stage_types(id),
  skill_id uuid not null references public.employee_skills(id),
  primary key (stage_type_id, skill_id)
);

insert into public.stage_type_required_skills (stage_type_id, skill_id)
select st.id, es.id
from (
  values
    ('PREPARATION', 'PREPARADOR'),
    ('BODYWORK', 'CHAPISTA'),
    ('PAINTING', 'PINTOR'),
    ('DETAILING', 'DETALLISTA'),
    ('POLISHING', 'PULIDOR'),
    ('WELDING', 'SOLDADOR'),
    ('DENT_REPAIR', 'MICROBOLLERO')
) as mapping(stage_code, skill_code)
join public.stage_types st on st.code = mapping.stage_code
join public.employee_skills es on es.code = mapping.skill_code;

create table public.job_stages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id),
  stage_type_id uuid not null references public.stage_types(id),
  position integer not null,
  status public.job_stage_status not null default 'PENDING',
  notes text,
  started_at timestamptz,
  completed_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint job_stages_position_positive check (position > 0),
  unique (job_id, position)
);

create index job_stages_job_id_idx on public.job_stages (job_id);
create index job_stages_status_idx on public.job_stages (status);

-- ---------------------------------------------------------------------------
-- JOB STAGE ASSIGNMENTS
-- ---------------------------------------------------------------------------

create table public.job_stage_assignments (
  id uuid primary key default gen_random_uuid(),
  job_stage_id uuid not null references public.job_stages(id),
  employee_id uuid not null references public.employees(id),
  assigned_by uuid not null references public.profiles(id),
  assigned_at timestamptz not null default now(),
  ended_at timestamptz,
  notes text
);

create unique index job_stage_assignment_active_uidx
  on public.job_stage_assignments (job_stage_id, employee_id)
  where ended_at is null;

create index job_stage_assignments_employee_idx
  on public.job_stage_assignments (employee_id);

-- Automatically end active assignments when a job stage is completed.

create or replace function public.close_stage_assignments_on_completion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.job_stage_assignments
  set ended_at = now()
  where job_stage_id = new.id
    and ended_at is null;

  return new;
end;
$$;

create trigger job_stages_close_active_assignments
after update of status on public.job_stages
for each row
when (
  old.status is distinct from new.status
  and new.status = 'COMPLETED'
)
execute function public.close_stage_assignments_on_completion();

create or replace function public.can_access_job(p_job_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_manage_workshop()
  or exists (
    select 1
    from public.job_stage_assignments jsa
    join public.job_stages js on js.id = jsa.job_stage_id
    join public.employees e on e.id = jsa.employee_id
    where js.job_id = p_job_id
      and e.profile_id = auth.uid()
  );
$$;

create or replace function public.can_access_client(p_client_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_manage_workshop()
  or exists (
    select 1
    from public.jobs j
    where j.client_id = p_client_id
      and public.can_access_job(j.id)
  );
$$;

create or replace function public.can_access_vehicle(p_vehicle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_manage_workshop()
  or exists (
    select 1
    from public.jobs j
    where j.vehicle_id = p_vehicle_id
      and public.can_access_job(j.id)
  );
$$;



-- Validate that active stage assignments belong to an open job and stage,
-- and that the employee is active and qualified.

create or replace function public.validate_job_stage_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  employee_is_active boolean;
  target_stage_status public.job_stage_status;
  target_job_status public.job_status;
begin
  if tg_op = 'INSERT' then
    if new.ended_at is not null then
      raise exception 'NEW_ASSIGNMENT_CANNOT_BE_ENDED';
    end if;

    new.assigned_by := auth.uid();
    new.assigned_at := now();
  end if;

  -- Historical assignments can be closed without revalidating eligibility.
  if new.ended_at is not null then
    return new;
  end if;

  -- Lock the stage and job to prevent concurrent assignments
  -- while either record is being closed.
  select js.status, j.status
  into target_stage_status, target_job_status
  from public.job_stages js
  join public.jobs j on j.id = js.job_id
  where js.id = new.job_stage_id
  for update of js, j;

  if not found then
    raise exception 'JOB_STAGE_NOT_FOUND';
  end if;

  if target_job_status in ('COMPLETED', 'DELIVERED', 'CANCELLED') then
    raise exception 'JOB_NOT_ACTIVE';
  end if;

  if target_stage_status = 'COMPLETED' then
    raise exception 'JOB_STAGE_ALREADY_COMPLETED';
  end if;

  select e.is_active
  into employee_is_active
  from public.employees e
  where e.id = new.employee_id
  for update;

  if employee_is_active is distinct from true or not exists (
    select 1
    from public.stage_type_required_skills req
    join public.employee_skill_assignments esa
      on esa.skill_id = req.skill_id
      and esa.employee_id = new.employee_id
      and esa.revoked_at is null
    where req.stage_type_id = (
      select js.stage_type_id
      from public.job_stages js
      where js.id = new.job_stage_id
    )
  ) then
    raise exception 'EMPLOYEE_NOT_QUALIFIED_FOR_STAGE';
  end if;

  return new;
end;
$$;


create trigger job_stage_assignment_validate
before insert or update of job_stage_id, employee_id, ended_at
on public.job_stage_assignments
for each row
execute function public.validate_job_stage_assignment();


-- Automatically end active employee assignments when a job is closed.

create or replace function public.close_job_stage_assignments_on_job_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status is distinct from new.status
    and new.status in ('COMPLETED', 'DELIVERED', 'CANCELLED')
  then
    update public.job_stage_assignments jsa
    set ended_at = now()
    from public.job_stages js
    where js.id = jsa.job_stage_id
      and js.job_id = new.id
      and jsa.ended_at is null;
  end if;

  return new;
end;
$$;

create trigger jobs_close_active_assignments
after update of status on public.jobs
for each row
when (new.status in ('COMPLETED', 'DELIVERED', 'CANCELLED'))
execute function public.close_job_stage_assignments_on_job_close();

-- Automatically end active job stage assignments when an employee is deactivated.

create or replace function public.close_employee_stage_assignments_on_deactivation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_active is true and new.is_active is false then
    update public.job_stage_assignments
    set ended_at = now()
    where employee_id = new.id
      and ended_at is null;
  end if;

  return new;
end;
$$;

create trigger employees_close_active_assignments
after update of is_active on public.employees
for each row
when (old.is_active is true and new.is_active is false)
execute function public.close_employee_stage_assignments_on_deactivation();

-- ---------------------------------------------------------------------------
-- STAFF STAGE PROGRESS
-- ---------------------------------------------------------------------------

-- Allows STAFF users to update only the status of their assigned stages.
-- Locks the job and stage before locking the assignment to avoid lock-order
-- conflicts with job closure and assignment termination.

create or replace function public.update_my_job_stage_status(
  p_job_stage_id uuid,
  p_status public.job_stage_status
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_employee_id uuid;
  current_stage_status public.job_stage_status;
  current_job_status public.job_status;
begin
  if public.current_app_role() is distinct from 'STAFF' then
    raise exception 'STAFF_ROLE_REQUIRED';
  end if;

  if p_status is null then
    raise exception 'JOB_STAGE_STATUS_REQUIRED';
  end if;

  select e.id
  into current_employee_id
  from public.employees e
  where e.profile_id = auth.uid()
    and e.is_active = true;

  if current_employee_id is null then
    raise exception 'ACTIVE_EMPLOYEE_PROFILE_REQUIRED';
  end if;

  -- Lock the stage and job before locking the assignment.
  select js.status, j.status
  into current_stage_status, current_job_status
  from public.job_stages js
  join public.jobs j on j.id = js.job_id
  where js.id = p_job_stage_id
  for update of js, j;

  if not found then
    raise exception 'JOB_STAGE_NOT_FOUND';
  end if;

  if current_job_status in ('COMPLETED', 'DELIVERED', 'CANCELLED') then
    raise exception 'JOB_NOT_ACTIVE';
  end if;

  -- Verify and lock the employee's active assignment.
  perform 1
  from public.job_stage_assignments jsa
  where jsa.job_stage_id = p_job_stage_id
    and jsa.employee_id = current_employee_id
    and jsa.ended_at is null
  for update;

  if not found then
    raise exception 'JOB_STAGE_NOT_ASSIGNED_TO_USER';
  end if;

  if not (
    (current_stage_status = 'PENDING' and p_status in ('IN_PROGRESS', 'BLOCKED'))
    or (current_stage_status = 'IN_PROGRESS' and p_status in ('BLOCKED', 'COMPLETED'))
    or (current_stage_status = 'BLOCKED' and p_status = 'IN_PROGRESS')
  ) then
    raise exception 'INVALID_JOB_STAGE_STATUS_TRANSITION';
  end if;

  update public.job_stages
  set
    status = p_status,
    started_at = case
      when p_status = 'IN_PROGRESS' and started_at is null then now()
      else started_at
    end,
    completed_at = case
      when p_status = 'COMPLETED' then now()
      else completed_at
    end,
    updated_at = now()
  where id = p_job_stage_id;
end;
$$;


-- Revoke a skill and end assignments that no longer have any valid qualification.

create or replace function public.revoke_employee_skill(p_assignment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_employee_id uuid;
  target_skill_id uuid;
  target_revoked_at timestamptz;
begin
  if not public.can_manage_workshop() then
    raise exception 'WORKSHOP_MANAGER_REQUIRED';
  end if;

  -- Read the employee ID before acquiring locks.
  select esa.employee_id
  into target_employee_id
  from public.employee_skill_assignments esa
  where esa.id = p_assignment_id;

  if target_employee_id is null then
    raise exception 'EMPLOYEE_SKILL_ASSIGNMENT_NOT_FOUND';
  end if;

  -- Always lock the employee before the skill assignment.
  perform 1
  from public.employees e
  where e.id = target_employee_id
  for update;

  -- Lock and revalidate the skill assignment.
  select esa.skill_id, esa.revoked_at
  into target_skill_id, target_revoked_at
  from public.employee_skill_assignments esa
  where esa.id = p_assignment_id
    and esa.employee_id = target_employee_id
  for update;

  if not found then
    raise exception 'EMPLOYEE_SKILL_ASSIGNMENT_NOT_FOUND';
  end if;

  if target_revoked_at is not null then
    raise exception 'EMPLOYEE_SKILL_ALREADY_REVOKED';
  end if;

  update public.employee_skill_assignments
  set revoked_by = auth.uid(),
      revoked_at = now()
  where id = p_assignment_id;

  -- End assignments only when no remaining active skill qualifies.
  update public.job_stage_assignments jsa
  set ended_at = now()
  from public.job_stages js
  where js.id = jsa.job_stage_id
    and jsa.employee_id = target_employee_id
    and jsa.ended_at is null
    and exists (
      select 1
      from public.stage_type_required_skills req
      where req.stage_type_id = js.stage_type_id
        and req.skill_id = target_skill_id
    )
    and not exists (
      select 1
      from public.stage_type_required_skills req
      join public.employee_skill_assignments active_skill
        on active_skill.skill_id = req.skill_id
       and active_skill.employee_id = target_employee_id
       and active_skill.revoked_at is null
      where req.stage_type_id = js.stage_type_id
    );
end;
$$;

-- Ends an active employee assignment without modifying its audit history.
create or replace function public.end_job_stage_assignment(p_assignment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  assignment_ended_at timestamptz;
begin
  if not public.can_manage_workshop() then
    raise exception 'WORKSHOP_MANAGER_REQUIRED';
  end if;

  select jsa.ended_at
  into assignment_ended_at
  from public.job_stage_assignments jsa
  where jsa.id = p_assignment_id
  for update;

  if not found then
    raise exception 'JOB_STAGE_ASSIGNMENT_NOT_FOUND';
  end if;

  if assignment_ended_at is not null then
    raise exception 'JOB_STAGE_ASSIGNMENT_ALREADY_ENDED';
  end if;

  update public.job_stage_assignments
  set ended_at = now()
  where id = p_assignment_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- UPDATED_AT TRIGGERS
-- ---------------------------------------------------------------------------

create trigger clients_updated_at
before update on public.clients
for each row execute function public.set_updated_at();

create trigger vehicles_updated_at
before update on public.vehicles
for each row execute function public.set_updated_at();

create trigger employees_updated_at
before update on public.employees
for each row execute function public.set_updated_at();

create trigger jobs_updated_at
before update on public.jobs
for each row execute function public.set_updated_at();

create trigger job_stages_updated_at
before update on public.job_stages
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------

alter table public.clients enable row level security;
alter table public.vehicles enable row level security;
alter table public.employees enable row level security;
alter table public.employee_skills enable row level security;
alter table public.employee_skill_assignments enable row level security;
alter table public.jobs enable row level security;
alter table public.stage_types enable row level security;
alter table public.stage_type_required_skills enable row level security;
alter table public.job_stages enable row level security;
alter table public.job_stage_assignments enable row level security;

-- CLIENTS

create policy clients_select
on public.clients for select to authenticated
using (public.can_access_client(id));

create policy clients_insert
on public.clients for insert to authenticated
with check (
  public.can_manage_workshop()
  and created_by = auth.uid()
);

create policy clients_update
on public.clients for update to authenticated
using (public.can_manage_workshop())
with check (public.can_manage_workshop());

-- VEHICLES

create policy vehicles_select
on public.vehicles for select to authenticated
using (public.can_access_vehicle(id));

create policy vehicles_insert
on public.vehicles for insert to authenticated
with check (
  public.can_manage_workshop()
  and created_by = auth.uid()
);

create policy vehicles_update
on public.vehicles for update to authenticated
using (public.can_manage_workshop())
with check (public.can_manage_workshop());

-- EMPLOYEES

create policy employees_select
on public.employees for select to authenticated
using (
  public.can_manage_workshop()
  or profile_id = auth.uid()
);

create policy employees_insert
on public.employees for insert to authenticated
with check (
  public.can_manage_workshop()
  and created_by = auth.uid()
);

create policy employees_update
on public.employees for update to authenticated
using (public.can_manage_workshop())
with check (public.can_manage_workshop());

-- SKILLS

create policy employee_skills_select
on public.employee_skills for select to authenticated
using (true);

create policy employee_skill_assignments_select
on public.employee_skill_assignments for select to authenticated
using (
  public.can_manage_workshop()
  or exists (
    select 1 from public.employees e
    where e.id = employee_id
      and e.profile_id = auth.uid()
  )
);

create policy employee_skill_assignments_insert
on public.employee_skill_assignments for insert to authenticated
with check (
  public.can_manage_workshop()
  and assigned_by = auth.uid()
);

-- STAGE TYPES

create policy stage_types_select
on public.stage_types for select to authenticated
using (true);

create policy stage_type_required_skills_select
on public.stage_type_required_skills for select to authenticated
using (true);

-- JOBS

create policy jobs_select
on public.jobs for select to authenticated
using (public.can_access_job(id));

create policy jobs_insert
on public.jobs for insert to authenticated
with check (
  public.can_manage_workshop()
  and created_by = auth.uid()
);

create policy jobs_update
on public.jobs for update to authenticated
using (public.can_manage_workshop())
with check (public.can_manage_workshop());

-- JOB STAGES

create policy job_stages_select
on public.job_stages for select to authenticated
using (public.can_access_job(job_id));

create policy job_stages_insert
on public.job_stages for insert to authenticated
with check (
  public.can_manage_workshop()
  and created_by = auth.uid()
);

create policy job_stages_update
on public.job_stages for update to authenticated
using (public.can_manage_workshop())
with check (public.can_manage_workshop());

-- JOB STAGE ASSIGNMENTS

create policy job_stage_assignments_select
on public.job_stage_assignments for select to authenticated
using (
  public.can_manage_workshop()
  or exists (
    select 1
    from public.employees e
    where e.id = employee_id
      and e.profile_id = auth.uid()
  )
);

create policy job_stage_assignments_insert
on public.job_stage_assignments for insert to authenticated
with check (
  public.can_manage_workshop()
  and assigned_by = auth.uid()
);

-- ---------------------------------------------------------------------------
-- GRANTS
-- ---------------------------------------------------------------------------

revoke all on public.clients from anon, authenticated;
revoke all on public.vehicles from anon, authenticated;
revoke all on public.employees from anon, authenticated;
revoke all on public.employee_skills from anon, authenticated;
revoke all on public.employee_skill_assignments from anon, authenticated;
revoke all on public.jobs from anon, authenticated;
revoke all on public.stage_types from anon, authenticated;
revoke all on public.stage_type_required_skills from anon, authenticated;
revoke all on public.job_stages from anon, authenticated;
revoke all on public.job_stage_assignments from anon, authenticated;

grant select, insert, update on public.clients to authenticated;
grant select, insert, update on public.vehicles to authenticated;
grant select, insert, update on public.employees to authenticated;
grant select on public.employee_skills to authenticated;
grant select, insert on public.employee_skill_assignments to authenticated;
grant select, insert, update on public.jobs to authenticated;
grant select on public.stage_types to authenticated;
grant select on public.stage_type_required_skills to authenticated;
grant select, insert, update on public.job_stages to authenticated;
grant select, insert on public.job_stage_assignments to authenticated;

revoke all on function public.can_manage_workshop() from public, anon;
revoke all on function public.can_access_job(uuid) from public, anon;
revoke all on function public.can_access_client(uuid) from public, anon;
revoke all on function public.can_access_vehicle(uuid) from public, anon;
revoke all on function public.update_my_job_stage_status(uuid, public.job_stage_status) from public, anon;
revoke all on function public.revoke_employee_skill(uuid) from public, anon;
revoke all on function public.end_job_stage_assignment(uuid) from public, anon;

grant execute on function public.can_manage_workshop() to authenticated;
grant execute on function public.can_access_job(uuid) to authenticated;
grant execute on function public.can_access_client(uuid) to authenticated;
grant execute on function public.can_access_vehicle(uuid) to authenticated;
grant execute on function public.update_my_job_stage_status(uuid, public.job_stage_status) to authenticated;
grant execute on function public.revoke_employee_skill(uuid) to authenticated;
grant execute on function public.end_job_stage_assignment(uuid) to authenticated;

commit;
