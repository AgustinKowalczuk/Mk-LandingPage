import { describe, expect, it } from "vitest";

import {
  createUserSchema,
  roleSchema,
  toggleUserStatusSchema,
  userIdSchema,
} from "./users";

describe("createUserSchema", () => {
  it("accepts valid user data", () => {
    const result = createUserSchema.safeParse({
      full_name: "Agustín Kowalczuk",
      email: "agustin@example.com",
      role: "STAFF",
    });

    expect(result.success).toBe(true);
  });

  it("trims the name and normalizes the email", () => {
    const result = createUserSchema.safeParse({
      full_name: "  Agustín Kowalczuk  ",
      email: "  AGUSTIN@EXAMPLE.COM  ",
      role: "MANAGER",
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.full_name).toBe("Agustín Kowalczuk");
      expect(result.data.email).toBe("agustin@example.com");
    }
  });

  it("rejects names shorter than 2 characters", () => {
    const result = createUserSchema.safeParse({
      full_name: "A",
      email: "agustin@example.com",
      role: "STAFF",
    });

    expect(result.success).toBe(false);
  });

  it("rejects names longer than 100 characters", () => {
    const result = createUserSchema.safeParse({
      full_name: "A".repeat(101),
      email: "agustin@example.com",
      role: "STAFF",
    });

    expect(result.success).toBe(false);
  });

  it("rejects invalid email addresses", () => {
    const result = createUserSchema.safeParse({
      full_name: "Agustín",
      email: "invalid-email",
      role: "STAFF",
    });

    expect(result.success).toBe(false);
  });

  it("does not allow OWNER as a creation role", () => {
    const result = createUserSchema.safeParse({
      full_name: "Agustín",
      email: "agustin@example.com",
      role: "OWNER",
    });

    expect(result.success).toBe(false);
  });
});

describe("roleSchema", () => {
  it.each(["MANAGER", "STAFF"])("accepts %s", (role) => {
    expect(roleSchema.safeParse(role).success).toBe(true);
  });

  it("rejects OWNER", () => {
    expect(roleSchema.safeParse("OWNER").success).toBe(false);
  });
});

describe("userIdSchema", () => {
  it("accepts a valid UUID", () => {
    expect(
      userIdSchema.safeParse("550e8400-e29b-41d4-a716-446655440000").success,
    ).toBe(true);
  });

  it("rejects an invalid UUID", () => {
    expect(userIdSchema.safeParse("invalid-id").success).toBe(false);
  });
});

describe("toggleUserStatusSchema", () => {
  it.each(["true", "false"])("accepts %s", (value) => {
    expect(toggleUserStatusSchema.safeParse(value).success).toBe(true);
  });

  it("rejects values other than true or false", () => {
    expect(toggleUserStatusSchema.safeParse("yes").success).toBe(false);
  });
});
