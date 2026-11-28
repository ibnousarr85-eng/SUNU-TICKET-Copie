// Génère donnees/billets.json : 7 jours de ventes FICTIVES.
// Le générateur est « graine fixe » : mêmes données à chaque lancement.

import { writeFile } from "node:fs/promises";
import path from "node:path";
import { lireLignes, DOSSIER_DONNEES } from "../lib/donnees.js";
import { calculerPrix } from "../lib/tarifs.js";

function aleatoire(graine) {
  // mulberry32 : petit générateur pseudo-aléatoire reproductible
  return () => {
    graine |= 0;
    graine = (graine + 0x6d2b79f5) | 0;
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hasard = aleatoire(2026);

const choisir = (liste) =>
  liste[Math.floor(hasard() * liste.length)];

function tirerPondere(poids) {
  const total = Object.values(poids).reduce((a, b) => a + b, 0);
  let r = hasard() * total;

  for (const [valeur, p] of Object.entries(poids)) {
    if ((r -= p) < 0) return valeur;
  }
}

// Affluence : pointes de 7 h à 9 h et de 17 h à 19 h
const POIDS_HEURES = {
  5: 2,
  6: 6,
  7: 14,
  8: 14,
  9: 7,
  10: 4,
  11: 4,
  12: 5,
  13: 5,
  14: 4,
  15: 4,
  16: 6,
  17: 13,
  18: 13,
  19: 8,
  20: 4,
  21: 2,
};

const POIDS_PAIEMENT = {
  Wave: 45,
  "Orange Money": 25,
  Espèces: 20,
  Carte: 10,
};

const VENTES_PAR_JOUR = [430, 445, 452, 438, 470, 320, 210];

const lignes = await lireLignes();
const billets = [];
let numero = 0;

VENTES_PAR_JOUR.forEach((ventes, jour) => {
  for (let i = 0; i < ventes; i++) {
    const ligne = hasard() < 0.62 ? lignes[0] : lignes[1];
    const depart = choisir(ligne.gares);

    let arrivee = choisir(ligne.gares);

    while (arrivee === depart) arrivee = choisir(ligne.gares);

    const heure = Number(tirerPondere(POIDS_HEURES));
    const minute = Math.floor(hasard() * 60);

    const vendu = new Date(
      Date.UTC(2026, 9, 19 + jour, heure, minute),
    );

    billets.push({
      numero: `TK-${String(++numero).padStart(6, "0")}`,
      ligne: ligne.code,
      depart: depart.nom,
      arrivee: arrivee.nom,
      prix: calculerPrix(ligne, depart.nom, arrivee.nom),
      paiement: tirerPondere(POIDS_PAIEMENT),
      vendu: vendu.toISOString(),
      statut: hasard() < 0.03 ? "annulé" : "validé",
    });
  }
});

billets.sort((a, b) => a.vendu.localeCompare(b.vendu));

billets.forEach((b, i) => {
  b.numero = `TK-${String(i + 1).padStart(6, "0")}`;
});

const sortie = path.join(DOSSIER_DONNEES, "billets.json");

await writeFile(sortie, JSON.stringify(billets, null, 1));

console.log(`${billets.length} billets écrits dans ${sortie}`);