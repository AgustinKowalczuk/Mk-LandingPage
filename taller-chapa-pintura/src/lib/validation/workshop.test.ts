import { describe, expect, it } from "vitest";

import {
  clientSchema,
  employeeSchema,
  employeeSkillAssignmentSchema,
  employeeSkillCodeSchema,
  jobSchema,
  jobStageAssignmentSchema,
  jobStageSchema,
  jobStageStatusSchema,
  jobStatusSchema,
  stageTypeCodeSchema,
  vehicleSchema,
} from "./workshop";

const validUuid = "550e8400-e29b-41d4-a716-446655440000";
const anotherUuid = "650e8400-e29b-41d4-a716-446655440000";

describe("clientSchema", () => {
  it("accepts valid client data", () => {
    expect(
      clientSchema.safeParse({
        full_name: "Juan Pérez",
        phone: "3511234567",
        email: "juan@example.com",
      }).success,
    ).toBe(true);
  });

  it("accepts a client without an email", () => {
    expect(
      clientSchema.safeParse({
        full_name: "Juan Pérez",
        phone: "3511234567",
        email: "",
      }).success,
    ).toBe(true);
  });

  it("rejects an empty name or phone", () => {
    expect(
      clientSchema.safeParse({
        full_name: " ",
        phone: "3511234567",
      }).success,
    ).toBe(false);

    expect(
      clientSchema.safeParse({
        full_name: "Juan Pérez",
        phone: " ",
      }).success,
    ).toBe(false);
  });

  it("rejects an invalid email", () => {
    expect(
      clientSchema.safeParse({
        full_name: "Juan Pérez",
        phone: "3511234567",
        email: "invalid-email",
      }).success,
    ).toBe(false);
  });
});

describe("vehicleSchema", () => {
  const validVehicle = {
    client_id: validUuid,
    plate: "AB123CD",
    make: "Toyota",
    model: "Corolla",
    year: "2022",
  };

  it("accepts valid vehicle data", () => {
    expect(vehicleSchema.safeParse(validVehicle).success).toBe(true);
  });

  it("converts the year to a number", () => {
    const result = vehicleSchema.safeParse(validVehicle);

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.year).toBe(2022);
    }
  });

  it("accepts a vehicle without a year", () => {
    expect(
      vehicleSchema.safeParse({
        ...validVehicle,
        year: "",
      }).success,
    ).toBe(true);
  });

  it.each(["1885", "2101", "2022.5", "invalid"])(
    "rejects invalid year %s",
    (year) => {
      expect(
        vehicleSchema.safeParse({
          ...validVehicle,
          year,
        }).success,
      ).toBe(false);
    },
  );

  it("rejects missing required vehicle fields", () => {
    expect(
      vehicleSchema.safeParse({
        ...validVehicle,
        plate: " ",
      }).success,
    ).toBe(false);
  });

  it("rejects an invalid client UUID", () => {
    expect(
      vehicleSchema.safeParse({
        ...validVehicle,
        client_id: "invalid",
      }).success,
    ).toBe(false);
  });
});

describe("employeeSchema", () => {
  it("accepts an employee without a linked profile", () => {
    expect(
      employeeSchema.safeParse({
        full_name: "Carlos Gómez",
        profile_id: "",
      }).success,
    ).toBe(true);
  });

  it("accepts an employee with a linked profile", () => {
    expect(
      employeeSchema.safeParse({
        full_name: "Carlos Gómez",
        profile_id: validUuid,
      }).success,
    ).toBe(true);
  });

  it("rejects an empty employee name", () => {
    expect(
      employeeSchema.safeParse({
        full_name: " ",
      }).success,
    ).toBe(false);
  });

  it("rejects an invalid profile UUID", () => {
    expect(
      employeeSchema.safeParse({
        full_name: "Carlos Gómez",
        profile_id: "invalid",
      }).success,
    ).toBe(false);
  });
});

describe("employee skills", () => {
  it.each([
    "PREPARADOR",
    "CHAPISTA",
    "PINTOR",
    "DETALLISTA",
    "PULIDOR",
    "SOLDADOR",
    "MICROBOLLERO",
  ])("accepts skill %s", (skill) => {
    expect(employeeSkillCodeSchema.safeParse(skill).success).toBe(true);
  });

  it("rejects unknown skills", () => {
    expect(employeeSkillCodeSchema.safeParse("MECANICO").success).toBe(false);
  });

  it("validates skill assignment identifiers", () => {
    expect(
      employeeSkillAssignmentSchema.safeParse({
        employee_id: validUuid,
        skill_id: anotherUuid,
      }).success,
    ).toBe(true);
  });
});

describe("jobSchema", () => {
  const validJob = {
    client_id: validUuid,
    vehicle_id: anotherUuid,
    description: "Reparación de paragolpes y pintura",
  };

  it("accepts valid job data", () => {
    expect(jobSchema.safeParse(validJob).success).toBe(true);
  });

  it("rejects an empty description", () => {
    expect(
      jobSchema.safeParse({
        ...validJob,
        description: " ",
      }).success,
    ).toBe(false);
  });

  it.each([
    "RECEIVED",
    "IN_PROGRESS",
    "WAITING_FOR_PARTS",
    "COMPLETED",
    "DELIVERED",
    "CANCELLED",
  ])("accepts job status %s", (status) => {
    expect(jobStatusSchema.safeParse(status).success).toBe(true);
  });

  it("rejects unknown job statuses", () => {
    expect(jobStatusSchema.safeParse("PAUSED").success).toBe(false);
  });
});

describe("job stages", () => {
  it.each(["PENDING", "IN_PROGRESS", "BLOCKED", "COMPLETED"])(
    "accepts stage status %s",
    (status) => {
      expect(jobStageStatusSchema.safeParse(status).success).toBe(true);
    },
  );

  it("rejects unknown stage statuses", () => {
    expect(jobStageStatusSchema.safeParse("CANCELLED").success).toBe(false);
  });

  it.each([
    "PREPARATION",
    "BODYWORK",
    "PAINTING",
    "DETAILING",
    "POLISHING",
    "WELDING",
    "DENT_REPAIR",
  ])("accepts stage type %s", (stage) => {
    expect(stageTypeCodeSchema.safeParse(stage).success).toBe(true);
  });

  it("accepts a valid stage", () => {
    expect(
      jobStageSchema.safeParse({
        job_id: validUuid,
        stage_type_id: anotherUuid,
        position: "1",
      }).success,
    ).toBe(true);
  });

  it("rejects a non-positive stage position", () => {
    expect(
      jobStageSchema.safeParse({
        job_id: validUuid,
        stage_type_id: anotherUuid,
        position: "0",
      }).success,
    ).toBe(false);
  });

  it("rejects a decimal stage position", () => {
    expect(
      jobStageSchema.safeParse({
        job_id: validUuid,
        stage_type_id: anotherUuid,
        position: "1.5",
      }).success,
    ).toBe(false);
  });
});

describe("jobStageAssignmentSchema", () => {
  it("accepts a valid employee assignment", () => {
    expect(
      jobStageAssignmentSchema.safeParse({
        job_stage_id: validUuid,
        employee_id: anotherUuid,
      }).success,
    ).toBe(true);
  });

  it("rejects invalid assignment identifiers", () => {
    expect(
      jobStageAssignmentSchema.safeParse({
        job_stage_id: "invalid",
        employee_id: anotherUuid,
      }).success,
    ).toBe(false);
  });
});
