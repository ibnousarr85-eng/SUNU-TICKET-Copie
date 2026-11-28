// Lecture des fichiers de données, avec le module fs en promesses
import { readFile } from "node:fs/promises";
import path from "node:path";

// import.meta.dirname : le dossier de CE fichier (lib/)
export const DOSSIER_DONNEES = path.join(
  import.meta.dirname,
  "..",
  "donnees",
);

export async function lireJSON(nomFichier) {
  const chemin = path.join(DOSSIER_DONNEES, nomFichier);
  const texte = await readFile(chemin, "utf8");
  return JSON.parse(texte);
}

export const lireLignes = () => lireJSON("lignes.json");
export const lireBillets = () => lireJSON("billets.json");