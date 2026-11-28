import { Router } from "express";

import {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
} from "../controllers/bookingController.js";

import { protegerRoute } from "../middlewares/authMiddleware.js";

const router = Router();

router.use(protegerRoute);

router.post("/", createBooking);
router.get("/my-bookings", getMyBookings);
router.post("/:id/cancel", cancelBooking);
router.get("/:id", getBookingById);

export default router;
