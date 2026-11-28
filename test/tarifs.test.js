import { test } from "node:test";
import assert from "node:assert/strict";
import { lireLignes } from "../lib/donnees.js";

import {
  trouverLigne,
  calculerPrix,
  dureeMinutes,
  prochainsPassages,
  formatFCFA,
} from "../lib/tarifs.js";

const lignes = await lireLignes();

const ligneA = trouverLigne(lignes, "A");
const ligneB = trouverLigne(lignes, "B");

test("le prix dépend du nombre de zones traversées", () => {
  assert.equal(calculerPrix(ligneA, "Dakar", "Hann"), 500);
  assert.equal(calculerPrix(ligneA, "Dakar", "Pikine"), 1000);
  assert.equal(calculerPrix(ligneA, "Dakar", "Rufisque"), 1500);

  assert.equal(
    calculerPrix(ligneB, "Parcelles", "Petersen"),
    500,
  );
});

test("le prix est le même dans les deux sens", () => {
  assert.equal(
    calculerPrix(ligneA, "Diamniadio", "Colobane"),
    calculerPrix(ligneA, "Colobane", "Diamniadio"),
  );
});

test("une gare inconnue lève une erreur 400", () => {
  assert.throws(() => calculerPrix(ligneA, "Dakar", "Mbour"), {
    message: "Gare inconnue sur la ligne A : Mbour",
    statut: 400,
  });
});

test("une ligne inconnue lève une erreur 404", () => {
  assert.throws(() => trouverLigne(lignes, "Z"), {
    statut: 404,
  });
});

test("durée et prochains passages", () => {
  assert.equal(dureeMinutes(ligneA, "Dakar", "Diamniadio"), 54);

  assert.deepEqual(prochainsPassages(ligneA, "Hann", "07:00"), [
    "07:11",
    "07:31",
    "07:51",
  ]);
});

test("format FCFA à la française", () => {
  assert.equal(
    formatFCFA(2190000),
    "2\u202f190\u202f000 FCFA",
  );
});