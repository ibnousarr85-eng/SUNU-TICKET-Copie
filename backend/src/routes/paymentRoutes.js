import { Router } from "express";

import {
  initierPaiement,
  getPaymentMethods,
  getMyPayments,
  actualiserStatutPaiement,
  confirmerPaiementAgence,
  confirmerPaiementDemo,
  getAgencyPendingPayments,
  recevoirWebhookWave,
  recevoirWebhookOrange,
} from "../controllers/paymentController.js";

import { protegerRoute, autoriserRoles } from "../middlewares/authMiddleware.js";

const router = Router();

router.post("/webhooks/wave", recevoirWebhookWave);
router.post("/webhooks/orange", recevoirWebhookOrange);
router.get("/methods", getPaymentMethods);

router.use(protegerRoute);

router.post("/initiate", initierPaiement);
router.get("/my-payments", getMyPayments);
router.get("/:id/status", actualiserStatutPaiement);
router.get("/agency-pending", autoriserRoles("agent", "admin"), getAgencyPendingPayments);
router.post("/:id/confirm-agency", autoriserRoles("agent", "admin"), confirmerPaiementAgence);
router.post("/:id/confirm-demo", confirmerPaiementDemo);

export default router;
