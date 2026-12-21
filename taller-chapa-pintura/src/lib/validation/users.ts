import { z } from "zod";

export const createUserSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Ingresá un nombre de al menos 2 caracteres.")
    .max(100),
  email: z.string().trim().toLowerCase().email("Ingresá un email válido."),
  role: z.enum(["MANAGER", "STAFF"]),
});

export const userIdSchema = z.string().uuid("Usuario inválido.");

export const roleSchema = z.enum(["MANAGER", "STAFF"]);

export const toggleUserStatusSchema = z.enum(["true", "false"]);
