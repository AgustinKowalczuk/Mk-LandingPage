"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { clientSchema } from "@/lib/validation/workshop";

export type ClientActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

const clientIdSchema = z.string().uuid("El cliente seleccionado no es válido.");

const clientStatusSchema = z.object({
  id: clientIdSchema,
  is_active: z.enum(["true", "false"]).transform((value) => value === "true"),
});

function getClientFormData(formData: FormData) {
  return {
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    document_number: formData.get("document_number"),
    address: formData.get("address"),
    notes: formData.get("notes"),
  };
}

// Creates a client for the authenticated workshop.
export async function createClientAction(
  _previousState: ClientActionState,
  formData: FormData,
): Promise<ClientActionState> {
  const profile = await requireRole(["OWNER", "MANAGER"]);
  const parsed = clientSchema.safeParse(getClientFormData(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message:
        parsed.error.issues[0]?.message ?? "Revisá los datos ingresados.",
    };
  }

  const supabase = await createClient();

  const { error } = await supabase.from("clients").insert({
    ...parsed.data,
    created_by: profile.id,
  });

  if (error) {
    return {
      status: "error",
      message: "No se pudo crear el cliente.",
    };
  }

  revalidatePath("/dashboard/clients");

  return {
    status: "success",
    message: "Cliente creado correctamente.",
  };
}

// Updates the editable information of an existing client.
export async function updateClientAction(
  _previousState: ClientActionState,
  formData: FormData,
): Promise<ClientActionState> {
  await requireRole(["OWNER", "MANAGER"]);

  const id = clientIdSchema.safeParse(formData.get("id"));
  const parsed = clientSchema.safeParse(getClientFormData(formData));

  if (!id.success) {
    return {
      status: "error",
      message:
        id.error.issues[0]?.message ?? "El cliente seleccionado no es válido.",
    };
  }

  if (!parsed.success) {
    return {
      status: "error",
      message:
        parsed.error.issues[0]?.message ?? "Revisá los datos ingresados.",
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("clients")
    .update(parsed.data)
    .eq("id", id.data)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return {
      status: "error",
      message: "No se pudo actualizar el cliente.",
    };
  }

  revalidatePath("/dashboard/clients");

  return {
    status: "success",
    message: "Cliente actualizado correctamente.",
  };
}

// Changes the active status without deleting the client.
export async function toggleClientStatusAction(
  _previousState: ClientActionState,
  formData: FormData,
): Promise<ClientActionState> {
  await requireRole(["OWNER", "MANAGER"]);

  const parsed = clientStatusSchema.safeParse({
    id: formData.get("id"),
    is_active: formData.get("is_active"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        parsed.error.issues[0]?.message ?? "Los datos enviados no son válidos.",
    };
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("clients")
    .update({ is_active: parsed.data.is_active })
    .eq("id", parsed.data.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return {
      status: "error",
      message: "No se pudo cambiar el estado del cliente.",
    };
  }

  revalidatePath("/dashboard/clients");

  return {
    status: "success",
    message: parsed.data.is_active
      ? "Cliente activado correctamente."
      : "Cliente desactivado correctamente.",
  };
}
