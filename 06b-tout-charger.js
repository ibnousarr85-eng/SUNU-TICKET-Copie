// À comparer avec 06-flux.js : on charge tout le fichier d'un coup
import { readFile } from "node:fs/promises";
import path from "node:path";

const FICHIER = path.join(
  import.meta.dirname,
  "sorties",
  "validations.csv",
);

const t = Date.now();

const lignes = (await readFile(FICHIER, "utf8")).split("\n");

const parHeure = new Array(24).fill(0);

for (const ligne of lignes.slice(1)) {
  if (ligne) parHeure[Number(ligne.slice(11, 13))]++;
}

const mo = (
  process.memoryUsage().heapUsed /
  1024 /
  1024
).toFixed(1);

console.log(
  `Lu en ${Date.now() - t} ms, mémoire utilisée : ${mo} Mo`,
);