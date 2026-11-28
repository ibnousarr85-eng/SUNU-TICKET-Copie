// Rapport des ventes : node 04-rapport.js --du 2026-10-19 --au 2026-10-25

import { parseArgs } from "node:util";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { lireBillets } from "./lib/donnees.js";
import { formatFCFA } from "./lib/tarifs.js";

const { values } = parseArgs({
  options: {
    du: { type: "string", default: "2000-01-01" },
    au: { type: "string", default: "2100-12-31" },
  },
});

const billets = (await lireBillets()).filter(
  (b) =>
    b.statut === "validé" &&
    b.vendu.slice(0, 10) >= values.du &&
    b.vendu.slice(0, 10) <= values.au,
);

// Additionne le prix des billets regroupés par une clé
function totalPar(cle) {
  const totaux = new Map();

  for (const b of billets) {
    const k = cle(b);
    const t = totaux.get(k) ?? { billets: 0, montant: 0 };

    t.billets += 1;
    t.montant += b.prix;

    totaux.set(k, t);
  }

  return [...totaux].sort(
    (a, b) => b[1].montant - a[1].montant,
  );
}

const jourSemaine = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Africa/Dakar",
});

const parJour = totalPar((b) => b.vendu.slice(0, 10)).sort(
  (a, b) => a[0].localeCompare(b[0]),
);

const parLigne = totalPar((b) => `Ligne ${b.ligne}`);
const parPaiement = totalPar((b) => b.paiement);
const parTrajet = totalPar((b) => `${b.depart} → ${b.arrivee}`);
const parHeure = totalPar((b) => `${b.vendu.slice(11, 13)} h`);

const total = billets.reduce((s, b) => s + b.prix, 0);

console.log(`Billets validés : ${billets.length}`);
console.log(`Chiffre d'affaires : ${formatFCFA(total)}`);
console.log(`Heure de pointe : ${parHeure[0][0]}`);

console.table(
  Object.fromEntries(
    parJour.map(([jour, t]) => [
      jourSemaine.format(new Date(jour)),
      { billets: t.billets, montant: t.montant },
    ]),
  ),
);

// Le même contenu en Markdown et en CSV, dans sorties/
const md = [
  `# Ventes Sunu Transit du ${values.du} au ${values.au}`,
  "",
  `- Billets validés : ${billets.length}`,
  `- Chiffre d'affaires : ${formatFCFA(total)}`,
  "",
  "| Groupe | Billets | Montant |",
  "|---|---:|---:|",
  ...[
    ...parLigne,
    ...parPaiement,
    ...parTrajet.slice(0, 5),
  ].map(
    ([k, t]) =>
      `| ${k} | ${t.billets} | ${formatFCFA(t.montant)} |`,
  ),
].join("\n");

const csv = [
  "jour;billets;montant",
  ...parJour.map(([j, t]) => `${j};${t.billets};${t.montant}`),
].join("\n");

const dossier = path.join(import.meta.dirname, "sorties");

await mkdir(dossier, { recursive: true });

await writeFile(path.join(dossier, "rapport.md"), md);
await writeFile(path.join(dossier, "ventes-par-jour.csv"), csv);

console.log(
  "Écrits : sorties/rapport.md, sorties/ventes-par-jour.csv",
);