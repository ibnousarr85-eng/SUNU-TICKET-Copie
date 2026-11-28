// Dans quel ordre Node exécute-t-il ces lignes ?
console.log("1. Le guichet ouvre");

console.log("2. Le guichet sert le client suivant");

process.nextTick(() => {
  console.log("3. nextTick : numéro de billet attribué");
});

Promise.resolve().then(() => {
  console.log("4. Promesse : paiement Wave confirmé");
});

setTimeout(() => {
  console.log("5. setTimeout 0 : annonce sonore en gare");
}, 0);




