import dotenv from "dotenv";
import bcrypt from "bcryptjs";

import { connectDB, getDB, closeDB } from "../src/config/database.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

async function createAdmin() {
  try {
    const nom = process.env.ADMIN_NAME;
    const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
    const password = process.env.ADMIN_PASSWORD;

    if (!nom || !email || !password || password.length < 12) {
      throw new Error("Informations administrateur manquantes ou invalides.");
    }

    await connectDB();

    const users = getDB().collection("users");

    const existing = await users.findOne({ email });

    if (existing) {
      console.log("Ce compte existe déjà. Aucune modification effectuée.");
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await users.insertOne({
      nom,
      email,
      password: passwordHash,
      role: "admin",
      actif: true,
      createdAt: new Date(),
    });

    console.log("Administrateur créé avec succès.");
  } catch (error) {
    console.error("Erreur :", error.message);
    process.exitCode = 1;
  } finally {
    await closeDB();
  }
}

createAdmin();
