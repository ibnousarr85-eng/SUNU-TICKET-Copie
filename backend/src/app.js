import "./config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import authRoutes from "./routes/authRoutes.js";
import companyRoutes from "./routes/companyRoutes.js";
import tripRoutes from "./routes/tripRoutes.js";

import { protegerRoute } from "./middlewares/authMiddleware.js";
import { User } from "./models/User.js";
import { ObjectId } from "mongodb";

import bookingRoutes from "./routes/bookingRoutes.js";
import ticketRoutes from "./routes/ticketRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";

import dashboardRoutes from "./routes/dashboardRoutes.js";
import { readFile } from "node:fs/promises";

const app = express();

app.set("trust proxy", process.env.NODE_ENV === "production" ? 1 : false);

app.use(helmet());
const allowedOrigins = process.env.FRONTEND_ORIGIN?.split(",").map((origin) => origin.trim()).filter(Boolean);
if (process.env.NODE_ENV === "production" && !allowedOrigins?.length) {
  throw new Error("FRONTEND_ORIGIN doit être configuré en production.");
}
app.use(cors(allowedOrigins?.length ? { origin: allowedOrigins } : undefined));
app.use(express.json({
  limit: "10kb",
  verify: (req, res, buffer) => { req.rawBody = Buffer.from(buffer); },
}));
app.use(morgan("dev"));
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);


app.get("/", (req, res) => {
  res.json({
    message: "Bienvenue sur SUNU-TICKET",
    version: "1.0.0",
    status: "active",
  });
});

app.get("/api/v1/health", (req, res) => {
  res.json({
    success: true,
    message: "API SUNU-TICKET opérationnelle",
  });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/companies", companyRoutes);
// Récupérer les lignes et les gares disponibles
app.get("/api/v1/lignes", async (req, res) => {
  try {
    const contenu = await readFile(
      new URL("../../donnees/lignes.json", import.meta.url),
      "utf8"
    );

    const lignes = JSON.parse(contenu);

    res.json({
      success: true,
      total: lignes.length,
      lignes
    });

  } catch (error) {
    console.error("Erreur récupération des lignes :", error);

    res.status(500).json({
      success: false,
      message: "Impossible de récupérer les lignes."
    });
  }
});
app.use("/api/v1/trips", tripRoutes);
app.use("/api/v1/bookings", bookingRoutes);
app.use("/api/v1/tickets", ticketRoutes);

app.get("/api/v1/me", protegerRoute, async (req, res) => {
  const utilisateur = await User().findOne(
    { _id: new ObjectId(req.utilisateur.id) },
    { projection: { password: 0 } }
  );

  if (!utilisateur) {
    return res.status(404).json({
      success: false,
      message: "Utilisateur introuvable.",
    });
  }

  res.json({
    success: true,
    utilisateur,
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route introuvable.",
  });
});

app.use((error, req, res, next) => {
  console.error("Erreur API :", error);
  if (res.headersSent) return next(error);
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600 ? error.status : 500;
  res.status(status).json({ success: false, message: status === 500 ? "Une erreur interne est survenue." : error.message });
});

export default app;
