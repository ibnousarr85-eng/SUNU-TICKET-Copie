import { ObjectId } from "mongodb";
import { Trip } from "../models/Trip.js";
import { Company } from "../models/Company.js";
import { materialiserVoyagesLignes } from "../services/transitService.js";

export async function getTrips(req, res) {
  try {
    const depart = (req.query.depart || "").trim();
    const destination = (req.query.destination || "").trim();
    const date = (req.query.date || "").trim();
    const compagnieId = (req.query.compagnieId || "").trim();

    if (compagnieId && !ObjectId.isValid(compagnieId)) {
      return res.status(400).json({ success: false, message: "Identifiant de compagnie invalide." });
    }

    const maintenant = new Date();

    const filtre = {
      statut: "ouvert",
      placesDisponibles: { $gt: 0 },
      dateDepart: { $gte: maintenant },
    };

    // Filtrer par ville de départ
    if (depart) {
      filtre.depart = {
        $regex: depart.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
    }

    // Filtrer par destination
    if (destination) {
      filtre.destination = {
        $regex: destination.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
    }

    // Filtrer par date
    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ success: false, message: "Date invalide." });
      }
      const debut = new Date(`${date}T00:00:00.000Z`);
      const fin = new Date(debut);
      fin.setUTCDate(fin.getUTCDate() + 1);

      if (Number.isNaN(debut.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Date invalide.",
        });
      }
      if (debut.toISOString().slice(0, 10) !== date) {
        return res.status(400).json({ success: false, message: "Date invalide." });
      }

      if (depart && destination) {
        await materialiserVoyagesLignes({ depart, destination, date, compagnieId });
      }

      const dateMinimum =
        debut > maintenant ? debut : maintenant;

      filtre.dateDepart = {
        $gte: dateMinimum,
        $lt: fin,
      };
    }

    if (compagnieId) filtre.compagnieId = new ObjectId(compagnieId);

    const voyages = await Trip()
      .find(filtre)
      .sort({ dateDepart: 1 })
      .toArray();

    return res.status(200).json({
      success: true,
      total: voyages.length,
      voyages,
    });

  } catch (error) {
    console.error("Erreur recherche voyages :", error);

    return res.status(500).json({
      success: false,
      message: "Impossible de récupérer les voyages.",
    });
  }
}

export async function createTrip(req, res) {
  try {
    let {
      compagnieId,
      depart,
      destination,
      dateDepart,
      dateArrivee,
      prix,
      nombrePlaces,
      bus,
    } = req.body;

    if (req.utilisateur.role === "company") compagnieId = req.utilisateur.companyId;

    if (!ObjectId.isValid(compagnieId)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de compagnie invalide.",
      });
    }

    const compagnie = await Company().findOne({
      _id: new ObjectId(compagnieId),
      actif: true,
    });

    if (!compagnie) {
      return res.status(404).json({
        success: false,
        message: "Compagnie introuvable.",
      });
    }

    if (depart.trim().toLowerCase() === destination.trim().toLowerCase()) {
      return res.status(400).json({ success: false, message: "Le départ et la destination doivent être différents." });
    }

    const debut = new Date(dateDepart);
    const arrivee = new Date(dateArrivee);

    if (
      Number.isNaN(debut.getTime()) ||
      Number.isNaN(arrivee.getTime()) ||
      debut <= new Date() ||
      arrivee <= debut
    ) {
      return res.status(400).json({
        success: false,
        message: "Les dates du voyage sont invalides.",
      });
    }

    const voyage = {
      compagnieId: compagnie._id,
      compagnieNom: compagnie.nom,
      depart,
      destination,
      dateDepart: debut,
      dateArrivee: arrivee,
      prix: Number(prix),
      nombrePlaces: Number(nombrePlaces),
      placesDisponibles: Number(nombrePlaces),
      bus: bus || "",
      statut: "ouvert",
      createdAt: new Date(),
    };

    const resultat = await Trip().insertOne(voyage);

    res.status(201).json({
      success: true,
      message: "Voyage publié avec succès.",
      voyage: {
        _id: resultat.insertedId,
        ...voyage,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la création du voyage.",
    });
  }
}

export async function getTripById(req, res) {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant invalide.",
      });
    }

    const voyage = await Trip().findOne({
      _id: new ObjectId(req.params.id),
    });

    if (!voyage) {
      return res.status(404).json({
        success: false,
        message: "Voyage introuvable.",
      });
    }

    res.json({
      success: true,
      voyage,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération du voyage.",
    });
  }
}
