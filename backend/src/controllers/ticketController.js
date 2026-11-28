import { Ticket } from "../models/Ticket.js";
import { ObjectId } from "mongodb";
import { hashToken } from "../services/ticketService.js";

export async function verifierBillet(req, res) {
  try {
    const { token } = req.body;

    if (!token || typeof token !== "string") {
      return res.status(400).json({
        success: false,
        message: "QR code invalide.",
      });
    }

    const tokenHash = hashToken(token);

    const billet = await Ticket().findOneAndUpdate(
      {
        tokenHash,
        statut: "valide",
        utilise: false,
      },
      {
        $set: {
          utilise: true,
          statut: "utilise",
          dateUtilisation: new Date(),
          agentId: req.utilisateur.id,
        },
      },
      {
        returnDocument: "after",
      }
    );

    if (!billet) {
      return res.status(409).json({
        success: false,
        message: "Billet invalide ou déjà utilisé.",
      });
    }

    res.json({
      success: true,
      message: "Billet validé. Embarquement autorisé.",
      billet: {
        numero: billet.numero,
        dateUtilisation: billet.dateUtilisation,
      },
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Erreur lors de la vérification du billet.",
    });
  }
}

export async function getMyTickets(req, res) {
  try {
    const billets = await Ticket()
      .find({ utilisateurId: new ObjectId(req.utilisateur.id) })
      .project({ tokenHash: 0 })
      .sort({ createdAt: -1 })
      .toArray();
    res.json({ success: true, total: billets.length, billets });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Impossible de récupérer vos billets." });
  }
}
