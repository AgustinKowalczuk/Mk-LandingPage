import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AppRole = "OWNER" | "MANAGER" | "STAFF";

export type UserProfile = {
  id: string;
  full_name: string;
  role: AppRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return null;
  }

  return data.user;
});

export const getCurrentProfile = cache(
  async (): Promise<UserProfile | null> => {
    const user = await getCurrentUser();

    if (!user) {
      return null;
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, role, is_active, created_at, updated_at")
      .eq("id", user.id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return data as UserProfile;
  },
);

export async function requireProfile(): Promise<UserProfile> {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/setup-owner");
  }

  if (!profile.is_active) {
    redirect("/login?error=account_disabled");
  }

  return profile;
}

export async function requireRole(
  allowedRoles: AppRole[],
): Promise<UserProfile> {
  const profile = await requireProfile();

  if (!allowedRoles.includes(profile.role)) {
    redirect("/dashboard");
  }

  return profile;
}
