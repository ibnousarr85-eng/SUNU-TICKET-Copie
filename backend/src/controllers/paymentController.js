import { ObjectId } from "mongodb";
import { randomBytes } from "node:crypto";
import { Payment } from "../models/Payment.js";
import { Booking } from "../models/Booking.js";
import { Ticket } from "../models/Ticket.js";
import { genererBillets } from "../services/ticketService.js";
import { createProviderCheckout, getWaveCheckoutSession, verifyOrangeWebhook, verifyWaveWebhook } from "../services/paymentProviderService.js";

async function finaliserPaiement(paiement, confirmePar = null, transactionId = null) {
  if (paiement.statut !== "paye") {
    const fields = { statut: "paye", confirmedAt: new Date() };
    if (confirmePar) fields.confirmePar = confirmePar;
    if (transactionId) fields.transactionId = transactionId;
    const resultat = await Payment().updateOne({ _id: paiement._id, statut: "en_attente" }, { $set: fields });
    if (!resultat.modifiedCount) {
      const actuel = await Payment().findOne({ _id: paiement._id });
      if (actuel?.statut !== "paye") throw new Error("Le paiement a déjà été traité.");
    }
  }
  await Booking().updateOne(
    { _id: paiement.reservationId, paiementStatut: "en_attente", statut: "en_attente_paiement" },
    { $set: { paiementStatut: "paye", statut: "confirmee", paymentState: "paid", confirmedAt: new Date() } }
  );
  try {
    return await genererBillets(paiement.reservationId.toString());
  } catch (error) {
    if (!/existent déjà/.test(error.message)) throw error;
    return Ticket().find({ reservationId: paiement.reservationId }).project({ tokenHash: 0 }).toArray();
  }
}

export function getPaymentMethods(req, res) {
  return res.json({ success: true, demoAvailable: process.env.NODE_ENV !== "production" });
}

