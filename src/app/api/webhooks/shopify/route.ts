import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { applyCredit } from "@/lib/credits";
import { minutesFromSku, verifyShopifyWebhook } from "@/lib/shopify";

// Shopify "orders/paid" webhook. Point it at https://yourapp.com/api/webhooks/shopify
// Credit-pack products encode minutes in their SKU (CREDIT-60 → 60 minutes).
// Buyer is matched by order email; if they have no account yet the credit is
// parked in PendingCredit and claimed automatically on first login.
export async function POST(req: Request) {
  const rawBody = await req.text();
  const hmac = req.headers.get("x-shopify-hmac-sha256");
  if (!verifyShopifyWebhook(rawBody, hmac)) {
    return NextResponse.json({ error: "Invalid HMAC" }, { status: 401 });
  }

  const order = JSON.parse(rawBody) as {
    id: number;
    email?: string;
    contact_email?: string;
    line_items?: { sku?: string; quantity: number; title: string }[];
  };
  const email = (order.email ?? order.contact_email ?? "").toLowerCase().trim();
  const orderId = String(order.id);

  let totalMinutes = 0;
  for (const item of order.line_items ?? []) {
    const minutes = minutesFromSku(item.sku);
    if (minutes) totalMinutes += minutes * item.quantity;
  }
  if (totalMinutes === 0 || !email) {
    return NextResponse.json({ ok: true, credited: 0 });
  }
  const seconds = totalMinutes * 60;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    await prisma.pendingCredit.create({
      data: { email, seconds, shopifyOrderId: orderId },
    });
    return NextResponse.json({ ok: true, pending: true, credited: totalMinutes });
  }

  try {
    await applyCredit({
      userId: user.id,
      deltaSeconds: seconds,
      reason: "topup",
      shopifyOrderId: orderId,
      note: `Shopify order ${orderId}`,
    });
  } catch {
    // Unique constraint on (shopifyOrderId, reason, userId) makes retries idempotent.
    return NextResponse.json({ ok: true, duplicate: true });
  }

  // Affiliate: referrer earns bonus minutes on every top-up by their referrals.
  if (user.referredById) {
    const pct = Number(process.env.AFFILIATE_BONUS_PERCENT ?? 10);
    const bonus = Math.round((seconds * pct) / 100);
    if (bonus > 0) {
      try {
        await applyCredit({
          userId: user.referredById,
          deltaSeconds: bonus,
          reason: "referral_bonus",
          shopifyOrderId: orderId,
          note: `Referral bonus from ${email}`,
        });
      } catch {
        // idempotent retry — already credited
      }
    }
  }

  return NextResponse.json({ ok: true, credited: totalMinutes });
}
