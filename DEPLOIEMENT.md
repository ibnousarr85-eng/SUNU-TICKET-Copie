# Préparer SUNU-TICKET au déploiement

## Prérequis

- Node.js 22 ou plus récent.
- Une instance MongoDB accessible par l’API.
- Un nom de domaine avec HTTPS pour le site et l’API. Le navigateur exige HTTPS pour l’accès caméra hors de `localhost`.

## Développement local

1. Copier `.env.example` vers `.env` à la racine, puis renseigner `MONGO_URI` et un `JWT_SECRET` aléatoire d’au moins 32 caractères. L’API lit ce fichier. Ne jamais le publier.
2. Depuis la racine, démarrer l’API avec `npm run api`. Le port par défaut du projet est `4000`.
3. Dans un autre terminal, démarrer Angular avec `npm --prefix frontend start`. Le proxy envoie `/api` à `http://localhost:4000`.
4. Construire l’interface avec `npm --prefix frontend run build`.
5. Créer le premier administrateur avec `ADMIN_NAME`, `ADMIN_EMAIL` et un `ADMIN_PASSWORD` d’au moins 12 caractères dans le `.env` à la racine, puis `npm run create-admin`.

## Production

1. Définir `NODE_ENV=production`, `MONGO_URI`, un `JWT_SECRET` aléatoire de 32 caractères minimum, `FRONTEND_ORIGIN`, `PUBLIC_APP_URL` et `PUBLIC_API_URL` en HTTPS.
2. Garder tous les secrets dans l’environnement du serveur; aucun jeton marchand ne doit être inclus dans `frontend/src/public/config.js`.
3. Servir le contenu Angular généré dans `frontend/dist/frontend/browser` sur le domaine du site. Configurer le reverse proxy pour router `/api` vers le processus Node sur le port `PORT`.
4. Configurer MongoDB avec authentification, sauvegardes et accès réseau limité au serveur API.
5. Dans le portail Wave Business, créer une clé Checkout côté serveur, enregistrer l’URL publique `https://<domaine-api>/api/v1/payments/webhooks/wave`, et renseigner `WAVE_API_KEY` et `WAVE_WEBHOOK_SECRET`. La clé de signature des requêtes `WAVE_REQUEST_SIGNING_SECRET` est facultative.
6. Pour Orange Money, souscrire au service marchand et utiliser l’adaptateur du partenaire approuvé. L’adaptateur SUNU-TICKET attend une création de session (`reference`, `amount`, `currency`, `return_url`, `callback_url`) et une réponse (`transaction_id`, `payment_url`). Il doit envoyer son événement à `/api/v1/payments/webhooks/orange` avec `X-Orange-Signature`, HMAC-SHA256 du corps HTTP brut, et le JSON `{reference, transaction_id, amount, currency, status}` (`status` vaut `succeeded` ou `failed`). Renseigner ses valeurs dans `ORANGE_MONEY_ADAPTER_URL`, `ORANGE_MONEY_ADAPTER_TOKEN` et `ORANGE_MONEY_WEBHOOK_SECRET`.
7. Exécuter `npm test`, `npm --prefix frontend run build` et vérifier `GET /api/v1/health` après déploiement.

## Vérifications de sécurité

- Les webhooks Wave vérifient la signature HMAC et refusent les horodatages de plus de cinq minutes.
- Les notifications qui confirment un paiement vérifient le montant et la devise de la réservation avant de générer les billets.
- La caméra QR doit être utilisée depuis HTTPS en production. Les rôles agent, compagnie et administrateur sont attribués côté serveur, jamais depuis l’inscription publique.
- Les pages de retour du navigateur ne marquent jamais un paiement comme réglé; seule une notification signée ou la confirmation d’un encaissement en agence le fait.
