// Les flux : écrire puis relire 1 million de passages aux portiques
// sans jamais charger tout le fichier en mémoire.
import { createWriteStream, createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createInterface } from "node:readline";
import path from "node:path";

const FICHIER = path.join(
  import.meta.dirname,
  "sorties",
  "validations.csv",
);

const NOMBRE = 1_000_000;

const GARES = [
  "Dakar", "Colobane", "Hann", "Pikine",
  "Thiaroye", "Rufisque", "Bargny", "Diamniadio",
];

const POIDS = {
  5: 2, 6: 6, 7: 14, 8: 14, 9: 7, 10: 4, 11: 4,
  12: 5, 13: 5, 14: 4, 15: 4, 16: 6, 17: 13,
  18: 13, 19: 8, 20: 4, 21: 2,
};

const HEURES = Object.entries(POIDS).flatMap(([h, p]) =>
  Array(p).fill(h.padStart(2, "0")),
);

const mo = (octets) =>
  `${(octets / 1024 / 1024).toFixed(1)} Mo`;

// 1. ÉCRIRE : un générateur produit les lignes une par une
function* passages() {
  yield "horodatage;gare;billet\n";

  for (let i = 0; i < NOMBRE; i++) {
    const hh = HEURES[i % HEURES.length];
    const mm = String((i * 7) % 60).padStart(2, "0");
    const billet = `TK-${String((i % 2765) + 1).padStart(6, "0")}`;

    yield `2026-10-20T${hh}:${mm};${GARES[i % GARES.length]};${billet}\n`;
  }
}

let t = Date.now();

await pipeline(
  Readable.from(passages()),
  createWriteStream(FICHIER),
);

const taille = (await stat(FICHIER)).size;

console.log(
  `Écrit : ${NOMBRE} lignes, ${mo(taille)} en ${Date.now() - t} ms`,
);

// 2. LIRE : ligne par ligne, en comptant les passages par heure
t = Date.now();

const parHeure = new Array(24).fill(0);

const lecture = createInterface({
  input: createReadStream(FICHIER),
});

let premiere = true;

for await (const ligne of lecture) {
  if (premiere) {
    premiere = false;
    continue;
  }

  parHeure[Number(ligne.slice(11, 13))]++;
}

const pointe = parHeure.indexOf(Math.max(...parHeure));

console.log(`Lu en ${Date.now() - t} ms, pointe à ${pointe} h`);

console.log(
  `Mémoire utilisée : ${mo(process.memoryUsage().heapUsed)}`,
);