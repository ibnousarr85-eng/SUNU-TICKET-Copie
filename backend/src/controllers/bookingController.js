import { ObjectId } from "mongodb";
import { randomBytes } from "node:crypto";
import { Booking } from "../models/Booking.js";
import { Trip } from "../models/Trip.js";
import { Payment } from "../models/Payment.js";

export async function createBooking(req, res) {
  let reservationId;
  let placeReservee = false;
  let voyageId;

  try {
    const { voyageId: id, nombrePlaces = 1 } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Identifiant de voyage invalide.",
      });
    }

    if (
      !Number.isInteger(nombrePlaces) ||
      nombrePlaces < 1 ||
      nombrePlaces > 5
    ) {
      return res.status(400).json({
        success: false,
        message: "Vous pouvez réserver entre 1 et 5 places.",
      });
    }

    voyageId = new ObjectId(id);

    const voyage = await Trip().findOne({
      _id: voyageId,
      statut: "ouvert",
      dateDepart: { $gt: new Date() },
      placesDisponibles: { $gte: nombrePlaces },
    });

    if (!voyage) {
      return res.status(404).json({
        success: false,
        message: "Voyage indisponible ou places insuffisantes.",
      });
    }

    const reservation = {
      numero: `ST-${randomBytes(6).toString("hex").toUpperCase()}`,
      utilisateurId: new ObjectId(req.utilisateur.id),
      voyageId,
      compagnieId: voyage.compagnieId,
      depart: voyage.depart,
      destination: voyage.destination,
      dateDepart: voyage.dateDepart,
      nombrePlaces,
      prixUnitaire: voyage.prix,
      montantTotal: voyage.prix * nombrePlaces,
      statut: "en_attente_paiement",
      paiementStatut: "en_attente",
      createdAt: new Date(),
    };

    const resultat = await Booking().insertOne(reservation);
    reservationId = resultat.insertedId;

    // Décrémentation atomique pour empêcher la surréservation.
    const modification = await Trip().updateOne(
      {
        _id: voyageId,
        statut: "ouvert",
        placesDisponibles: { $gte: nombrePlaces },
      },
      {
        $inc: { placesDisponibles: -nombrePlaces },
      }
    );

    if (modification.modifiedCount !== 1) {
      await Booking().deleteOne({ _id: reservationId });

      return res.status(409).json({
        success: false,
        message: "Les places viennent d'être réservées.",
      });
    }

    placeReservee = true;

    res.status(201).json({
      success: true,
      message: "Réservation créée. Paiement en attente.",
      reservation: {
        ...reservation,
        _id: reservationId,
      },
    });
  } catch (error) {
    if (reservationId && !placeReservee) {
      await Booking().deleteOne({ _id: reservationId }).catch(() => {});
    }

    console.error("Erreur réservation :", error.message);

    res.status(500).json({
      success: false,
      message: "Impossible de créer la réservation.",
    });
  }
}

export async function getMyBookings(req, res) {
  try {
    const reservations = await Booking()
      .find({
        utilisateurId: new ObjectId(req.utilisateur.id),
      })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({
      success: true,
      total: reservations.length,
      reservations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Impossible de récupérer vos réservations.",
    });
  }
}

export async function getBookingById(req, res) {
  try {
    const reservation = await Booking().findOne({
      _id: new ObjectId(req.params.id),
      utilisateurId: new ObjectId(req.utilisateur.id),
    });

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: "Réservation introuvable.",
      });
    }

    res.json({
      success: true,
      reservation,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Identifiant de réservation invalide.",
    });
  }
}

export async function cancelBooking(req, res) {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Identifiant de réservation invalide." });
    }
    const id = new ObjectId(req.params.id);
    const pendingPayment = await Payment().findOne({ reservationId: id, statut: "en_attente" });
    if (pendingPayment) {
      return res.status(409).json({ success: false, message: "Une demande de paiement est en cours. Contactez l’agence pour l’annuler." });
    }
    const reservation = await Booking().findOneAndUpdate(
      {
        _id: id,
        utilisateurId: new ObjectId(req.utilisateur.id),
        statut: "en_attente_paiement",
        paiementStatut: "en_attente",
        $or: [
          { paymentState: { $exists: false } },
          { paymentState: "idle" },
          { paymentState: "requested", paymentLockUntil: { $lt: new Date() } },
        ],
      },
      { $set: { statut: "annulee", cancelledAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!reservation) {
      return res.status(409).json({ success: false, message: "Cette réservation ne peut plus être annulée." });
    }
    await Trip().updateOne(
      { _id: reservation.voyageId },
      { $inc: { placesDisponibles: reservation.nombrePlaces } }
    );
    return res.json({ success: true, message: "Réservation annulée. Les places ont été libérées." });
  } catch (error) {
    console.error("Erreur annulation :", error);
    return res.status(500).json({ success: false, message: "Impossible d’annuler la réservation." });
  }
}
