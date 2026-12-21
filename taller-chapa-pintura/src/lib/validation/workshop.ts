import { z } from "zod";

const optionalText = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.string().trim().optional(),
);

const optionalYear = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.coerce.number().int().min(1886).max(2100).optional(),
);

// -----------------------------------------------------------------------------
// CLIENTS
// -----------------------------------------------------------------------------

export const clientSchema = z.object({
  full_name: z.string().trim().min(1, "El nombre del cliente es obligatorio."),
  phone: z.string().trim().min(1, "El teléfono del cliente es obligatorio."),
  email: z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().trim().email("Ingresá un email válido.").optional(),
  ),
  document_number: optionalText,
  address: optionalText,
  notes: optionalText,
});

// -----------------------------------------------------------------------------
// VEHICLES
// -----------------------------------------------------------------------------

export const vehicleSchema = z.object({
  client_id: z.string().uuid("Seleccioná un cliente válido."),
  plate: z.string().trim().min(1, "La patente es obligatoria."),
  make: z.string().trim().min(1, "La marca es obligatoria."),
  model: z.string().trim().min(1, "El modelo es obligatorio."),
  year: optionalYear,
  color: optionalText,
  vin: optionalText,
  notes: optionalText,
});

// -----------------------------------------------------------------------------
// EMPLOYEES
// -----------------------------------------------------------------------------

export const employeeSchema = z.object({
  full_name: z.string().trim().min(1, "El nombre del empleado es obligatorio."),
  profile_id: z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.string().uuid("El perfil seleccionado no es válido.").optional(),
  ),
  phone: optionalText,
  notes: optionalText,
});

// -----------------------------------------------------------------------------
// EMPLOYEE SKILLS
// -----------------------------------------------------------------------------

export const employeeSkillCodes = [
  "PREPARADOR",
  "CHAPISTA",
  "PINTOR",
  "DETALLISTA",
  "PULIDOR",
  "SOLDADOR",
  "MICROBOLLERO",
] as const;

export const employeeSkillCodeSchema = z.enum(employeeSkillCodes);

export const employeeSkillAssignmentSchema = z.object({
  employee_id: z.string().uuid("Seleccioná un empleado válido."),
  skill_id: z.string().uuid("Seleccioná una especialidad válida."),
  notes: optionalText,
});

// -----------------------------------------------------------------------------
// JOBS
// -----------------------------------------------------------------------------

export const jobStatuses = [
  "RECEIVED",
  "IN_PROGRESS",
  "WAITING_FOR_PARTS",
  "COMPLETED",
  "DELIVERED",
  "CANCELLED",
] as const;

export const jobStatusSchema = z.enum(jobStatuses);

export const jobSchema = z.object({
  client_id: z.string().uuid("Seleccioná un cliente válido."),
  vehicle_id: z.string().uuid("Seleccioná un vehículo válido."),
  description: z
    .string()
    .trim()
    .min(1, "La descripción del trabajo es obligatoria."),
  status: jobStatusSchema.optional(),
  estimated_delivery_at: optionalText,
  notes: optionalText,
});

// -----------------------------------------------------------------------------
// JOB STAGES
// -----------------------------------------------------------------------------

export const jobStageStatuses = [
  "PENDING",
  "IN_PROGRESS",
  "BLOCKED",
  "COMPLETED",
] as const;

export const jobStageStatusSchema = z.enum(jobStageStatuses);

export const stageTypeCodes = [
  "PREPARATION",
  "BODYWORK",
  "PAINTING",
  "DETAILING",
  "POLISHING",
  "WELDING",
  "DENT_REPAIR",
] as const;

export const stageTypeCodeSchema = z.enum(stageTypeCodes);

export const jobStageSchema = z.object({
  job_id: z.string().uuid("Seleccioná un trabajo válido."),
  stage_type_id: z.string().uuid("Seleccioná una etapa válida."),
  position: z.coerce
    .number()
    .int()
    .positive("La posición debe ser un número entero positivo."),
  status: jobStageStatusSchema.optional(),
  notes: optionalText,
});

// -----------------------------------------------------------------------------
// JOB STAGE ASSIGNMENTS
// -----------------------------------------------------------------------------

export const jobStageAssignmentSchema = z.object({
  job_stage_id: z.string().uuid("Seleccioná una etapa válida."),
  employee_id: z.string().uuid("Seleccioná un empleado válido."),
  notes: optionalText,
});
