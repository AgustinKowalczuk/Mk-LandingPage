import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(),
  createClient: vi.fn(),
  revalidatePath: vi.fn(),

  from: vi.fn(),

  insert: vi.fn(),
  update: vi.fn(),
  vehicleEq: vi.fn(),
  vehicleSelect: vi.fn(),
  vehicleMaybeSingle: vi.fn(),
  vehicleLookupSelect: vi.fn(),
  vehicleLookupEq: vi.fn(),
  vehicleLookupMaybeSingle: vi.fn(),

  clientSelect: vi.fn(),
  clientEq: vi.fn(),
  clientMaybeSingle: vi.fn(),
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
  createVehicleAction,
  updateVehicleAction,
  toggleVehicleStatusAction,
} from "./actions";

const actorId = "11111111-1111-4111-8111-111111111111";
const clientId = "22222222-2222-4222-8222-222222222222";
const vehicleId = "33333333-3333-4333-8333-333333333333";

const initialState = {
  status: "idle" as const,
  message: "",
};

function createFormData(values: Record<string, string>) {
  const formData = new FormData();

  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }

  return formData;
}

function validVehicleData() {
  return {
    client_id: clientId,
    plate: "AB123CD",
    make: "Toyota",
    model: "Corolla",
    year: "2022",
    color: "Blanco",
    vin: "JTDBR32E720123456",
    notes: "Vehículo de prueba",
  };
}

function setupSupabaseClient() {
  mocks.createClient.mockResolvedValue({
    from: mocks.from,
  });

  mocks.from.mockImplementation((table: string) => {
    if (table === "clients") {
      return {
        select: mocks.clientSelect,
      };
    }

    return {
      insert: mocks.insert,
      update: mocks.update,
      select: mocks.vehicleLookupSelect,
    };
  });

  mocks.clientSelect.mockReturnValue({
    eq: mocks.clientEq,
  });

  mocks.clientEq.mockReturnValue({
    eq: mocks.clientEq,
    maybeSingle: mocks.clientMaybeSingle,
  });

  mocks.vehicleLookupSelect.mockReturnValue({
    eq: mocks.vehicleLookupEq,
  });

  mocks.vehicleLookupEq.mockReturnValue({
    maybeSingle: mocks.vehicleLookupMaybeSingle,
  });

  mocks.update.mockReturnValue({
    eq: mocks.vehicleEq,
  });

  mocks.vehicleEq.mockReturnValue({
    select: mocks.vehicleSelect,
  });

  mocks.vehicleSelect.mockReturnValue({
    maybeSingle: mocks.vehicleMaybeSingle,
  });
}

