import puppeteer from "puppeteer";

/**
 * Render an HTML string to a PDF Buffer using headless Chromium.
 *
 * On Cloud Run we run Chromium that ships with Puppeteer (installed in the Docker
 * image). PUPPETEER_EXECUTABLE_PATH can override the binary if you use a system
 * Chromium instead. The --no-sandbox flags are required in most container runtimes.
 */
export async function htmlToPdfBuffer(html) {
  const browser = await puppeteer.launch({
    headless: "new",
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--font-render-hinting=none",
    ],
  });

  try {
    const page = await browser.newPage();
    // 'networkidle0' is safe because every asset is an inline data URI (no network).
    await page.setContent(html, { waitUntil: "networkidle0" });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
