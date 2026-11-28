// Surveiller l'API avec fetch (intégré à Node), en parallèle
const BASE = process.env.API_URL ?? "http://localhost:4000";

const verifications = [
  ["GET", "/lignes"],
  ["GET", "/lignes/A/passages?gare=Hann&apres=07:00"],
  ["GET", "/lignes/Z"],
  [
    "POST",
    "/billets",
    { ligne: "B", depart: "Petersen", arrivee: "Parcelles" },
  ],
];

const resultats = await Promise.allSettled(
  verifications.map(async ([methode, chemin, corps]) => {
    const debut = performance.now();

    const reponse = await fetch(BASE + chemin, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: corps && JSON.stringify(corps),
      signal: AbortSignal.timeout(2000),
    });

    const ms = Math.round(performance.now() - debut);

    return `${reponse.status} ${methode} ${chemin} (${ms} ms)`;
  }),
);

for (const r of resultats) {
  console.log(
    r.status === "fulfilled"
      ? r.value
      : `ÉCHEC ${r.reason.message}`,
  );
}