import { readFile } from "node:fs/promises";
import { ObjectId } from "mongodb";
import { Company } from "../models/Company.js";
import { Trip } from "../models/Trip.js";
import { calculerPrix, dureeMinutes, enMinutes } from "../../../lib/tarifs.js";

const lignesUrl = new URL("../../../donnees/lignes.json", import.meta.url);

export async function lireLignes() {
  return JSON.parse(await readFile(lignesUrl, "utf8"));
}

export async function assurerCompagniesLignes(lignes) {
  if (lignes.length) {
    await Company().bulkWrite(lignes.map((ligne) => ({
      updateOne: {
        filter: { codeLigne: ligne.code },
        update: { $setOnInsert: {
          codeLigne: ligne.code,
          nom: ligne.nom,
          mode: ligne.mode,
          description: `${ligne.mode} · ${ligne.gares[0].nom} – ${ligne.gares.at(-1).nom}`,
          email: "",
          adresse: "",
          actif: true,
          createdAt: new Date(),
        } },
        upsert: true,
      },
    })), { ordered: false });
  }

  const documents = await Company().find({ codeLigne: { $in: lignes.map((ligne) => ligne.code) }, actif: true }).toArray();
  const compagnies = new Map(documents.map((compagnie) => [compagnie.codeLigne, compagnie]));
  return compagnies;
}

function dateAuJour(date, minutes) {
  const resultat = new Date(`${date}T00:00:00.000Z`);
  resultat.setUTCMinutes(minutes);
  return resultat;
}

export async function materialiserVoyagesLignes({ depart, destination, date, compagnieId }) {
  const lignes = await lireLignes();
  const compagnies = await assurerCompagniesLignes(lignes);
  const maintenant = new Date();
  const departRecherche = depart.toLocaleLowerCase("fr");
  const destinationRecherche = destination.toLocaleLowerCase("fr");
  const operations = [];

  for (const ligne of lignes) {
    const compagnie = compagnies.get(ligne.code);
    if (!compagnie || (compagnieId && String(compagnie._id) !== compagnieId)) continue;

    const indexDepart = ligne.gares.findIndex((gare) => gare.nom.toLocaleLowerCase("fr") === departRecherche);
    const indexDestination = ligne.gares.findIndex((gare) => gare.nom.toLocaleLowerCase("fr") === destinationRecherche);
    if (indexDepart < 0 || indexDestination < 0 || indexDepart === indexDestination) continue;

    const origine = ligne.gares[indexDepart];
    const arrivee = ligne.gares[indexDestination];
    const terminus = indexDepart < indexDestination ? ligne.gares[0] : ligne.gares.at(-1);
    const tarif = calculerPrix(ligne, origine.nom, arrivee.nom);
    const duree = dureeMinutes(ligne, origine.nom, arrivee.nom);
    const decalage = dureeMinutes(ligne, terminus.nom, origine.nom);
    const places = Number(ligne.placesParDepart || 40);

    for (let passage = enMinutes(ligne.premier); passage <= enMinutes(ligne.dernier); passage += ligne.frequenceMin) {
      const minuteDepart = passage + decalage;
      if (minuteDepart >= 24 * 60) continue;

      const dateDepart = dateAuJour(date, minuteDepart);
      if (dateDepart <= maintenant) continue;

      const voyage = {
        ligneCode: ligne.code,
        compagnieId: compagnie._id,
        compagnieNom: compagnie.nom,
        depart: origine.nom,
        destination: arrivee.nom,
        dateDepart,
        dateArrivee: new Date(dateDepart.getTime() + duree * 60_000),
        prix: tarif,
        nombrePlaces: places,
        placesDisponibles: places,
        bus: `${ligne.mode} · ligne ${ligne.code}`,
        statut: "ouvert",
        createdAt: new Date(),
      };

      operations.push({
        updateOne: {
          filter: { ligneCode: ligne.code, depart: origine.nom, destination: arrivee.nom, dateDepart },
          update: { $setOnInsert: voyage },
          upsert: true,
        },
      });
    }
  }

  if (operations.length) {
    try {
      await Trip().bulkWrite(operations, { ordered: false });
    } catch (error) {
      // Concurrent searches can race on the unique departure index; ignore only duplicate-key races.
      const writeErrors = error?.writeErrors || error?.result?.getWriteErrors?.() || [];
      if (error?.code !== 11000 && (!writeErrors.length || writeErrors.some((item) => item.code !== 11000))) throw error;
    }
  }
}
