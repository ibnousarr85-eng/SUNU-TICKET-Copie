import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import jwt from "jsonwebtoken";
import { autoriserRoles, protegerRoute } from "../backend/src/middlewares/authMiddleware.js";
import { limiteTentatives } from "../backend/src/middlewares/rateLimitMiddleware.js";
import { verifyOrangeWebhook, verifyWaveWebhook } from "../backend/src/services/paymentProviderService.js";

function responseDouble() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("authentification refuse une requête sans jeton", () => {
  const res = responseDouble();
  let continued = false;
  protegerRoute({ headers: {} }, res, () => { continued = true; });
  assert.equal(res.statusCode, 401);
  assert.equal(continued, false);
});

test("authentification refuse un jeton mal formé", () => {
  process.env.JWT_SECRET = "test-secret-avec-plus-de-32-caracteres";
  const res = responseDouble();
  protegerRoute({ headers: { authorization: "Bearer invalid" } }, res, () => assert.fail("next ne doit pas être appelé"));
  assert.equal(res.statusCode, 401);
});

test("les rôles non autorisés reçoivent 403", () => {
  const res = responseDouble();
  let continued = false;
  autoriserRoles("admin")({ utilisateur: { role: "client" } }, res, () => { continued = true; });
  assert.equal(res.statusCode, 403);
  assert.equal(continued, false);
});

test("la limite de tentatives répond 429 après le seuil", () => {
  const middleware = limiteTentatives({ limite: 2, fenetreMs: 60_000 });
  const res = responseDouble();
  res.set = () => res;
  let suite = 0;
  middleware({ ip: "192.0.2.4" }, res, () => suite++);
  middleware({ ip: "192.0.2.4" }, res, () => suite++);
  middleware({ ip: "192.0.2.4" }, res, () => suite++);
  assert.equal(suite, 2);
  assert.equal(res.statusCode, 429);
});

test("un jeton signé correct est accepté", () => {
  const secret = "test-secret-avec-plus-de-32-caracteres";
  process.env.JWT_SECRET = secret;
  const token = jwt.sign({ id: "507f1f77bcf86cd799439011", role: "agent" }, secret);
  const req = { headers: { authorization: `Bearer ${token}` } };
  let continued = false;
  protegerRoute(req, responseDouble(), () => { continued = true; });
  assert.equal(continued, true);
  assert.equal(req.utilisateur.role, "agent");
});

test("webhook Wave vérifie signature et fraîcheur", () => {
  const secret = "wave-webhook-test-secret";
  const body = Buffer.from('{"id":"event-1"}');
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const digest = createHmac("sha256", secret).update(timestamp + body).digest("hex");
  assert.equal(verifyWaveWebhook(body, `t=${timestamp},v1=${digest}`, secret), true);
  const ancien = String(Number(timestamp) - 301);
  const staleDigest = createHmac("sha256", secret).update(ancien + body).digest("hex");
  assert.equal(verifyWaveWebhook(body, `t=${ancien},v1=${staleDigest}`, secret), false);
  assert.equal(verifyWaveWebhook(body, `t=${timestamp},v1=${"0".repeat(64)}`, secret), false);
});

test("webhook de l’adaptateur Orange Money rejette les signatures incorrectes", () => {
  const secret = "orange-webhook-test-secret";
  const body = Buffer.from('{"reference":"PAY-1"}');
  const digest = createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(verifyOrangeWebhook(body, digest, secret), true);
  assert.equal(verifyOrangeWebhook(body, "bad", secret), false);
});
