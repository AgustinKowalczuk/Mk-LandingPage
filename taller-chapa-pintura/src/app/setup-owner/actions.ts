"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SetupOwnerState = {
  error: string | null;
};

export async function setupOwnerAction(
  _prevState: SetupOwnerState,
  formData: FormData,
): Promise<SetupOwnerState> {
  const fullName = String(formData.get("fullName") ?? "").trim();

  if (fullName.length < 2 || fullName.length > 100) {
    return {
      error: "El nombre debe tener entre 2 y 100 caracteres.",
    };
  }

  const supabase = await createClient();

  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) {
    redirect("/login");
  }

  const { error } = await supabase.rpc("bootstrap_first_owner", {
    p_full_name: fullName,
  });

  if (error) {
    if (error.message.includes("OWNER_ALREADY_CONFIGURED")) {
      return {
        error: "El propietario inicial ya fue configurado.",
      };
    }

    if (error.message.includes("PROFILE_ALREADY_EXISTS")) {
      return {
        error: "Esta cuenta ya tiene un perfil configurado.",
      };
    }

    return {
      error: "No se pudo configurar el propietario. Intentá nuevamente.",
    };
  }

  redirect("/dashboard");
}
