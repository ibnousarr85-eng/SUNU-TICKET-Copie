import { randomBytes, createHash } from "node:crypto";
import QRCode from "qrcode";
import { ObjectId } from "mongodb";

import { Ticket } from "../models/Ticket.js";
import { Booking } from "../models/Booking.js";

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export async function genererBillets(reservationId) {
  const reservation = await Booking().findOne({
    _id: new ObjectId(reservationId),
    paiementStatut: "paye",
    statut: "confirmee",
  });

  if (!reservation) {
    throw new Error("Réservation non payée ou non confirmée.");
  }

  const billetsHistoriques = await Ticket()
    .find({ reservationId: reservation._id, place: { $exists: false } })
    .sort({ _id: 1 })
    .toArray();
  for (let index = 0; index < Math.min(billetsHistoriques.length, reservation.nombrePlaces); index++) {
    try {
      await Ticket().updateOne(
        { _id: billetsHistoriques[index]._id, place: { $exists: false } },
        { $set: { place: index + 1 } }
      );
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }
  }

  const billetsExistants = await Ticket().countDocuments({
    reservationId: reservation._id,
  });

  if (billetsExistants >= reservation.nombrePlaces) {
    return Ticket().find({ reservationId: reservation._id }).project({ tokenHash: 0 }).toArray();
  }

  for (let i = 0; i < reservation.nombrePlaces; i++) {
    const place = i + 1;
    if (await Ticket().findOne({ reservationId: reservation._id, place })) continue;
    const token = randomBytes(32).toString("hex");
    const numero = `ST-${randomBytes(6).toString("hex").toUpperCase()}`;
    const qrCode = await QRCode.toDataURL(token);
    const billet = {
      numero,
      reservationId: reservation._id,
      place,
      utilisateurId: reservation.utilisateurId,
      voyageId: reservation.voyageId,
      tokenHash: hashToken(token),
      qrCode,
      statut: "valide",
      utilise: false,
      createdAt: new Date(),
    };
    try {
      await Ticket().updateOne(
        { reservationId: reservation._id, place },
        { $setOnInsert: billet },
        { upsert: true }
      );
    } catch (error) {
      // Concurrent webhook retries can race on the unique reservation/place index.
      if (error?.code !== 11000) throw error;
    }
  }

  const billets = await Ticket().find({ reservationId: reservation._id }).sort({ place: 1 }).project({ tokenHash: 0 }).toArray();
  if (billets.length !== reservation.nombrePlaces) throw new Error("La génération des billets est incomplète.");
  return billets;
}

export { hashToken };
