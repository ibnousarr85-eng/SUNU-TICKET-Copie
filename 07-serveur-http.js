// Lancement : npm run serveur (lit PORT dans le fichier .env)
import { creerServeur } from "./lib/serveur.js";

const PORT = Number(process.env.PORT ?? 4000);

creerServeur().listen(PORT, () => {
  console.log(
    `API billetterie sur http://localhost:${PORT}/lignes`,
  );
});