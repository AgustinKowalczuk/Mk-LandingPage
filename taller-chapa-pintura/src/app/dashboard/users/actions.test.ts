import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  getCurrentUser: vi.fn(),
  createAdminClient: vi.fn(),
  revalidatePath: vi.fn(),
  inviteUserByEmail: vi.fn(),
  deleteUser: vi.fn(),
  insert: vi.fn(),
  maybeSingle: vi.fn(),
  updateEq: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({
  requireRole: mocks.requireRole,
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import {
  createUserAction,
  updateUserRoleAction,
  toggleUserStatusAction,
} from "./actions";

const actorId = "11111111-1111-4111-8111-111111111111";
const targetId = "22222222-2222-4222-8222-222222222222";

function createFormData(values: Record<string, string>) {
  const formData = new FormData();

  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }

  return formData;
}

function setupAdminClient() {
  mocks.createAdminClient.mockReturnValue({
    auth: {
      admin: {
        inviteUserByEmail: mocks.inviteUserByEmail,
        deleteUser: mocks.deleteUser,
      },
    },
    from: () => ({
      insert: mocks.insert,
      select: () => ({
        eq: () => ({
          maybeSingle: mocks.maybeSingle,
        }),
      }),
      update: () => ({
        eq: mocks.updateEq,
      }),
    }),
  });
}

describe("User Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.requireRole.mockResolvedValue({});
    mocks.getCurrentUser.mockResolvedValue({ id: actorId });

    mocks.inviteUserByEmail.mockResolvedValue({
      data: { user: { id: targetId } },
      error: null,
    });

    mocks.insert.mockResolvedValue({ error: null });
    mocks.maybeSingle.mockResolvedValue({
      data: { role: "STAFF" },
      error: null,
    });
    mocks.updateEq.mockResolvedValue({ error: null });
    mocks.deleteUser.mockResolvedValue({ error: null });

    setupAdminClient();
  });

  describe("createUserAction", () => {
    it("requires OWNER authorization", async () => {
      await createUserAction(
        { status: "idle", message: "" },
        createFormData({}),
      );

      expect(mocks.requireRole).toHaveBeenCalledWith(["OWNER"]);
    });

    it("rejects invalid input without creating an account", async () => {
      const result = await createUserAction(
        { status: "idle", message: "" },
        createFormData({
          full_name: "",
          email: "invalid",
          role: "OWNER",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.createAdminClient).not.toHaveBeenCalled();
    });

    it("invites the user and creates their profile", async () => {
      const result = await createUserAction(
        { status: "idle", message: "" },
        createFormData({
          full_name: "Test User",
          email: "test@example.com",
          role: "STAFF",
        }),
      );

      expect(result).toEqual({
        status: "success",
        message: "Invitación enviada a test@example.com.",
      });

      expect(mocks.inviteUserByEmail).toHaveBeenCalledWith("test@example.com", {
        data: { full_name: "Test User" },
      });

      expect(mocks.insert).toHaveBeenCalledWith({
        id: targetId,
        full_name: "Test User",
        role: "STAFF",
        is_active: true,
      });

      expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/users");
    });

    it("handles an existing email", async () => {
      mocks.inviteUserByEmail.mockResolvedValue({
        data: { user: null },
        error: { message: "User already exists" },
      });

      const result = await createUserAction(
        { status: "idle", message: "" },
        createFormData({
          full_name: "Test User",
          email: "test@example.com",
          role: "STAFF",
        }),
      );

      expect(result.message).toBe(
        "Ya existe una cuenta registrada con ese email.",
      );
      expect(mocks.insert).not.toHaveBeenCalled();
    });

    it("deletes the invited account if profile creation fails", async () => {
      mocks.insert.mockResolvedValue({
        error: { message: "Database error" },
      });

      const result = await createUserAction(
        { status: "idle", message: "" },
        createFormData({
          full_name: "Test User",
          email: "test@example.com",
          role: "STAFF",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.deleteUser).toHaveBeenCalledWith(targetId);
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });
  });

  describe("updateUserRoleAction", () => {
    it("rejects invalid user IDs and roles", async () => {
      const result = await updateUserRoleAction(
        { status: "idle", message: "" },
        createFormData({
          userId: "invalid",
          role: "OWNER",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.getCurrentUser).not.toHaveBeenCalled();
      expect(mocks.updateEq).not.toHaveBeenCalled();
    });

    it("prevents modifying the current user", async () => {
      const result = await updateUserRoleAction(
        { status: "idle", message: "" },
        createFormData({
          userId: actorId,
          role: "STAFF",
        }),
      );

      expect(result.message).toBe("No podés modificar tu propio usuario.");
      expect(mocks.createAdminClient).not.toHaveBeenCalled();
      expect(mocks.updateEq).not.toHaveBeenCalled();
    });

    it("prevents changing the OWNER role", async () => {
      mocks.maybeSingle.mockResolvedValue({
        data: { role: "OWNER" },
        error: null,
      });

      const result = await updateUserRoleAction(
        { status: "idle", message: "" },
        createFormData({
          userId: targetId,
          role: "MANAGER",
        }),
      );

      expect(result.message).toBe(
        "No se puede modificar el rol del propietario.",
      );
      expect(mocks.updateEq).not.toHaveBeenCalled();
    });

    it("updates the target user's role", async () => {
      const result = await updateUserRoleAction(
        { status: "idle", message: "" },
        createFormData({
          userId: targetId,
          role: "MANAGER",
        }),
      );

      expect(result.status).toBe("success");
      expect(mocks.updateEq).toHaveBeenCalledWith("id", targetId);
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/users");
    });
  });

  describe("toggleUserStatusAction", () => {
    it("rejects invalid status values", async () => {
      const result = await toggleUserStatusAction(
        { status: "idle", message: "" },
        createFormData({
          userId: targetId,
          is_active: "yes",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.getCurrentUser).not.toHaveBeenCalled();
      expect(mocks.updateEq).not.toHaveBeenCalled();
    });

    it("prevents deactivating the current user", async () => {
      const result = await toggleUserStatusAction(
        { status: "idle", message: "" },
        createFormData({
          userId: actorId,
          is_active: "false",
        }),
      );

      expect(result.message).toBe("No podés desactivar tu propio usuario.");
      expect(mocks.updateEq).not.toHaveBeenCalled();
    });

    it("prevents changing the OWNER status", async () => {
      mocks.maybeSingle.mockResolvedValue({
        data: { role: "OWNER" },
        error: null,
      });

      const result = await toggleUserStatusAction(
        { status: "idle", message: "" },
        createFormData({
          userId: targetId,
          is_active: "false",
        }),
      );

      expect(result.message).toBe(
        "No se puede modificar el estado del propietario.",
      );
      expect(mocks.updateEq).not.toHaveBeenCalled();
    });

    it.each([
      ["true", true, "Usuario activado correctamente."],
      ["false", false, "Usuario desactivado correctamente."],
    ])("updates user status to %s", async (value, expected, message) => {
      const result = await toggleUserStatusAction(
        { status: "idle", message: "" },
        createFormData({
          userId: targetId,
          is_active: value,
        }),
      );

      expect(result).toEqual({
        status: "success",
        message,
      });

      expect(mocks.updateEq).toHaveBeenCalledWith("id", targetId);
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/users");
    });
  });

  describe("toggleUserStatusAction", () => {
    it("rejects invalid status values", async () => {
      const result = await toggleUserStatusAction(
        { status: "idle", message: "" },
        createFormData({
          userId: targetId,
          is_active: "yes",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.getCurrentUser).not.toHaveBeenCalled();
    });

    it("prevents deactivating the current user", async () => {
      const result = await toggleUserStatusAction(
        { status: "idle", message: "" },
        createFormData({
          userId: actorId,
          is_active: "false",
        }),
      );

      expect(result.message).toBe("No podés desactivar tu propio usuario.");
      expect(mocks.updateEq).not.toHaveBeenCalled();
    });

    it("prevents changing the OWNER status", async () => {
      mocks.maybeSingle.mockResolvedValue({
        data: { role: "OWNER" },
        error: null,
      });

      const result = await toggleUserStatusAction(
        { status: "idle", message: "" },
        createFormData({
          userId: targetId,
          is_active: "false",
        }),
      );

      expect(result.message).toBe(
        "No se puede modificar el estado del propietario.",
      );
      expect(mocks.updateEq).not.toHaveBeenCalled();
    });

    it.each([
      ["true", true, "Usuario activado correctamente."],
      ["false", false, "Usuario desactivado correctamente."],
    ])("updates user status to %s", async (value, expected, message) => {
      const result = await toggleUserStatusAction(
        { status: "idle", message: "" },
        createFormData({
          userId: targetId,
          is_active: value,
        }),
      );

      expect(result).toEqual({
        status: "success",
        message,
      });

      expect(mocks.updateEq).toHaveBeenCalledWith("id", targetId);
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/users");
    });
  });
});
