import { z } from "zod";

export const inscriptionSchema = z.object({
  nom: z.string().min(2).max(100),
  email: z.string().email(),
  telephone: z.string().min(8).max(20),
  password: z.string().min(8).max(100),
});

export const connexionSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});