/**
 * Decide whether a purchased line item is BASIC or PREMIUM.
 *
 * Configurable three ways (checked in order):
 *   1. PREMIUM_PRODUCT_IDS / BASIC_PRODUCT_IDS: comma-separated Shopify product IDs.
 *   2. Variant/product title containing "premium" => PREMIUM (fallback heuristic).
 *   3. Default to BASIC.
 *
 * A single order can contain multiple workbook line items; the webhook handler
 * calls this per relevant line item.
 */
function idSet(envVar) {
  return new Set(
    (process.env[envVar] || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export function detectTier(lineItem) {
  const premiumIds = idSet("PREMIUM_PRODUCT_IDS");
  const basicIds = idSet("BASIC_PRODUCT_IDS");

  const productId = String(lineItem.product_id ?? "");
  const title = `${lineItem.title || ""} ${lineItem.variant_title || ""}`.toLowerCase();

  if (premiumIds.has(productId)) return "PREMIUM";
  if (basicIds.has(productId)) return "BASIC";
  if (/premium|tier\s*2|deluxe/.test(title)) return "PREMIUM";
  if (/basic|tier\s*1/.test(title)) return "BASIC";
  return "BASIC";
}

/**
 * True if this line item is one of our workbook products at all. If neither
 * BASIC nor PREMIUM ids are configured, we treat title-matching as the gate so
 * unrelated products in the same order are ignored.
 */
export function isWorkbookLineItem(lineItem) {
  const premiumIds = idSet("PREMIUM_PRODUCT_IDS");
  const basicIds = idSet("BASIC_PRODUCT_IDS");
  const configured = premiumIds.size + basicIds.size > 0;

  const productId = String(lineItem.product_id ?? "");
  const title = `${lineItem.title || ""} ${lineItem.variant_title || ""}`.toLowerCase();

  if (configured) {
    return premiumIds.has(productId) || basicIds.has(productId);
  }
  // No explicit ids configured: fall back to keyword / presence of our form props.
  const hasFormProps = (lineItem.properties || []).some((p) =>
    /child/i.test(p.name || ""),
  );
  return hasFormProps || /workbook|quran|arabic/.test(title);
}

/**
 * Extract our custom form fields from a line item's properties array.
 * Shopify delivers line item properties as [{name, value}, ...].
 * We match on the property names set by the theme extension (see workbook_form.liquid).
 */
export function extractChildDetails(lineItem) {
  const props = lineItem.properties || [];
  const get = (needle) => {
    const found = props.find((p) =>
      (p.name || "").toLowerCase().includes(needle),
    );
    return (found?.value || "").toString().trim();
  };

  return {
    childName: get("child") || get("name") || "Little Learner",
    childAge: get("age") || "",
    favoriteColor: get("color") || get("colour") || "",
    favoriteTheme: get("theme") || get("interest") || "",
  };
}