describe("Vehicle Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.requireRole.mockResolvedValue({
      id: actorId,
      role: "OWNER",
    });

    mocks.insert.mockResolvedValue({ error: null });

    mocks.clientMaybeSingle.mockResolvedValue({
      data: { id: clientId },
      error: null,
    });

    mocks.vehicleMaybeSingle.mockResolvedValue({
      data: { id: vehicleId },
      error: null,
    });

    mocks.vehicleLookupMaybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    setupSupabaseClient();
  });

  describe("createVehicleAction", () => {
    it("requires OWNER or MANAGER authorization", async () => {
      await createVehicleAction(initialState, createFormData({}));

      expect(mocks.requireRole).toHaveBeenCalledWith(["OWNER", "MANAGER"]);
    });

    it("rejects invalid input without creating a vehicle", async () => {
      const result = await createVehicleAction(
        initialState,
        createFormData({
          ...validVehicleData(),
          plate: "",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.insert).not.toHaveBeenCalled();
    });

    it("rejects an inactive or unavailable client", async () => {
      mocks.clientMaybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await createVehicleAction(
        initialState,
        createFormData(validVehicleData()),
      );

      expect(result).toEqual({
        status: "error",
        message: "Seleccioná un cliente activo.",
      });

      expect(mocks.insert).not.toHaveBeenCalled();
    });

    it("creates a vehicle linked to an active client", async () => {
      const result = await createVehicleAction(
        initialState,
        createFormData(validVehicleData()),
      );

      expect(result).toEqual({
        status: "success",
        message: "Vehículo registrado correctamente.",
      });

      expect(mocks.from).toHaveBeenCalledWith("clients");
      expect(mocks.from).toHaveBeenCalledWith("vehicles");

      expect(mocks.clientEq).toHaveBeenCalledWith("id", clientId);
      expect(mocks.clientEq).toHaveBeenCalledWith("is_active", true);

      expect(mocks.insert).toHaveBeenCalledWith({
        ...validVehicleData(),
        year: 2022,
        created_by: actorId,
      });

      expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/vehicles");
    });

    it("handles duplicate license plates", async () => {
      mocks.insert.mockResolvedValue({
        error: { code: "23505" },
      });

      const result = await createVehicleAction(
        initialState,
        createFormData(validVehicleData()),
      );

      expect(result).toEqual({
        status: "error",
        message: "Ya existe un vehículo registrado con esa patente.",
      });

      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });

    it("handles database errors", async () => {
      mocks.insert.mockResolvedValue({
        error: { code: "XX000" },
      });

      const result = await createVehicleAction(
        initialState,
        createFormData(validVehicleData()),
      );

      expect(result.status).toBe("error");
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });
  });

  describe("updateVehicleAction", () => {
    it("requires OWNER or MANAGER authorization", async () => {
      await updateVehicleAction(initialState, createFormData({}));

      expect(mocks.requireRole).toHaveBeenCalledWith(["OWNER", "MANAGER"]);
    });

    it("rejects an invalid vehicle ID", async () => {
      const result = await updateVehicleAction(
        initialState,
        createFormData({
          id: "invalid",
          ...validVehicleData(),
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.update).not.toHaveBeenCalled();
    });

    it("rejects an inactive or unavailable client", async () => {
      mocks.clientMaybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await updateVehicleAction(
        initialState,
        createFormData({
          id: vehicleId,
          ...validVehicleData(),
        }),
      );

      expect(result).toEqual({
        status: "error",
        message: "Seleccioná un cliente activo.",
      });

      expect(mocks.update).not.toHaveBeenCalled();
    });

    it("updates an existing vehicle", async () => {
      const result = await updateVehicleAction(
        initialState,
        createFormData({
          id: vehicleId,
          ...validVehicleData(),
        }),
      );

      expect(result).toEqual({
        status: "success",
        message: "Vehículo actualizado correctamente.",
      });

      expect(mocks.update).toHaveBeenCalledWith({
        ...validVehicleData(),
        year: 2022,
      });

      expect(mocks.vehicleEq).toHaveBeenCalledWith("id", vehicleId);

      expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/vehicles");
    });

    it("handles duplicate license plates", async () => {
      mocks.vehicleMaybeSingle.mockResolvedValue({
        data: null,
        error: { code: "23505" },
      });

      const result = await updateVehicleAction(
        initialState,
        createFormData({
          id: vehicleId,
          ...validVehicleData(),
        }),
      );

      expect(result).toEqual({
        status: "error",
        message: "Ya existe un vehículo registrado con esa patente.",
      });

      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });

    it("handles missing vehicles or database errors", async () => {
      mocks.vehicleMaybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await updateVehicleAction(
        initialState,
        createFormData({
          id: vehicleId,
          ...validVehicleData(),
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });

    it("allows keeping the existing inactive client", async () => {
      mocks.clientMaybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      mocks.vehicleLookupMaybeSingle.mockResolvedValue({
        data: { client_id: clientId },
        error: null,
      });

      const result = await updateVehicleAction(
        initialState,
        createFormData({
          id: vehicleId,
          ...validVehicleData(),
        }),
      );

      expect(result.status).toBe("success");
      expect(mocks.update).toHaveBeenCalled();
    });

    it("rejects assigning a different inactive client", async () => {
      const otherClientId = "44444444-4444-4444-8444-444444444444";

      mocks.clientMaybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      mocks.vehicleLookupMaybeSingle.mockResolvedValue({
        data: { client_id: otherClientId },
        error: null,
      });

      const result = await updateVehicleAction(
        initialState,
        createFormData({
          id: vehicleId,
          ...validVehicleData(),
        }),
      );

      expect(result).toEqual({
        status: "error",
        message: "Seleccioná un cliente activo.",
      });

      expect(mocks.update).not.toHaveBeenCalled();
    });
  });

  describe("toggleVehicleStatusAction", () => {
    it("requires OWNER or MANAGER authorization", async () => {
      await toggleVehicleStatusAction(initialState, createFormData({}));

      expect(mocks.requireRole).toHaveBeenCalledWith(["OWNER", "MANAGER"]);
    });

    it("deactivates a vehicle", async () => {
      const result = await toggleVehicleStatusAction(
        initialState,
        createFormData({
          id: vehicleId,
          is_active: "false",
        }),
      );

      expect(result).toEqual({
        status: "success",
        message: "Vehículo desactivado correctamente.",
      });

      expect(mocks.update).toHaveBeenCalledWith({
        is_active: false,
      });

      expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/vehicles");
    });

    it("activates a vehicle", async () => {
      const result = await toggleVehicleStatusAction(
        initialState,
        createFormData({
          id: vehicleId,
          is_active: "true",
        }),
      );

      expect(result.message).toBe("Vehículo activado correctamente.");

      expect(mocks.update).toHaveBeenCalledWith({
        is_active: true,
      });
    });

    it("rejects invalid status values", async () => {
      const result = await toggleVehicleStatusAction(
        initialState,
        createFormData({
          id: vehicleId,
          is_active: "yes",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.update).not.toHaveBeenCalled();
    });

    it("handles missing vehicles or database errors", async () => {
      mocks.vehicleMaybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await toggleVehicleStatusAction(
        initialState,
        createFormData({
          id: vehicleId,
          is_active: "false",
        }),
      );

      expect(result.status).toBe("error");
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });
  });
});
