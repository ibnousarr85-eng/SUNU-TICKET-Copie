// Vendre un billet en ligne de commande :
// node 03-billet.js --ligne A --de Dakar --a Rufisque --paiement Wave

import { parseArgs } from "node:util";
import { mkdir, writeFile, appendFile } from "node:fs/promises";
import path from "node:path";
import { lireLignes } from "./lib/donnees.js";

import {
  trouverLigne,
  trouverGare,
  calculerPrix,
  dureeMinutes,
  prochainsPassages,
  formatFCFA,
  enHeure,
} from "./lib/tarifs.js";

try {
  const { values } = parseArgs({
    options: {
      ligne: { type: "string", short: "l" },
      de: { type: "string" },
      a: { type: "string" },
      paiement: { type: "string", default: "Wave" },
      heure: { type: "string" }, // pour les essais : --heure 07:10
    },
  });

  const lignes = await lireLignes();
  const ligne = trouverLigne(lignes, values.ligne);
  const prix = calculerPrix(ligne, values.de, values.a);

  const sens =
    trouverGare(ligne, values.a).km >
    trouverGare(ligne, values.de).km
      ? "aller"
      : "retour";

  const maintenant = new Date();

  const heure =
    values.heure ??
    enHeure(
      maintenant.getHours() * 60 + maintenant.getMinutes(),
    );

  const billet = {
    numero: `TK-${Date.now().toString(36).toUpperCase()}`,
    ligne: ligne.code,
    depart: values.de,
    arrivee: values.a,
    prix,
    paiement: values.paiement,
    vendu: maintenant.toISOString(),
  };

  const passages = prochainsPassages(
    ligne,
    values.de,
    heure,
    sens,
  );

  const ticket = [
    "================================",
    "        SUNU TRANSIT",
    ` Ligne ${ligne.code} · ${ligne.mode}`,
    "--------------------------------",
    ` Billet ${billet.numero}`,
    ` Trajet ${billet.depart} → ${billet.arrivee}`,
    ` Durée ~${dureeMinutes(ligne, values.de, values.a)} min`,
    ` Passages ${passages.join(" · ")}`,
    ` Prix      ${formatFCFA(prix)} (${billet.paiement})`,
    "================================",
  ].join("\n");

  // 1. Le ticket dans un fichier texte
  const dossier = path.join(
    import.meta.dirname,
    "sorties",
    "billets",
  );

  await mkdir(dossier, { recursive: true });

  await writeFile(
    path.join(dossier, `${billet.numero}.txt`),
    ticket,
  );

  // 2. Une ligne JSON ajoutée au journal des ventes
  await appendFile(
    path.join(import.meta.dirname, "sorties", "ventes.jsonl"),
    JSON.stringify(billet) + "\n",
  );

  console.log(ticket);

} catch (erreur) {
  console.error(`Vente impossible : ${erreur.message}`);
  process.exitCode = 1;
}