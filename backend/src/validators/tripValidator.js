import { z } from "zod";

export const creationVoyageSchema = z.object({
  compagnieId: z.string().min(1).optional(),
  depart: z.string().min(2).max(100),
  destination: z.string().min(2).max(100),
  dateDepart: z.string().datetime({ offset: true }),
  dateArrivee: z.string().datetime({ offset: true }),
  prix: z.number().int().positive(),
  nombrePlaces: z.number().int().positive().max(100),
  bus: z.string().max(100).optional(),
});
