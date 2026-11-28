import { Company } from "../models/Company.js";
import { User } from "../models/User.js";
import { getDB } from "../config/database.js";
import { ObjectId } from "mongodb";
import bcrypt from "bcryptjs";

export async function getCompanies(req, res) {
  try {
    const companies = await Company()
      .find({ actif: true })
      .sort({ nom: 1 })
      .toArray();

    res.json({
      success: true,
      total: companies.length,
      compagnies: companies,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Impossible de récupérer les compagnies.",
    });
  }
}

export async function createCompany(req, res) {
  try {
    const { nom, description, telephone, email, adresse } = req.body;
    if (typeof nom !== "string" || nom.trim().length < 2 || typeof telephone !== "string" || telephone.trim().length < 8) {
      return res.status(400).json({ success: false, message: "Un nom de compagnie et un téléphone valide sont requis." });
    }
    const nomNormalise = nom.trim();

    const existe = await Company().findOne({
      nom: { $regex: `^${nomNormalise.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
    });

    if (existe) {
      return res.status(409).json({
        success: false,
        message: "Cette compagnie existe déjà.",
      });
    }

    const compagnie = {
      nom: nomNormalise,
      description: description || "",
      telephone,
      email: email || "",
      adresse: adresse || "",
      actif: true,
      createdAt: new Date(),
    };

    const resultat = await Company().insertOne(compagnie);

    res.status(201).json({
      success: true,
      message: "Compagnie créée avec succès.",
      compagnie: {
        _id: resultat.insertedId,
        ...compagnie,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la création de la compagnie.",
    });
  }
}

export async function createCompanyAccount(req, res) {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Identifiant de compagnie invalide." });
    const { nom, email, telephone, password } = req.body;
    if (typeof nom !== "string" || nom.trim().length < 2 || typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email) || typeof telephone !== "string" || telephone.trim().length < 8 || typeof password !== "string" || password.length < 12) {
      return res.status(400).json({ success: false, message: "Nom, courriel, téléphone et mot de passe d’au moins 12 caractères requis." });
    }
    const compagnie = await Company().findOne({ _id: new ObjectId(req.params.id), actif: true });
    if (!compagnie) return res.status(404).json({ success: false, message: "Compagnie introuvable." });
    const emailNormalise = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await User().insertOne({
      nom: nom.trim(), email: emailNormalise, telephone: telephone.trim(), password: passwordHash,
      role: "company", companyId: compagnie._id, actif: true, createdAt: new Date(),
    });
    return res.status(201).json({ success: true, utilisateur: { id: result.insertedId, nom: nom.trim(), email: emailNormalise, role: "company", companyId: compagnie._id } });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ success: false, message: "Cette adresse courriel est déjà utilisée." });
    console.error("Création compte compagnie :", error);
    return res.status(500).json({ success: false, message: "Impossible de créer le compte compagnie." });
  }
}

export async function getCompanyDashboard(req, res) {
  try {
    if (!ObjectId.isValid(req.utilisateur.companyId)) return res.status(403).json({ success: false, message: "Aucune compagnie n’est associée à ce compte." });
    const companyId = new ObjectId(req.utilisateur.companyId);
    const [compagnie, voyages, reservations, chiffreAffaires] = await Promise.all([
      Company().findOne({ _id: companyId, actif: true }),
      getDB().collection("trips").find({ compagnieId: companyId }).sort({ dateDepart: 1 }).limit(100).toArray(),
      getDB().collection("bookings").find({ compagnieId: companyId }).sort({ createdAt: -1 }).limit(100).toArray(),
      getDB().collection("payments").aggregate([
        { $match: { statut: "paye" } },
        { $lookup: { from: "bookings", localField: "reservationId", foreignField: "_id", as: "reservation" } },
        { $unwind: "$reservation" },
        { $match: { "reservation.compagnieId": companyId } },
        { $group: { _id: null, total: { $sum: "$montant" } } },
      ]).toArray(),
    ]);
    if (!compagnie) return res.status(404).json({ success: false, message: "Compagnie introuvable ou désactivée." });
    return res.json({ success: true, compagnie, statistiques: { voyages: voyages.length, reservations: reservations.length, chiffreAffaires: chiffreAffaires[0]?.total || 0, devise: "XOF" }, voyages, reservations });
  } catch (error) {
    console.error("Tableau compagnie :", error);
    return res.status(500).json({ success: false, message: "Impossible de charger l’espace compagnie." });
  }
}
