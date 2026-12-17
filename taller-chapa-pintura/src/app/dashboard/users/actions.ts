"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireRole, getCurrentUser } from "@/lib/auth/dal";
import { createAdminClient } from "@/lib/supabase/admin";

const createUserSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Ingresá un nombre de al menos 2 caracteres.")
    .max(100),
  email: z.string().trim().toLowerCase().email("Ingresá un email válido."),
  role: z.enum(["MANAGER", "STAFF"]),
});

const userIdSchema = z.string().uuid("Usuario inválido.");

const roleSchema = z.enum(["MANAGER", "STAFF"]);

type ActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

const errorState = (message: string): ActionState => ({
  status: "error",
  message,
});

export async function createUserAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["OWNER"]);

  const parsed = createUserSchema.safeParse({
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return errorState(
      parsed.error.issues[0]?.message ?? "Revisá los datos ingresados.",
    );
  }

  const { full_name, email, role } = parsed.data;
  const supabase = createAdminClient();

  const { data: invitation, error: invitationError } =
    await supabase.auth.admin.inviteUserByEmail(email, {
      data: { full_name },
    });

  if (invitationError || !invitation.user) {
    return errorState(
      invitationError?.message.includes("already")
        ? "Ya existe una cuenta registrada con ese email."
        : "No se pudo enviar la invitación. Verificá la configuración de correo de Supabase.",
    );
  }

  const { error: profileError } = await supabase.from("profiles").insert({
    id: invitation.user.id,
    full_name,
    role,
    is_active: true,
  });

  if (profileError) {
    await supabase.auth.admin.deleteUser(invitation.user.id);
    return errorState("No se pudo crear el perfil. La cuenta fue cancelada.");
  }

  revalidatePath("/dashboard/users");

  return {
    status: "success",
    message: `Invitación enviada a ${email}.`,
  };
}

export async function updateUserRoleAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["OWNER"]);

  const userId = userIdSchema.safeParse(formData.get("userId"));
  const role = roleSchema.safeParse(formData.get("role"));

  if (!userId.success || !role.success) {
    return errorState("Los datos enviados no son válidos.");
  }

  const currentUser = await getCurrentUser();

  if (!currentUser || currentUser.id === userId.data) {
    return errorState("No podés modificar tu propio usuario.");
  }

  const supabase = createAdminClient();

  const { data: target, error: targetError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId.data)
    .maybeSingle();

  if (targetError || !target) {
    return errorState("No se encontró el usuario.");
  }

  if (target.role === "OWNER") {
    return errorState("No se puede modificar el rol del propietario.");
  }

  const { error } = await supabase
    .from("profiles")
    .update({ role: role.data })
    .eq("id", userId.data);

  if (error) {
    return errorState("No se pudo actualizar el rol.");
  }

  revalidatePath("/dashboard/users");

  return {
    status: "success",
    message: "Rol actualizado correctamente.",
  };
}

export async function toggleUserStatusAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(["OWNER"]);

  const userId = userIdSchema.safeParse(formData.get("userId"));
  const isActiveValue = formData.get("is_active");

  if (
    !userId.success ||
    (isActiveValue !== "true" && isActiveValue !== "false")
  ) {
    return errorState("Los datos enviados no son válidos.");
  }

  const currentUser = await getCurrentUser();

  if (!currentUser || currentUser.id === userId.data) {
    return errorState("No podés desactivar tu propio usuario.");
  }

  const supabase = createAdminClient();

  const { data: target, error: targetError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId.data)
    .maybeSingle();

  if (targetError || !target) {
    return errorState("No se encontró el usuario.");
  }

  if (target.role === "OWNER") {
    return errorState("No se puede modificar el estado del propietario.");
  }

  const isActive = isActiveValue === "true";

  const { error } = await supabase
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", userId.data);

  if (error) {
    return errorState("No se pudo actualizar el estado del usuario.");
  }

  revalidatePath("/dashboard/users");

  return {
    status: "success",
    message: isActive
      ? "Usuario activado correctamente."
      : "Usuario desactivado correctamente.",
  };
}
