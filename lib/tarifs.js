// Règles métier de la billetterie : prix, durée, horaires.
// Fonctions « pures » : mêmes entrées, même résultat, faciles à tester.

// Une erreur « métier » qui sait quel code HTTP renvoyer
export class ErreurMetier extends Error {
  constructor(message, statut = 400) {
    super(message);
    this.statut = statut;
  }
}

export function trouverLigne(lignes, code) {
  const ligne = lignes.find((l) => l.code === code);
  if (!ligne)
    throw new ErreurMetier(`Ligne inconnue : ${code}`, 404);
  return ligne;
}

export function trouverGare(ligne, nom) {
  const gare = ligne.gares.find((g) => g.nom === nom);
  if (!gare) {
    throw new ErreurMetier(
      `Gare inconnue sur la ligne ${ligne.code} : ${nom}`,
    );
  }
  return gare;
}

// Prix = tarif du nombre de zones traversées (1, 2 ou 3)
export function calculerPrix(ligne, depart, arrivee) {
  const g1 = trouverGare(ligne, depart);
  const g2 = trouverGare(ligne, arrivee);
  if (g1 === g2) {
    throw new ErreurMetier("Départ et arrivée identiques");
  }
  const zones = Math.abs(g2.zone - g1.zone) + 1;
  return ligne.tarifs[zones];
}

export function dureeMinutes(ligne, depart, arrivee) {
  const km = Math.abs(
    trouverGare(ligne, arrivee).km -
      trouverGare(ligne, depart).km,
  );
  return Math.round(km * ligne.minutesParKm);
}

// "07:05" <-> 425 minutes depuis minuit
export const enMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export const enHeure = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:` +
  `${String(minutes % 60).padStart(2, "0")}`;

// Prochains passages à une gare, dans le sens demandé
export function prochainsPassages(
  ligne,
  gare,
  apres,
  sens = "aller",
  nombre = 3,
) {
  const terminus =
    sens === "aller" ? ligne.gares[0] : ligne.gares.at(-1);
  const decalage = dureeMinutes(ligne, terminus.nom, gare);
  const passages = [];

  for (
    let t = enMinutes(ligne.premier);
    t <= enMinutes(ligne.dernier) && passages.length < nombre;
    t += ligne.frequenceMin
  ) {
    const passage = t + decalage;
    if (passage >= enMinutes(apres))
      passages.push(enHeure(passage));
  }
  return passages;
}

export const formatFCFA = (montant) =>
  `${montant.toLocaleString("fr-FR")} FCFA`;