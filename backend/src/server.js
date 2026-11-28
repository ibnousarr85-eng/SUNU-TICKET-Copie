import app from "./app.js";
import { connectDB, getDB } from "./config/database.js";
import { assurerCompagniesLignes, lireLignes } from "./services/transitService.js";

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith("remplacer_")) {
      throw new Error("JWT_SECRET doit être défini avec au moins 32 caractères aléatoires.");
    }
    if (process.env.NODE_ENV === "production") {
      if (!process.env.FRONTEND_ORIGIN) throw new Error("FRONTEND_ORIGIN doit être configuré en production.");
      if (!process.env.PUBLIC_APP_URL?.startsWith("https://") || !process.env.PUBLIC_API_URL?.startsWith("https://")) {
        throw new Error("PUBLIC_APP_URL et PUBLIC_API_URL doivent utiliser HTTPS en production.");
      }
    }
    await connectDB();

    const db = getDB();

    await db.collection("users").createIndex(
      { email: 1 },
      { unique: true }
    );

    await db.collection("bookings").createIndex(
      { numero: 1 },
      { unique: true }
    );

    await db.collection("bookings").createIndex({
      utilisateurId: 1,
      createdAt: -1,
    });

    await db.collection("trips").createIndex({
      depart: 1,
      destination: 1,
      dateDepart: 1,
    });

    await db.collection("companies").createIndex(
      { codeLigne: 1 },
      {
        name: "unique_company_per_transit_line",
        unique: true,
        partialFilterExpression: { codeLigne: { $exists: true } },
      },
    );

    await db.collection("trips").createIndex(
      { ligneCode: 1, depart: 1, destination: 1, dateDepart: 1 },
      {
        name: "unique_transit_departure",
        unique: true,
        partialFilterExpression: { ligneCode: { $exists: true } },
      },
    );

    await assurerCompagniesLignes(await lireLignes());

    await db.collection("tickets").createIndex(
  { numero: 1 },
  { unique: true }
);

await db.collection("tickets").createIndex(
  { tokenHash: 1 },
  { unique: true }
);

await db.collection("tickets").createIndex(
  { reservationId: 1, place: 1 },
  { unique: true, partialFilterExpression: { place: { $exists: true } } }
);

await db.collection("tickets").createIndex({
  reservationId: 1,
});

await db.collection("payments").createIndex(
  { reference: 1 },
  { unique: true }
);

    const indexPaiementEnAttente = (await db.collection("payments").listIndexes().toArray())
      .find((index) => index.key?.reservationId === 1 && Object.keys(index.key).length === 1);
    if (indexPaiementEnAttente) {
      const indexCompatible = indexPaiementEnAttente.unique === true
        && indexPaiementEnAttente.partialFilterExpression?.statut === "en_attente";
      if (!indexCompatible) {
        throw new Error("L’index payments.reservationId existe avec des règles incompatibles.");
      }
    } else {
      await db.collection("payments").createIndex(
        { reservationId: 1 },
        {
          name: "one_pending_payment_per_booking",
          unique: true,
          partialFilterExpression: { statut: "en_attente" },
        }
      );
    }

await db.collection("payments").createIndex({
  utilisateurId: 1,
  createdAt: -1,
});

    console.log("Index MongoDB créés.");

    app.listen(PORT, () => {
      console.log(`SUNU-TICKET : http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Erreur de démarrage :", error.message);
    process.exit(1);
  }
}

startServer();
