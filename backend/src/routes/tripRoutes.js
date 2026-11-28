import { Router } from "express";

import {
  getTrips,
  createTrip,
  getTripById,
} from "../controllers/tripController.js";

import {
  protegerRoute,
  autoriserRoles,
} from "../middlewares/authMiddleware.js";

import {
  creationVoyageSchema,
} from "../validators/tripValidator.js";

const router = Router();

function valider(schema) {
  return (req, res, next) => {
    const resultat = schema.safeParse(req.body);

    if (!resultat.success) {
      return res.status(400).json({
        success: false,
        message: "Données invalides.",
        erreurs: resultat.error.issues,
      });
    }

    req.body = resultat.data;
    next();
  };
}

router.get("/", getTrips);
router.get("/:id", getTripById);

router.post(
  "/",
  protegerRoute,
  autoriserRoles("admin", "company"),
  valider(creationVoyageSchema),
  createTrip
);

export default router;
