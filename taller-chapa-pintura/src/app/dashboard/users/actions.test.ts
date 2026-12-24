import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  getCurrentUser: vi.fn(),
  createAdminClient: vi.fn(),
  revalidatePath: vi.fn(),
  createUser: vi.fn(),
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
        createUser: mocks.createUser,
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

    mocks.createUser.mockResolvedValue({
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
      expect(mocks.createUser).not.toHaveBeenCalled();
    });

    it("creates the account, profile and activation code", async () => {
      const result = await createUserAction(
        { status: "idle", message: "" },
        createFormData({
          full_name: "Test User",
          email: "test@example.com",
          role: "STAFF",
        }),
      );

      expect(result.status).toBe("success");
      expect(result.message).toBe(
        "Usuario creado. Compartí el código de activación con test@example.com.",
      );
      expect(result.activationCode).toMatch(
        /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/,
      );

      expect(mocks.createUser).toHaveBeenCalledWith({
        email: "test@example.com",
        email_confirm: true,
        user_metadata: { full_name: "Test User" },
      });

      expect(mocks.insert).toHaveBeenCalledTimes(2);

      expect(mocks.insert).toHaveBeenNthCalledWith(1, {
        id: targetId,
        full_name: "Test User",
        role: "STAFF",
        is_active: true,
      });

      const activationInsert = mocks.insert.mock.calls[1][0];

      expect(activationInsert).toMatchObject({
        user_id: targetId,
      });
      expect(activationInsert.code_hash).toMatch(/^[a-f0-9]{64}$/);
      expect(activationInsert.expires_at).toBeDefined();
      expect(new Date(activationInsert.expires_at).getTime()).toBeGreaterThan(
        Date.now(),
      );

      expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/users");
    });

    it("handles an existing email", async () => {
      mocks.createUser.mockResolvedValue({
        data: { user: null },
        error: { message: "User already exists", code: "email_exists" },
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
      expect(mocks.deleteUser).not.toHaveBeenCalled();
    });

    it("deletes the account if profile creation fails", async () => {
      mocks.insert.mockResolvedValueOnce({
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
      expect(result.message).toBe(
        "No se pudo crear el perfil. La cuenta fue cancelada.",
      );
      expect(mocks.deleteUser).toHaveBeenCalledWith(targetId);
      expect(mocks.insert).toHaveBeenCalledTimes(1);
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });

    it("deletes the account if activation code creation fails", async () => {
      mocks.insert
        .mockResolvedValueOnce({ error: null })
        .mockResolvedValueOnce({
          error: { message: "Activation code insert failed" },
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
      expect(result.message).toBe(
        "No se pudo generar el código. La cuenta fue cancelada.",
      );
      expect(mocks.insert).toHaveBeenCalledTimes(2);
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
      ["true", "Usuario activado correctamente."],
      ["false", "Usuario desactivado correctamente."],
    ])("updates user status to %s", async (value, message) => {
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