export async function initierPaiement(req, res) {
  try {
    const { reservationId, moyenPaiement } = req.body;
    if (!ObjectId.isValid(reservationId)) return res.status(400).json({ success: false, message: "Identifiant de réservation invalide." });
    const modeDemoAutorise = process.env.NODE_ENV !== "production";
    if (!["wave", "orange_money", "agence", ...(modeDemoAutorise ? ["demo"] : [])].includes(moyenPaiement)) return res.status(400).json({ success: false, message: "Moyen de paiement non accepté." });

    const reservation = await Booking().findOne({
      _id: new ObjectId(reservationId), utilisateurId: new ObjectId(req.utilisateur.id),
      statut: "en_attente_paiement", paiementStatut: "en_attente",
    });
    if (!reservation) return res.status(404).json({ success: false, message: "Réservation introuvable ou déjà traitée." });

    const paiementExistant = await Payment().findOne({ reservationId: reservation._id, statut: "en_attente" });
    if (paiementExistant) return res.status(200).json({ success: true, message: "Une demande de paiement est déjà en attente.", paiement: paiementExistant, checkoutUrl: paiementExistant.checkoutUrl });

    const verrou = await Booking().updateOne(
      {
        _id: reservation._id,
        utilisateurId: reservation.utilisateurId,
        statut: "en_attente_paiement",
        paiementStatut: "en_attente",
        $or: [
          { paymentState: { $exists: false } },
          { paymentState: "idle" },
          { paymentState: "requested", paymentLockUntil: { $lt: new Date() } },
        ],
      },
      { $set: { paymentState: "requested", paymentLockUntil: new Date(Date.now() + 30_000) } }
    );
    if (!verrou.modifiedCount) {
      const paiementActif = await Payment().findOne({ reservationId: reservation._id, statut: "en_attente" });
      if (paiementActif) return res.status(200).json({ success: true, message: "Une demande de paiement est déjà en attente.", paiement: paiementActif, checkoutUrl: paiementActif.checkoutUrl });
      return res.status(409).json({ success: false, message: "La réservation est en cours d’annulation ou de paiement." });
    }

    const paiement = {
      reference: `PAY-${randomBytes(8).toString("hex").toUpperCase()}`,
      reservationId: reservation._id, utilisateurId: reservation.utilisateurId,
      montant: reservation.montantTotal, devise: "XOF", moyenPaiement,
      statut: "en_attente", createdAt: new Date(),
    };
    let insertedId;
    try {
      ({ insertedId } = await Payment().insertOne(paiement));
    } catch (error) {
      if (error?.code !== 11000) {
        await Booking().updateOne({ _id: reservation._id, paymentState: "requested" }, { $set: { paymentState: "idle" }, $unset: { paymentLockUntil: "" } });
        throw error;
      }
      const demandeEnCours = await Payment().findOne({ reservationId: reservation._id, statut: "en_attente" });
      if (!demandeEnCours) {
        await Booking().updateOne({ _id: reservation._id, paymentState: "requested" }, { $set: { paymentState: "idle" }, $unset: { paymentLockUntil: "" } });
        throw error;
      }
      return res.status(200).json({ success: true, message: "Une demande de paiement est déjà en attente.", paiement: demandeEnCours, checkoutUrl: demandeEnCours.checkoutUrl });
    }
    paiement._id = insertedId;
    await Booking().updateOne({ _id: reservation._id, paymentState: "requested" }, { $unset: { paymentLockUntil: "" } });

    if (moyenPaiement === "demo") {
      const billets = await finaliserPaiement(paiement, req.utilisateur.id, `DEMO-${paiement.reference}`);
      const paiementConfirme = await Payment().findOne({ _id: insertedId });
      return res.status(201).json({
        success: true,
        message: "Paiement de démonstration validé (aucun débit réel). Billets QR générés.",
        paiement: paiementConfirme,
        totalBillets: billets.length,
        numerosBillets: billets.map((billet) => billet.numero),
        information: "Mode démonstration : aucun paiement réel n’a été effectué.",
      });
    }

    if (moyenPaiement !== "agence") {
      try {
        const checkout = await createProviderCheckout(paiement);
        await Payment().updateOne({ _id: insertedId }, { $set: { providerSessionId: checkout.providerSessionId, checkoutUrl: checkout.checkoutUrl } });
        Object.assign(paiement, checkout);
      } catch (error) {
        const configurationFailure = /API_KEY|WEBHOOK_SECRET|ADAPTER|PUBLIC_APP_URL|PUBLIC_API_URL|nâ€™est pas configurÃ©|nÃ©cessite/.test(error.message);
        const definiteRejection = Number.isInteger(error.status) && error.status >= 400 && error.status < 500;
        if (!configurationFailure && !definiteRejection) {
          console.error("RÃ©ponse prestataire ambiguÃ«; demande conservÃ©e en attente :", error.message);
          return res.status(502).json({ success: false, message: "Le prestataire n’a pas confirmé la création. La demande reste en vérification; ne recommencez pas le paiement.", paiement });
        }
        const resultat = await Payment().updateOne({ _id: insertedId, statut: "en_attente" }, { $set: { statut: "echec", erreurPrestataire: error.message, updatedAt: new Date() } });
        if (resultat.modifiedCount) await Booking().updateOne({ _id: reservation._id, statut: "en_attente_paiement", paymentState: "requested" }, { $set: { paymentState: "idle" }, $unset: { paymentLockUntil: "" } });
        console.error("Échec session paiement :", error.message);
        const status = /n’est pas configuré|nécessite l’URL|PUBLIC_APP_URL|SECRET|TOKEN/.test(error.message) ? 503 : 502;
        return res.status(status).json({ success: false, message: error.message });
      }
    }
    return res.status(201).json({
      success: true, message: "Demande de paiement créée.",
      paiement, checkoutUrl: paiement.checkoutUrl,
      information: moyenPaiement === "agence"
        ? "Présentez votre référence de paiement à l’agence."
        : "Ouvrez le lien sécurisé pour terminer le paiement.",
    });
  } catch (error) {
    console.error("Initiation paiement :", error);
    return res.status(500).json({ success: false, message: "Impossible d’initier le paiement." });
  }
}

export async function getMyPayments(req, res) {
  try {
    const paiements = await Payment().find({ utilisateurId: new ObjectId(req.utilisateur.id) }).sort({ createdAt: -1 }).toArray();
    return res.json({ success: true, total: paiements.length, paiements });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Impossible de récupérer les paiements." });
  }
}

