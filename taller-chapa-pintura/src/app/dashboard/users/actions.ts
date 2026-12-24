"use server";

import { createHash, randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";

import { requireRole, getCurrentUser } from "@/lib/auth/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  createUserSchema,
  roleSchema,
  toggleUserStatusSchema,
  userIdSchema,
} from "@/lib/validation/users";

type ActionState = {
  status: "idle" | "success" | "error";
  message: string;
  activationCode?: string;
};

const errorState = (message: string): ActionState => ({
  status: "error",
  message,
});

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateActivationCode() {
  const rawCode = Array.from(
    { length: 12 },
    () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
  ).join("");

  return `${rawCode.slice(0, 4)}-${rawCode.slice(4, 8)}-${rawCode.slice(8)}`;
}

function hashActivationCode(code: string) {
  return createHash("sha256")
    .update(code.replace(/-/g, "").toUpperCase())
    .digest("hex");
}

export async function createUserAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // Only the owner can create employee accounts.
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

  const { data: created, error: createError } =
    await supabase.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { full_name },
    });

  if (createError || !created.user) {
    console.error("[createUserAction] Account creation failed:", {
      message: createError?.message,
      code: createError?.code,
      status: createError?.status,
    });

    if (
      createError?.code === "email_exists" ||
      createError?.message.toLowerCase().includes("already")
    ) {
      return errorState("Ya existe una cuenta registrada con ese email.");
    }

    return errorState(
      "No se pudo crear la cuenta. Revisá los registros del servidor.",
    );
  }

  const userId = created.user.id;

  const { error: profileError } = await supabase.from("profiles").insert({
    id: userId,
    full_name,
    role,
    is_active: true,
  });

  if (profileError) {
    await supabase.auth.admin.deleteUser(userId);
    console.error("[createUserAction] Profile creation failed:", profileError);
    return errorState("No se pudo crear el perfil. La cuenta fue cancelada.");
  }

  const activationCode = generateActivationCode();
  const codeHash = hashActivationCode(activationCode);

  const { error: activationError } = await supabase
    .from("user_activation_codes")
    .insert({
      user_id: userId,
      code_hash: codeHash,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });

  if (activationError) {
    await supabase.auth.admin.deleteUser(userId);
    console.error("[createUserAction] Activation code creation failed:", {
      message: activationError.message,
      code: activationError.code,
    });
    return errorState("No se pudo generar el código. La cuenta fue cancelada.");
  }

  revalidatePath("/dashboard/users");

  return {
    status: "success",
    message: `Usuario creado. Compartí el código de activación con ${email}.`,
    activationCode,
  };
}

export async function regenerateUserActivationCodeAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // Only the owner can regenerate pending employee activation codes.
  await requireRole(["OWNER"]);

  const userId = userIdSchema.safeParse(formData.get("userId"));

  if (!userId.success) {
    return errorState("El usuario seleccionado no es válido.");
  }

  const activationCode = generateActivationCode();
  const codeHash = hashActivationCode(activationCode);
  const supabase = createAdminClient();

  const { data: replaced, error } = await supabase.rpc(
    "replace_user_activation_code",
    {
      p_user_id: userId.data,
      p_code_hash: codeHash,
      p_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    },
  );

  if (error) {
    console.error("[regenerateUserActivationCodeAction] Failed:", {
      message: error.message,
      code: error.code,
    });

    return errorState("No se pudo regenerar el código.");
  }

  if (!replaced) {
    return errorState(
      "Esta cuenta ya fue activada o no permite regenerar códigos.",
    );
  }

  revalidatePath("/dashboard/users");

  return {
    status: "success",
    message: "Nuevo código generado. El anterior quedó invalidado.",
    activationCode,
  };
}

export async function updateUserRoleAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // Only the owner can change employee roles.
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
  // Only the owner can activate or deactivate employee accounts.
  await requireRole(["OWNER"]);

  const userId = userIdSchema.safeParse(formData.get("userId"));
  const isActiveValue = toggleUserStatusSchema.safeParse(
    formData.get("is_active"),
  );

  if (!userId.success || !isActiveValue.success) {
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

  const isActive = isActiveValue.data === "true";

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
