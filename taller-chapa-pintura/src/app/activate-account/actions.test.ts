import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  rpc: vi.fn(),
  updateUserById: vi.fn(),
  update: vi.fn(),
  updateEq: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

import { activateAccountAction } from "./actions";

const userId = "22222222-2222-4222-8222-222222222222";

function createFormData(values: Record<string, string>) {
  const formData = new FormData();

  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }

  return formData;
}

function validFormData() {
  return createFormData({
    email: "test@example.com",
    code: "ABCD-EFGH-JKLM",
    password: "securePassword123",
    confirm_password: "securePassword123",
  });
}

function setupAdminClient() {
  mocks.createAdminClient.mockReturnValue({
    rpc: mocks.rpc,
    auth: {
      admin: {
        updateUserById: mocks.updateUserById,
      },
    },
    from: () => ({
      update: mocks.update,
    }),
  });

  mocks.update.mockReturnValue({
    eq: mocks.updateEq,
  });
}

describe("activateAccountAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.rpc.mockResolvedValue({
      data: userId,
      error: null,
    });

    mocks.updateUserById.mockResolvedValue({
      data: { user: { id: userId } },
      error: null,
    });

    mocks.updateEq.mockResolvedValue({ error: null });

    setupAdminClient();
  });

  it("rejects invalid email without accessing Supabase", async () => {
    const result = await activateAccountAction(
      { status: "idle", message: "" },
      createFormData({
        email: "invalid",
        code: "ABCD-EFGH-JKLM",
        password: "securePassword123",
        confirm_password: "securePassword123",
      }),
    );

    expect(result.status).toBe("error");
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("rejects invalid activation codes", async () => {
    const result = await activateAccountAction(
      { status: "idle", message: "" },
      createFormData({
        email: "test@example.com",
        code: "INVALID-CODE",
        password: "securePassword123",
        confirm_password: "securePassword123",
      }),
    );

    expect(result.status).toBe("error");
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("rejects passwords shorter than eight characters", async () => {
    const result = await activateAccountAction(
      { status: "idle", message: "" },
      createFormData({
        email: "test@example.com",
        code: "ABCD-EFGH-JKLM",
        password: "short",
        confirm_password: "short",
      }),
    );

    expect(result.status).toBe("error");
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("rejects passwords that do not match", async () => {
    const result = await activateAccountAction(
      { status: "idle", message: "" },
      createFormData({
        email: "test@example.com",
        code: "ABCD-EFGH-JKLM",
        password: "securePassword123",
        confirm_password: "differentPassword123",
      }),
    );

    expect(result.status).toBe("error");
    expect(result.message).toBe("Las contraseñas no coinciden.");
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("rejects an invalid, expired or exhausted activation code", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: null,
    });

    const result = await activateAccountAction(
      { status: "idle", message: "" },
      validFormData(),
    );

    expect(result.status).toBe("error");
    expect(result.message).toContain("El código no es válido");
    expect(mocks.updateUserById).not.toHaveBeenCalled();
  });

  it("handles activation code validation errors", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "Database error", code: "500" },
    });

    const result = await activateAccountAction(
      { status: "idle", message: "" },
      validFormData(),
    );

    expect(result.status).toBe("error");
    expect(result.message).toBe(
      "No se pudo validar el código. Intentá nuevamente.",
    );
    expect(mocks.updateUserById).not.toHaveBeenCalled();
  });

  it("sets the password after validating the activation code", async () => {
    const result = await activateAccountAction(
      { status: "idle", message: "" },
      validFormData(),
    );

    expect(result).toEqual({
      status: "success",
      message: "Cuenta activada correctamente. Ya podés iniciar sesión.",
    });

    expect(mocks.rpc).toHaveBeenCalledWith(
      "consume_user_activation_code",
      expect.objectContaining({
        p_email: "test@example.com",
        p_code_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    );

    expect(mocks.updateUserById).toHaveBeenCalledWith(userId, {
      password: "securePassword123",
    });
  });

  it("normalizes the email and activation code before validation", async () => {
    await activateAccountAction(
      { status: "idle", message: "" },
      createFormData({
        email: " TEST@EXAMPLE.COM ",
        code: "abcd-efgh-jklm",
        password: "securePassword123",
        confirm_password: "securePassword123",
      }),
    );

    expect(mocks.rpc).toHaveBeenCalledWith(
      "consume_user_activation_code",
      expect.objectContaining({
        p_email: "test@example.com",
        p_code_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    );
  });

  it("restores the activation code if password update fails", async () => {
    mocks.updateUserById.mockResolvedValue({
      data: { user: null },
      error: { message: "Password update failed", code: "500" },
    });

    const result = await activateAccountAction(
      { status: "idle", message: "" },
      validFormData(),
    );

    expect(result.status).toBe("error");
    expect(result.message).toBe(
      "No se pudo establecer la contraseña. Intentá nuevamente.",
    );

    expect(mocks.update).toHaveBeenCalledWith({
      consumed_at: null,
    });

    expect(mocks.updateEq).toHaveBeenCalledWith("user_id", userId);
  });
});
