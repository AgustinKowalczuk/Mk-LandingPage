"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { vehicleSchema } from "@/lib/validation/workshop";

export type VehicleActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

const vehicleIdSchema = z
  .string()
  .uuid("El vehículo seleccionado no es válido.");

const vehicleStatusSchema = z.object({
  id: vehicleIdSchema,
  is_active: z.enum(["true", "false"]).transform((value) => value === "true"),
});

function getVehicleFormData(formData: FormData) {
  return {
    client_id: formData.get("client_id"),
    plate: formData.get("plate"),
    make: formData.get("make"),
    model: formData.get("model"),
    year: formData.get("year"),
    color: formData.get("color"),
    vin: formData.get("vin"),
    notes: formData.get("notes"),
  };
}

// Allows active clients or the vehicle's existing inactive client.
async function canAssignClient(clientId: string, vehicleId?: string) {
  const supabase = await createClient();

  const { data: activeClient, error: activeClientError } = await supabase
    .from("clients")
    .select("id")
    .eq("id", clientId)
    .eq("is_active", true)
    .maybeSingle();

  if (activeClientError) return false;
  if (activeClient) return true;
  if (!vehicleId) return false;

  const { data: vehicle, error: vehicleError } = await supabase
    .from("vehicles")
    .select("client_id")
    .eq("id", vehicleId)
    .maybeSingle();

  return !vehicleError && vehicle?.client_id === clientId;
}

function getDatabaseErrorMessage(error: { code?: string } | null) {
  if (error?.code === "23505") {
    return "Ya existe un vehículo registrado con esa patente.";
  }

  return "No se pudo guardar el vehículo.";
}

// Creates a vehicle linked to an active workshop client.
export async function createVehicleAction(
  _previousState: VehicleActionState,
  formData: FormData,
): Promise<VehicleActionState> {
  const profile = await requireRole(["OWNER", "MANAGER"]);
  const parsed = vehicleSchema.safeParse(getVehicleFormData(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message:
        parsed.error.issues[0]?.message ?? "Revisá los datos ingresados.",
    };
  }

  if (!(await canAssignClient(parsed.data.client_id))) {
    return {
      status: "error",
      message: "Seleccioná un cliente activo.",
    };
  }

  const supabase = await createClient();

  const { error } = await supabase.from("vehicles").insert({
    ...parsed.data,
    created_by: profile.id,
  });

  if (error) {
    return {
      status: "error",
      message: getDatabaseErrorMessage(error),
    };
  }

  revalidatePath("/dashboard/vehicles");

  return {
    status: "success",
    message: "Vehículo registrado correctamente.",
  };
}

// Updates an existing vehicle and its client association.
export async function updateVehicleAction(
  _previousState: VehicleActionState,
  formData: FormData,
): Promise<VehicleActionState> {
  await requireRole(["OWNER", "MANAGER"]);

  const id = vehicleIdSchema.safeParse(formData.get("id"));
  const parsed = vehicleSchema.safeParse(getVehicleFormData(formData));

  if (!id.success) {
    return {
      status: "error",
      message: id.error.issues[0]?.message ?? "El vehículo no es válido.",
    };
  }

  if (!parsed.success) {
    return {
      status: "error",
      message:
        parsed.error.issues[0]?.message ?? "Revisá los datos ingresados.",
    };
  }

  if (!(await canAssignClient(parsed.data.client_id, id.data))) {
    return {
      status: "error",
      message: "Seleccioná un cliente activo.",
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("vehicles")
    .update(parsed.data)
    .eq("id", id.data)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return {
      status: "error",
      message: getDatabaseErrorMessage(error),
    };
  }

  revalidatePath("/dashboard/vehicles");

  return {
    status: "success",
    message: "Vehículo actualizado correctamente.",
  };
}

// Changes the active status without deleting the vehicle.
export async function toggleVehicleStatusAction(
  _previousState: VehicleActionState,
  formData: FormData,
): Promise<VehicleActionState> {
  await requireRole(["OWNER", "MANAGER"]);

  const parsed = vehicleStatusSchema.safeParse({
    id: formData.get("id"),
    is_active: formData.get("is_active"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Los datos no son válidos.",
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("vehicles")
    .update({ is_active: parsed.data.is_active })
    .eq("id", parsed.data.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return {
      status: "error",
      message: "No se pudo cambiar el estado del vehículo.",
    };
  }

  revalidatePath("/dashboard/vehicles");

  return {
    status: "success",
    message: parsed.data.is_active
      ? "Vehículo activado correctamente."
      : "Vehículo desactivado correctamente.",
  };
}
