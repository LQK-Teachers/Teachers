import { redirect } from "@remix-run/node";
import { login } from "../../shopify.server";

export const loader = async ({ request }) => {
  const url = new URL(request.url);
  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }
  return { showForm: Boolean(login) };
};

export default function Index() {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", padding: "40px", lineHeight: 1.6 }}>
      <h1>LQK Workbook Generator</h1>
      <p>
        This is the backend for the Little Quran Kids personalized workbook app.
        Install it from your Shopify admin to use it.
      </p>
    </div>
  );
}
