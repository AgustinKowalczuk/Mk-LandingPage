import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/lib/auth/dal";

export type ManagedUser = {
  id: string;
  full_name: string;
  email: string;
  role: AppRole;
  is_active: boolean;
  created_at: string;
};

export async function getManagedUsers(): Promise<ManagedUser[]> {
  const supabase = createAdminClient();

  const [profilesResult, authResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role, is_active, created_at")
      .order("created_at", { ascending: false }),

    supabase.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ]);

  const { data: profiles, error: profilesError } = profilesResult;
  const { data: authData, error: authError } = authResult;

  if (profilesError) {
    console.error("[USERS_FETCH] Profiles query failed:", {
      message: profilesError.message,
      code: profilesError.code,
      details: profilesError.details,
      hint: profilesError.hint,
    });
  }

  if (authError) {
    console.error("[USERS_FETCH] Auth admin query failed:", {
      message: authError.message,
      status: authError.status,
      code: authError.code,
    });
  }

  if (profilesError || authError) {
    throw new Error("USERS_FETCH_FAILED");
  }

  const emailById = new Map(
    authData.users.map((user) => [user.id, user.email ?? ""]),
  );

  return (profiles ?? []).map((profile) => ({
    id: profile.id,
    full_name: profile.full_name,
    email: emailById.get(profile.id) ?? "",
    role: profile.role as AppRole,
    is_active: profile.is_active,
    created_at: profile.created_at,
  }));
}
