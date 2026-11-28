import { getDB } from "../config/database.js";

export async function getDashboard(req, res) {
  try {
    const db = getDB();

    const [
      utilisateurs,
      compagnies,
      voyages,
      reservations,
      billets,
      paiements,
      chiffreAffaires,
    ] = await Promise.all([
      db.collection("users").countDocuments(),
      db.collection("companies").countDocuments(),
      db.collection("trips").countDocuments(),
      db.collection("bookings").countDocuments(),
      db.collection("tickets").countDocuments(),
      db.collection("payments").countDocuments(),
      db.collection("payments").aggregate([
        { $match: { statut: "paye" } },
        {
          $group: {
            _id: null,
            total: { $sum: "$montant" },
          },
        },
      ]).toArray(),
    ]);

    res.json({
      success: true,
      statistiques: {
        utilisateurs,
        compagnies,
        voyages,
        reservations,
        billets,
        paiements,
        chiffreAffaires:
          chiffreAffaires[0]?.total || 0,
        devise: "FCFA",
      },
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Impossible de charger le tableau de bord.",
    });
  }
}