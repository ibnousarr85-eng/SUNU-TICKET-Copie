// Une petite API de billetterie avec le seul module http de Node.
// Pas d'Express : on voit tout ce qu'un framework fait pour nous.
import http from "node:http";
import { lireLignes } from "./donnees.js";
import {
  trouverLigne,
  calculerPrix,
  prochainsPassages,
} from "./tarifs.js";

function envoyerJSON(res, statut, donnees) {
  res.writeHead(statut, {
    "Content-Type": "application/json; charset=utf-8",
  });

  res.end(JSON.stringify(donnees));
}

// Le corps d'une requête arrive en morceaux : on les rassemble
async function lireCorps(req) {
  const morceaux = [];

  for await (const morceau of req) morceaux.push(morceau);

  return JSON.parse(Buffer.concat(morceaux).toString("utf8"));
}

export function creerServeur() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const morceaux = url.pathname.split("/").filter(Boolean);

    try {
      const lignes = await lireLignes();

      // GET /lignes
      if (req.method === "GET" && url.pathname === "/lignes") {
        return envoyerJSON(
          res,
          200,
          lignes.map(({ code, nom, mode }) => ({
            code,
            nom,
            mode,
          })),
        );
      }

      // GET /lignes/A et GET /lignes/A/passages
      if (req.method === "GET" && morceaux[0] === "lignes") {
        const ligne = trouverLigne(lignes, morceaux[1]);

        if (morceaux.length === 2)
          return envoyerJSON(res, 200, ligne);

        if (morceaux[2] === "passages") {
          const gare =
            url.searchParams.get("gare") ?? ligne.gares[0].nom;

          const apres =
            url.searchParams.get("apres") ?? "05:00";

          return envoyerJSON(res, 200, {
            gare,
            passages: prochainsPassages(
              ligne,
              gare,
              apres,
              "aller",
              5,
            ),
          });
        }
      }

      // POST /billets
      if (
        req.method === "POST" &&
        url.pathname === "/billets"
      ) {
        let corps;

        try {
          corps = await lireCorps(req);
        } catch {
          return envoyerJSON(res, 400, {
            erreur: "JSON invalide",
          });
        }

        const ligne = trouverLigne(lignes, corps.ligne);

        const prix = calculerPrix(
          ligne,
          corps.depart,
          corps.arrivee,
        );

        return envoyerJSON(res, 201, {
          numero: `TK-${Date.now().toString(36).toUpperCase()}`,
          ...corps,
          prix,
        });
      }

      envoyerJSON(res, 404, {
        erreur: `Introuvable : ${url.pathname}`,
      });
    } catch (erreur) {
      if (erreur.statut) {
        return envoyerJSON(res, erreur.statut, {
          erreur: erreur.message,
        });
      }

      console.error(erreur);

      envoyerJSON(res, 500, {
        erreur: "Erreur interne",
      });
    }
  });
}