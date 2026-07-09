import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import {
  isWorkbookLineItem,
  detectTier,
  extractChildDetails,
} from "../services/tier.server";
import { runGenerationJob } from "../services/generation.server";

/**
 * ORDERS_PAID webhook.
 *
 * Flow:
 *   1. Verify HMAC via authenticate.webhook (Shopify signs every webhook).
 *   2. Parse the order payload; find our workbook line item(s).
 *   3. For each, extract the child's form inputs (line item properties) and tier.
 *   4. Persist an OrderJob (unique on shop+orderId => idempotent against retries).
 *   5. Return 200 FAST, then run generation in the background.
 *
 * IMPORTANT (Cloud Run): background work after the HTTP response only runs
 * reliably if the service has CPU always allocated (deploy with --no-cpu-throttling).
 * See SETUP.md. For very high volume, swap the fire-and-forget for Cloud Tasks.
 */
export const action = async ({ request }) => {
  const { topic, shop, payload } = await authenticate.webhook(request);

  if (topic !== "ORDERS_PAID") {
    return new Response(null, { status: 200 });
  }

  const orderId = String(payload.id);
  const orderName = payload.name || `#${payload.order_number || orderId}`;
  const customerEmail =
    payload.email ||
    payload.contact_email ||
    payload.customer?.email ||
    "";

  const lineItems = (payload.line_items || []).filter(isWorkbookLineItem);

  if (lineItems.length === 0) {
    console.log(`[webhook] order ${orderName}: no workbook line items, ignoring.`);
    return new Response(null, { status: 200 });
  }

  const jobs = [];
  for (const li of lineItems) {
    const details = extractChildDetails(li);
    const tier = detectTier(li);

    // Unique per (shop, orderId). If a single order has multiple workbook items,
    // suffix the stored orderId so each gets its own idempotent job.
    const jobOrderId =
      lineItems.length > 1 ? `${orderId}:${li.id}` : orderId;

    try {
      const job = await prisma.orderJob.upsert({
        where: { shop_orderId: { shop, orderId: jobOrderId } },
        update: {}, // already exists => do nothing (idempotent)
        create: {
          shop,
          orderId: jobOrderId,
          orderName,
          customerEmail,
          childName: details.childName,
          childAge: details.childAge,
          favoriteColor: details.favoriteColor,
          favoriteTheme: details.favoriteTheme,
          tier,
          status: "PENDING",
        },
      });

      // Only queue generation for freshly-created PENDING jobs.
      if (job.status === "PENDING") jobs.push(job);
    } catch (e) {
      console.error(`[webhook] failed to persist job for order ${orderName}:`, e);
    }
  }

  // Fire-and-forget generation; respond 200 immediately so Shopify doesn't retry.
  if (jobs.length > 0) {
    Promise.allSettled(jobs.map((job) => runGenerationJob(job))).then(
      (results) => {
        const ok = results.filter((r) => r.status === "fulfilled").length;
        console.log(`[webhook] order ${orderName}: ${ok}/${jobs.length} generated.`);
      },
    );
  }

  return new Response(null, { status: 200 });
};