export async function actualiserStatutPaiement(req, res) {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Identifiant de paiement invalide." });
    let paiement = await Payment().findOne({ _id: new ObjectId(req.params.id), utilisateurId: new ObjectId(req.utilisateur.id) });
    if (!paiement) return res.status(404).json({ success: false, message: "Paiement introuvable." });
    if (paiement.statut === "en_attente" && paiement.moyenPaiement === "wave" && paiement.providerSessionId) {
      const session = await getWaveCheckoutSession(paiement.providerSessionId);
      if (session.payment_status === "succeeded") {
        if (String(session.amount) !== String(paiement.montant) || session.currency !== paiement.devise) return res.status(409).json({ success: false, message: "Montant ou devise Wave incorrect." });
        await finaliserPaiement(paiement, null, session.transaction_id);
      } else if (session.checkout_status === "expired" || session.payment_status === "cancelled") {
        const result = await Payment().updateOne({ _id: paiement._id, statut: "en_attente" }, { $set: { statut: "echec", updatedAt: new Date() } });
        if (result.modifiedCount) await Booking().updateOne({ _id: paiement.reservationId, statut: "en_attente_paiement", paymentState: "requested" }, { $set: { paymentState: "idle" }, $unset: { paymentLockUntil: "" } });
      }
      paiement = await Payment().findOne({ _id: paiement._id });
    }
    return res.json({ success: true, paiement });
  } catch (error) {
    console.error("Actualisation statut paiement :", error.message);
    return res.status(502).json({ success: false, message: "Le statut du paiement n’a pas pu être actualisé." });
  }
}

export async function getAgencyPendingPayments(req, res) {
  try {
    const paiements = await Payment().find({ moyenPaiement: "agence", statut: "en_attente" }).sort({ createdAt: 1 }).toArray();
    return res.json({ success: true, total: paiements.length, paiements });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Impossible de récupérer les paiements en agence." });
  }
}

export async function confirmerPaiementAgence(req, res) {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Identifiant de paiement invalide." });
    const paiement = await Payment().findOne({ _id: new ObjectId(req.params.id) });
    if (!paiement) return res.status(404).json({ success: false, message: "Paiement introuvable." });
    if (paiement.moyenPaiement !== "agence") return res.status(409).json({ success: false, message: "Seuls les paiements en agence peuvent être confirmés manuellement." });
    if (!["en_attente", "paye"].includes(paiement.statut)) return res.status(409).json({ success: false, message: "Ce paiement ne peut pas être confirmé." });
    const billets = await finaliserPaiement(paiement, req.utilisateur.id);
    return res.json({ success: true, message: "Paiement confirmé et billets générés.", totalBillets: billets.length, numerosBillets: billets.map((billet) => billet.numero) });
  } catch (error) {
    console.error("Confirmation paiement agence :", error);
    return res.status(500).json({ success: false, message: "Impossible de finaliser le paiement." });
  }
}

export async function confirmerPaiementDemo(req, res) {
  try {
    if (process.env.NODE_ENV === "production") return res.status(404).json({ success: false, message: "La démonstration est désactivée." });
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Identifiant de paiement invalide." });
    const paiement = await Payment().findOne({
      _id: new ObjectId(req.params.id),
      utilisateurId: new ObjectId(req.utilisateur.id),
      moyenPaiement: "agence",
      statut: "en_attente",
    });
    if (!paiement) return res.status(404).json({ success: false, message: "Paiement agence en attente introuvable." });
    const conversion = await Payment().updateOne({ _id: paiement._id, statut: "en_attente", moyenPaiement: "agence" }, { $set: { moyenPaiement: "demo" } });
    if (!conversion.modifiedCount) return res.status(409).json({ success: false, message: "Ce paiement vient d’être traité. Actualisez votre espace client." });
    paiement.moyenPaiement = "demo";
    const billets = await finaliserPaiement(paiement, req.utilisateur.id, `DEMO-${paiement.reference}`);
    return res.json({
      success: true,
      message: "Paiement de démonstration validé (aucun débit réel). Billets QR générés.",
      totalBillets: billets.length,
      numerosBillets: billets.map((billet) => billet.numero),
    });
  } catch (error) {
    console.error("Confirmation paiement démo :", error);
    return res.status(500).json({ success: false, message: "Impossible de valider ce paiement de démonstration." });
  }
}

