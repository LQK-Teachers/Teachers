import { createHmac, timingSafeEqual } from "crypto";

// Verify X-Shopify-Hmac-Sha256 against the raw request body.
export function verifyShopifyWebhook(rawBody: string, hmacHeader: string | null): boolean {
  const webhookSecret = process.env.SHOPIFY_WEBHOOK_SECRET;
  if (!webhookSecret || !hmacHeader) return false;
  const digest = createHmac("sha256", webhookSecret).update(rawBody, "utf8").digest("base64");
  const a = Buffer.from(digest);
  const b = Buffer.from(hmacHeader);
  return a.length === b.length && timingSafeEqual(a, b);
}

// A credit-pack line item encodes minutes in its SKU: "CREDIT-60" = 60 min.
export function minutesFromSku(sku: string | null | undefined): number | null {
  const prefix = process.env.CREDIT_SKU_PREFIX ?? "CREDIT-";
  if (!sku || !sku.startsWith(prefix)) return null;
  const minutes = Number(sku.slice(prefix.length));
  return Number.isFinite(minutes) && minutes > 0 ? minutes : null;
}
