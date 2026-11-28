import { Router } from "express";

import { verifierBillet, getMyTickets } from "../controllers/ticketController.js";

import {
  protegerRoute,
  autoriserRoles,
} from "../middlewares/authMiddleware.js";

const router = Router();

router.get("/my-tickets", protegerRoute, getMyTickets);

router.post(
  "/verify",
  protegerRoute,
  autoriserRoles("agent", "admin"),
  verifierBillet
);

export default router;
