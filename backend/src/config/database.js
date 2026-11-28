import { MongoClient } from "mongodb";

let client;
let database;

export async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    throw new Error("MONGO_URI est introuvable.");
  }

  client = new MongoClient(uri);

  await client.connect();

  // Respect the database in MONGO_URI unless DB_NAME explicitly overrides it.
  const databaseName = process.env.DB_NAME?.trim();
  database = databaseName ? client.db(databaseName) : client.db();

  console.log(`MongoDB connecté avec succès (${database.databaseName}).`);

  return database;
}

export function getDB() {
  if (!database) {
    throw new Error("La base de données n'est pas connectée.");
  }

  return database;
}

export async function closeDB() {
  if (client) {
    await client.close();
  }
}
