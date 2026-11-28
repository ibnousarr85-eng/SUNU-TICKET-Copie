import { Router } from "express";

import {
  getCompanies,
  createCompany,
  createCompanyAccount,
  getCompanyDashboard,
} from "../controllers/companyController.js";

import {
  protegerRoute,
  autoriserRoles,
} from "../middlewares/authMiddleware.js";

const router = Router();

router.get("/me/dashboard", protegerRoute, autoriserRoles("company"), getCompanyDashboard);

// Consultation publique
router.get("/", getCompanies);

// Création réservée à l'administrateur
router.post(
  "/",
  protegerRoute,
  autoriserRoles("admin"),
  createCompany
);
router.post("/:id/account", protegerRoute, autoriserRoles("admin"), createCompanyAccount);

export default router;
