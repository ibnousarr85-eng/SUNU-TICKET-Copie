import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { ObjectId } from "mongodb";

export async function register(req, res) {
  try {
    const { nom, email, telephone, password } = req.body;

    const emailNormalise = email.toLowerCase().trim();

    const utilisateurExistant = await User().findOne({
      email: emailNormalise,
    });

    if (utilisateurExistant) {
      return res.status(409).json({
        success: false,
        message: "Cette adresse email est déjà utilisée.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const nouvelUtilisateur = {
      nom,
      email: emailNormalise,
      telephone,
      password: passwordHash,
      role: "client",
      actif: true,
      createdAt: new Date(),
    };

    const resultat = await User().insertOne(nouvelUtilisateur);

    res.status(201).json({
      success: true,
      message: "Compte créé avec succès.",
      utilisateur: {
        id: resultat.insertedId,
        nom,
        email: emailNormalise,
        role: "client",
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "Cette adresse email est déjà utilisée." });
    }
    res.status(500).json({
      success: false,
      message: "Erreur lors de la création du compte.",
    });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body;

    const utilisateur = await User().findOne({
      email: email.toLowerCase().trim(),
    });

    if (!utilisateur || !utilisateur.actif) {
      return res.status(401).json({
        success: false,
        message: "Identifiants incorrects.",
      });
    }

    const motDePasseValide = await bcrypt.compare(
      password,
      utilisateur.password
    );

    if (!motDePasseValide) {
      return res.status(401).json({
        success: false,
        message: "Identifiants incorrects.",
      });
    }

    const token = jwt.sign(
      {
        id: utilisateur._id.toString(),
        role: utilisateur.role,
        ...(utilisateur.companyId ? { companyId: utilisateur.companyId.toString() } : {}),
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
    );

    res.json({
      success: true,
      message: "Connexion réussie.",
      token,
      utilisateur: {
        id: utilisateur._id,
        nom: utilisateur.nom,
        email: utilisateur.email,
        role: utilisateur.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la connexion.",
    });
  }
}

export async function createAgent(req, res) {
  try {
    const { nom, email, telephone, password } = req.body;
    if (typeof nom !== "string" || nom.trim().length < 2 || typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email) || typeof telephone !== "string" || telephone.trim().length < 8 || typeof password !== "string" || password.length < 12) {
      return res.status(400).json({ success: false, message: "Informations agent invalides. Mot de passe de 12 caractères minimum requis." });
    }
    const emailNormalise = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await User().insertOne({ nom: nom.trim(), email: emailNormalise, telephone: telephone.trim(), password: passwordHash, role: "agent", actif: true, createdAt: new Date(), creePar: new ObjectId(req.utilisateur.id) });
    return res.status(201).json({ success: true, agent: { id: result.insertedId, nom: nom.trim(), email: emailNormalise, role: "agent" } });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ success: false, message: "Cette adresse courriel est déjà utilisée." });
    console.error("Création agent :", error);
    return res.status(500).json({ success: false, message: "Impossible de créer le compte agent." });
  }
}
