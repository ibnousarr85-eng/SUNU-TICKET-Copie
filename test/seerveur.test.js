import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { creerServeur } from "../lib/serveur.js";

let serveur;
let base;

before(async () => {
  serveur = creerServeur().listen(0);

  await new Promise((ok) => serveur.once("listening", ok));

  base = `http://localhost:${serveur.address().port}`;
});

after(() => serveur.close());

test("GET /lignes renvoie les deux lignes", async () => {
  const reponse = await fetch(`${base}/lignes`);

  assert.equal(reponse.status, 200);

  const lignes = await reponse.json();

  assert.deepEqual(
    lignes.map((l) => l.code),
    ["A", "B"],
  );
});

test("GET /lignes/Z renvoie 404", async () => {
  const reponse = await fetch(`${base}/lignes/Z`);

  assert.equal(reponse.status, 404);
});

test("POST /billets calcule le prix côté serveur", async () => {
  const reponse = await fetch(`${base}/billets`, {
    method: "POST",
    body: JSON.stringify({
      ligne: "A",
      depart: "Dakar",
      arrivee: "Rufisque",
      prix: 1,
    }),
  });

  assert.equal(reponse.status, 201);

  const billet = await reponse.json();

  assert.equal(billet.prix, 1500);
  assert.match(billet.numero, /^TK-/);
});

test("POST /billets avec un JSON cassé renvoie 400", async () => {
  const reponse = await fetch(`${base}/billets`, {
    method: "POST",
    body: "{ligne: A",
  });

  assert.equal(reponse.status, 400);
});