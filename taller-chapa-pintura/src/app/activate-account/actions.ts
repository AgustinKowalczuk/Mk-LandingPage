"use server";

import { createHash } from "node:crypto";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";

type ActivationState = {
  status: "idle" | "success" | "error";
  message: string;
};

const activationSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Ingresá un email válido."),
    code: z
      .string()
      .trim()
      .regex(
        /^[A-HJ-NP-Z2-9]{4}-?[A-HJ-NP-Z2-9]{4}-?[A-HJ-NP-Z2-9]{4}$/i,
        "Ingresá un código de activación válido.",
      ),
    password: z
      .string()
      .min(8, "La contraseña debe tener al menos 8 caracteres."),
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Las contraseñas no coinciden.",
    path: ["confirm_password"],
  });

const errorState = (message: string): ActivationState => ({
  status: "error",
  message,
});

export async function activateAccountAction(
  _previousState: ActivationState,
  formData: FormData,
): Promise<ActivationState> {
  // Validate the activation details before accessing the admin API.
  const parsed = activationSchema.safeParse({
    email: formData.get("email"),
    code: formData.get("code"),
    password: formData.get("password"),
    confirm_password: formData.get("confirm_password"),
  });

  if (!parsed.success) {
    return errorState(
      parsed.error.issues[0]?.message ?? "Revisá los datos ingresados.",
    );
  }

  const { email, code, password } = parsed.data;

  const codeHash = createHash("sha256")
    .update(code.replace(/-/g, "").toUpperCase())
    .digest("hex");

  const supabase = createAdminClient();

  const { data: userId, error: consumeError } = await supabase.rpc(
    "consume_user_activation_code",
    {
      p_email: email,
      p_code_hash: codeHash,
    },
  );

  if (consumeError) {
    console.error("[activateAccountAction] Code validation failed:", {
      message: consumeError.message,
      code: consumeError.code,
    });

    return errorState("No se pudo validar el código. Intentá nuevamente.");
  }

  if (!userId) {
    return errorState(
      "El código no es válido, venció o alcanzó el límite de intentos. Contactá al propietario.",
    );
  }

  const { error: passwordError } = await supabase.auth.admin.updateUserById(
    userId,
    { password },
  );

  if (passwordError) {
    console.error("[activateAccountAction] Password update failed:", {
      message: passwordError.message,
      code: passwordError.code,
    });

    // Restore the code so the employee can retry if password setup failed.
    await supabase
      .from("user_activation_codes")
      .update({ consumed_at: null })
      .eq("user_id", userId);

    return errorState(
      "No se pudo establecer la contraseña. Intentá nuevamente.",
    );
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ activated_at: new Date().toISOString() })
    .eq("id", userId);

  if (profileError) {
    console.error("[activateAccountAction] Profile activation update failed:", {
      message: profileError.message,
      code: profileError.code,
    });
  }

  return {
    status: "success",
    message: "Cuenta activada correctamente. Ya podés iniciar sesión.",
  };
}
