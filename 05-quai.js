// Un train qui roule émet des événements ; plusieurs services écoutent.
import { EventEmitter } from "node:events";
import { setTimeout as attendre } from "node:timers/promises";
import { lireLignes } from "./lib/donnees.js";
import { trouverLigne } from "./lib/tarifs.js";

const MS_PAR_MINUTE = 50; // 1 minute de trajet = 50 ms de démo

class Rame extends EventEmitter {
  constructor(numero, ligne) {
    super();
    this.numero = numero;
    this.ligne = ligne;
  }

  async rouler(retards = {}) {
    const gares = this.ligne.gares;

    for (let i = 0; i < gares.length; i++) {
      const gare = gares[i];

      if (i > 0) {
        const km = gare.km - gares[i - 1].km;
        await attendre(
          km * this.ligne.minutesParKm * MS_PAR_MINUTE,
        );
      }

      if (retards[gare.nom]) {
        this.emit("retard", {
          gare: gare.nom,
          minutes: retards[gare.nom],
        });

        await attendre(retards[gare.nom] * MS_PAR_MINUTE);
      }

      this.emit("arrivee", gare.nom);
    }

    this.emit("terminus", gares.at(-1).nom);
  }
}

const ligneA = trouverLigne(await lireLignes(), "A");
const rame = new Rame("A-07", ligneA);

// Abonné 1 : l'écran des quais
rame.on("arrivee", (gare) =>
  console.log(`[Écran] ${rame.numero} à ${gare}`),
);

// Abonné 2 : le service SMS
rame.once("retard", ({ gare, minutes }) =>
  console.log(
    `[SMS] Retard de ${minutes} min avant ${gare}`,
  ),
);

// Abonné 3 : le compteur
let arrets = 0;

rame.on("arrivee", () => arrets++);

rame.on("terminus", (gare) =>
  console.log(`[Bilan] ${arrets} arrêts, terminus ${gare}`),
);

const debut = Date.now();

await rame.rouler({ Pikine: 6, Rufisque: 3 });

console.log(
  `Démo terminée en ${((Date.now() - debut) / 1000).toFixed(1)} s`,
);