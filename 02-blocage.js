// Un calcul trop long bloque TOUT le serveur
const debut = Date.now();

setTimeout(() => {
  const attente = Date.now() - debut;
  console.log(`Minuteur de 100 ms exécuté après ${attente} ms`);
}, 100);

console.log("Calcul lourd : recompter 1 seconde de billets…");

while (Date.now() - debut < 1000) {
  // boucle synchrone : la boucle d'événements est bloquée
}

console.log("Calcul terminé, la file d'attente peut repartir");