// Importer lignes et billets dans MongoDB avec le pilote officiel
// Lancement : npm run import (MONGO_URI vient du fichier .env)
import { MongoClient } from "mongodb";
import { lireLignes, lireBillets } from "./lib/donnees.js";

const client = new MongoClient(process.env.MONGO_URI, {
  serverSelectionTimeoutMS: 3000,
});

try {
  await client.connect();

  const db = client.db();

  const lignes = await lireLignes();

  const billets = (await lireBillets()).map((b) => ({
    ...b,
    vendu: new Date(b.vendu),
  }));

  await db.collection("lignes").deleteMany({});
  await db.collection("billets").deleteMany({});

  await db.collection("lignes").insertMany(lignes);

  const { insertedCount } = await db
    .collection("billets")
    .insertMany(billets);

  await db
    .collection("billets")
    .createIndex({ numero: 1 }, { unique: true });

  console.log(
    `${lignes.length} lignes, ${insertedCount} billets importés`,
  );

  // Chiffre d'affaires par ligne, calculé par MongoDB
  const parLigne = await db
    .collection("billets")
    .aggregate([
      { $match: { statut: "validé" } },
      {
        $group: {
          _id: "$ligne",
          billets: { $sum: 1 },
          montant: { $sum: "$prix" },
        },
      },
      { $sort: { _id: 1 } },
    ])
    .toArray();

  console.table(parLigne);
} catch (erreur) {
  console.error(`Import impossible : ${erreur.message}`);
  process.exitCode = 1;
} finally {
  await client.close();
}