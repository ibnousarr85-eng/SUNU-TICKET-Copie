import { Router } from "express";
import {
  register,
  login,
  createAgent,
} from "../controllers/authController.js";

import {
  inscriptionSchema,
  connexionSchema,
} from "../validators/authValidator.js";
import { protegerRoute, autoriserRoles } from "../middlewares/authMiddleware.js";
import { limiteTentatives } from "../middlewares/rateLimitMiddleware.js";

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

router.post("/register", limiteTentatives({ limite: 5, message: "Trop d’inscriptions depuis cette adresse. Réessayez plus tard." }), valider(inscriptionSchema), register);
router.post("/login", limiteTentatives({ limite: 10 }), valider(connexionSchema), login);
router.post("/agents", protegerRoute, autoriserRoles("admin"), createAgent);

export default router;
