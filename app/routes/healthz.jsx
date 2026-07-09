// Lightweight health-check endpoint for Cloud Run / uptime probes.
// Does not touch Shopify auth or the database.
export const loader = () => {
  return new Response("ok", {
    status: 200,
    headers: { "Content-Type": "text/plain" },
  });
};
