import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  createClient: vi.fn(),
  revalidatePath: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({
  requireRole: mocks.requireRole,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import {
  createClientAction,
  updateClientAction,
  toggleClientStatusAction,
} from "./actions";

const actorId = "11111111-1111-4111-8111-111111111111";
const clientId = "22222222-2222-4222-8222-222222222222";

function createFormData(values: Record<string, string>) {
  const formData = new FormData();

  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }

  return formData;
}

function setupSupabaseClient() {
  mocks.createClient.mockResolvedValue({
    from: () => ({
      insert: mocks.insert,
      update: mocks.update,
    }),
  });

  mocks.update.mockReturnValue({
    eq: mocks.eq,
  });

  mocks.eq.mockReturnValue({
    select: mocks.select,
  });

  mocks.select.mockReturnValue({
    maybeSingle: mocks.maybeSingle,
  });
}

function validClientData() {
  return {
    full_name: "Juan Pérez",
    phone: "3511234567",
    email: "juan@example.com",
    document_number: "30123456",
    address: "Córdoba",
    notes: "Cliente de prueba",
  };
}

describe("Client Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.requireRole.mockResolvedValue({
      id: actorId,
      role: "OWNER",
    });

    mocks.insert.mockResolvedValue({ error: null });
    mocks.maybeSingle.mockResolvedValue({
      data: { id: clientId },
      error: null,
    });

    setupSupabaseClient();
  });

  describe("createClientAction", () => {
    it("requires OWNER or MANAGER authorization", async () => {
      await createClientAction(
        { status: "idle", message: "" },
        createFormData({}),
      );

      expect(mocks.requireRole).toHaveBeenCalledWith(["OWNER", "MANAGER"]);
    });

    it("rejects invalid input without creating a client", async () => {
      const result = await createClientAction(
        { status: "idle", message: "" },
        createFormData({
          full_name: "",
          phone: "",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.createClient).not.toHaveBeenCalled();
    });

    it("creates a client with the authenticated profile as creator", async () => {
      const result = await createClientAction(
        { status: "idle", message: "" },
        createFormData(validClientData()),
      );

      expect(result).toEqual({
        status: "success",
        message: "Cliente creado correctamente.",
      });

      expect(mocks.insert).toHaveBeenCalledWith({
        ...validClientData(),
        created_by: actorId,
      });

      expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/clients");
    });

    it("handles database errors", async () => {
      mocks.insert.mockResolvedValue({
        error: { message: "Database error" },
      });

      const result = await createClientAction(
        { status: "idle", message: "" },
        createFormData(validClientData()),
      );

      expect(result.status).toBe("error");
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });
  });

  describe("updateClientAction", () => {
    it("requires OWNER or MANAGER authorization", async () => {
      await updateClientAction(
        { status: "idle", message: "" },
        createFormData({}),
      );

      expect(mocks.requireRole).toHaveBeenCalledWith(["OWNER", "MANAGER"]);
    });

    it("rejects an invalid client ID", async () => {
      const result = await updateClientAction(
        { status: "idle", message: "" },
        createFormData({
          id: "invalid",
          ...validClientData(),
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.createClient).not.toHaveBeenCalled();
    });

    it("updates an existing client", async () => {
      const result = await updateClientAction(
        { status: "idle", message: "" },
        createFormData({
          id: clientId,
          ...validClientData(),
        }),
      );

      expect(result).toEqual({
        status: "success",
        message: "Cliente actualizado correctamente.",
      });

      expect(mocks.update).toHaveBeenCalledWith(validClientData());
      expect(mocks.eq).toHaveBeenCalledWith("id", clientId);
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/clients");
    });

    it("handles missing clients or database errors", async () => {
      mocks.maybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await updateClientAction(
        { status: "idle", message: "" },
        createFormData({
          id: clientId,
          ...validClientData(),
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });
  });

  describe("toggleClientStatusAction", () => {
    it("requires OWNER or MANAGER authorization", async () => {
      await toggleClientStatusAction(
        { status: "idle", message: "" },
        createFormData({}),
      );

      expect(mocks.requireRole).toHaveBeenCalledWith(["OWNER", "MANAGER"]);
    });

    it("deactivates a client", async () => {
      const result = await toggleClientStatusAction(
        { status: "idle", message: "" },
        createFormData({
          id: clientId,
          is_active: "false",
        }),
      );

      expect(result).toEqual({
        status: "success",
        message: "Cliente desactivado correctamente.",
      });

      expect(mocks.update).toHaveBeenCalledWith({
        is_active: false,
      });
    });

    it("activates a client", async () => {
      const result = await toggleClientStatusAction(
        { status: "idle", message: "" },
        createFormData({
          id: clientId,
          is_active: "true",
        }),
      );

      expect(result.message).toBe("Cliente activado correctamente.");

      expect(mocks.update).toHaveBeenCalledWith({
        is_active: true,
      });
    });

    it("rejects invalid status values", async () => {
      const result = await toggleClientStatusAction(
        { status: "idle", message: "" },
        createFormData({
          id: clientId,
          is_active: "yes",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.createClient).not.toHaveBeenCalled();
    });

    it("handles missing clients or database errors", async () => {
      mocks.maybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await toggleClientStatusAction(
        { status: "idle", message: "" },
        createFormData({
          id: clientId,
          is_active: "false",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });
  });
});