export async function recevoirWebhookWave(req, res) {
  if (!verifyWaveWebhook(req.rawBody, req.get("Wave-Signature"), process.env.WAVE_WEBHOOK_SECRET)) {
    return res.status(401).json({ success: false, message: "Signature Wave invalide." });
  }
  let event;
  try { event = JSON.parse(req.rawBody.toString("utf8")); }
  catch { return res.status(400).json({ success: false, message: "Événement JSON invalide." }); }
  if (!event?.id || !event?.type || !event?.data?.id) return res.status(400).json({ success: false, message: "Événement Wave incomplet." });
  if (!event.type.startsWith("checkout.session.")) return res.json({ success: true, ignored: true });
  try {
    const paiement = await Payment().findOne({ $or: [{ providerSessionId: event.data.id }, { reference: event.data.client_reference }], moyenPaiement: "wave" });
    if (!paiement) return res.status(404).json({ success: false, message: "Paiement SUNU-TICKET introuvable." });
    if (paiement.providerSessionId && paiement.providerSessionId !== event.data.id) return res.status(409).json({ success: false, message: "La session Wave ne correspond pas à la demande." });
    if (event.type === "checkout.session.completed" && event.data.payment_status === "succeeded") {
      if (String(event.data.amount) !== String(paiement.montant) || event.data.currency !== paiement.devise) return res.status(409).json({ success: false, message: "Montant ou devise Wave incorrect." });
      await finaliserPaiement(paiement, null, event.data.transaction_id);
    } else if (event.type === "checkout.session.payment_failed") {
      const result = await Payment().updateOne({ _id: paiement._id, statut: "en_attente" }, { $set: { statut: "echec", updatedAt: new Date() } });
      if (result.modifiedCount) await Booking().updateOne({ _id: paiement.reservationId, statut: "en_attente_paiement", paymentState: "requested" }, { $set: { paymentState: "idle" }, $unset: { paymentLockUntil: "" } });
    }
    return res.json({ success: true, received: event.id });
  } catch (error) {
    console.error("Webhook Wave :", error);
    return res.status(500).json({ success: false, message: "Événement Wave non traité." });
  }
}

export async function recevoirWebhookOrange(req, res) {
  if (!verifyOrangeWebhook(req.rawBody, req.get("x-orange-signature"), process.env.ORANGE_MONEY_WEBHOOK_SECRET)) {
    return res.status(401).json({ success: false, message: "Signature de l’adaptateur Orange Money invalide." });
  }
  let event;
  try { event = JSON.parse(req.rawBody.toString("utf8")); }
  catch { return res.status(400).json({ success: false, message: "Événement Orange Money invalide." }); }
  if (!event?.reference || !event?.transaction_id || !["succeeded", "failed"].includes(event.status)) return res.status(400).json({ success: false, message: "Événement Orange Money incomplet." });
  try {
    const paiement = await Payment().findOne({ reference: event.reference, moyenPaiement: "orange_money" });
    if (!paiement) return res.status(404).json({ success: false, message: "Paiement SUNU-TICKET introuvable." });
    if (paiement.providerSessionId && paiement.providerSessionId !== event.transaction_id) return res.status(409).json({ success: false, message: "La transaction Orange Money ne correspond pas à la demande." });
    if (event.status === "succeeded") {
      if (Number(event.amount) !== paiement.montant || event.currency !== paiement.devise) return res.status(409).json({ success: false, message: "Montant ou devise Orange Money incorrect." });
      await finaliserPaiement(paiement, null, event.transaction_id);
    } else {
      const result = await Payment().updateOne({ _id: paiement._id, statut: "en_attente" }, { $set: { statut: "echec", updatedAt: new Date() } });
      if (result.modifiedCount) await Booking().updateOne({ _id: paiement.reservationId, statut: "en_attente_paiement", paymentState: "requested" }, { $set: { paymentState: "idle" }, $unset: { paymentLockUntil: "" } });
    }
    return res.json({ success: true });
  } catch (error) {
    console.error("Webhook Orange Money :", error);
    return res.status(500).json({ success: false, message: "Événement Orange Money non traité." });
  }
}
