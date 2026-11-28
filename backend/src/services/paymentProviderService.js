import { createHmac, timingSafeEqual } from "node:crypto";

function requirePublicUrl() {
  const base = process.env.PUBLIC_APP_URL?.replace(/\/$/, "");
  if (!base || !/^https?:\/\//.test(base)) throw new Error("PUBLIC_APP_URL doit pointer vers l’application publique.");
  if (process.env.NODE_ENV === "production" && !base.startsWith("https://")) throw new Error("PUBLIC_APP_URL doit utiliser HTTPS en production.");
  return base;
}

function requirePublicApiUrl() {
  const base = process.env.PUBLIC_API_URL?.replace(/\/$/, "");
  if (!base || !/^https?:\/\//.test(base)) throw new Error("PUBLIC_API_URL doit pointer vers l’API publique.");
  if (process.env.NODE_ENV === "production" && !base.startsWith("https://")) throw new Error("PUBLIC_API_URL doit utiliser HTTPS en production.");
  return base;
}

export function verifyWaveWebhook(rawBody, signatureHeader, secret) {
  if (!rawBody || !signatureHeader || !secret) return false;
  const parts = signatureHeader.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(timestamp + rawBody).digest();
  return signatures.some((signature) => {
    if (!/^[a-f\d]{64}$/i.test(signature)) return false;
    const supplied = Buffer.from(signature, "hex");
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  });
}

export function verifyOrangeWebhook(rawBody, signature, secret) {
  if (!rawBody || !signature || !secret || !/^[a-f\d]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  const supplied = Buffer.from(signature, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function readProviderResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || data.error || `Le prestataire a répondu ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function createProviderCheckout(payment) {
  const appUrl = requirePublicUrl();

  if (payment.moyenPaiement === "wave") {
    if (!process.env.WAVE_API_KEY) throw new Error("WAVE_API_KEY n’est pas configuré.");
    if (!process.env.WAVE_WEBHOOK_SECRET) throw new Error("WAVE_WEBHOOK_SECRET n’est pas configuré.");
    const body = JSON.stringify({
      amount: String(payment.montant),
      currency: payment.devise,
      client_reference: payment.reference,
      success_url: `${appUrl}/dashboard?payment=success`,
      error_url: `${appUrl}/dashboard?payment=cancelled`,
    });
    const headers = { Authorization: `Bearer ${process.env.WAVE_API_KEY}`, "Content-Type": "application/json" };
    if (process.env.WAVE_REQUEST_SIGNING_SECRET) {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signature = createHmac("sha256", process.env.WAVE_REQUEST_SIGNING_SECRET).update(timestamp + body).digest("hex");
      headers["Wave-Signature"] = `t=${timestamp},v1=${signature}`;
    }
    const response = await fetch("https://api.wave.com/v1/checkout/sessions", {
      method: "POST", headers, body, signal: AbortSignal.timeout(12000),
    });
    const session = await readProviderResponse(response);
    if (!session.id || !session.wave_launch_url) throw new Error("Réponse Wave incomplète : session ou lien de paiement manquant.");
    return { providerSessionId: session.id, checkoutUrl: session.wave_launch_url };
  }

  if (payment.moyenPaiement === "orange_money") {
    const endpoint = process.env.ORANGE_MONEY_ADAPTER_URL;
    const token = process.env.ORANGE_MONEY_ADAPTER_TOKEN;
    if (!endpoint || !token) throw new Error("Orange Money nécessite l’URL et le jeton de l’adaptateur marchand configuré par votre intégrateur.");
    if (!process.env.ORANGE_MONEY_WEBHOOK_SECRET) throw new Error("ORANGE_MONEY_WEBHOOK_SECRET n’est pas configuré pour les notifications signées.");
    const callbackRef = `${requirePublicApiUrl()}/api/v1/payments/webhooks/orange`;
    const url = new URL(endpoint);
    if (process.env.NODE_ENV === "production" && url.protocol !== "https:") throw new Error("L’adaptateur Orange Money doit utiliser HTTPS en production.");
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ reference: payment.reference, amount: payment.montant, currency: payment.devise, return_url: `${appUrl}/dashboard?payment=return`, callback_url: callbackRef }),
      signal: AbortSignal.timeout(12000),
    });
    const session = await readProviderResponse(response);
    if (!session.transaction_id || !session.payment_url) throw new Error("L’adaptateur Orange Money doit retourner transaction_id et payment_url.");
    return { providerSessionId: session.transaction_id, checkoutUrl: session.payment_url };
  }

  return null;
}

export async function getWaveCheckoutSession(sessionId) {
  if (!process.env.WAVE_API_KEY) throw new Error("WAVE_API_KEY n’est pas configuré.");
  const response = await fetch(`https://api.wave.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { Authorization: `Bearer ${process.env.WAVE_API_KEY}` },
    signal: AbortSignal.timeout(10000),
  });
  return readProviderResponse(response);
}
