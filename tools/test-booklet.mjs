/**
 * STANDALONE BOOKLET TEST HARNESS  (no Shopify, no email, no DB)
 * ---------------------------------------------------------------
 * Generates a full personalized workbook PDF from AI content + images so you can
 * eyeball the result and tune prompts before wiring anything into Shopify.
 *
 * Usage:
 *   GEMINI_API_KEY=xxxx node tools/test-booklet.mjs
 *
 * Optional env overrides:
 *   CHILD_NAME="Abbas"  CHILD_AGE=4  FAV_COLOR="metallic blue"  FAV_THEME="dinosaurs"
 *   IMAGE_PROVIDER=gemini | imagen | none      (default: gemini)
 *   DEPICTION="animals & nature only"          (modesty guidance for image prompts)
 *   TEXT_MODEL=gemini-2.5-flash
 *   GEMINI_IMAGE_MODEL=gemini-2.5-flash-image
 *   IMAGEN_MODEL=imagen-4.0-generate-001
 *
 * Output: tools/output/<name>-booklet.pdf  (+ individual PNGs, + the raw HTML)
 *
 * NOTE: Image generation on Gemini requires a BILLING-ENABLED key. On a pure free
 * key every image call returns HTTP 429 (free-tier image quota = 0); the harness
 * then renders labelled placeholder boxes so you can still see the layout + text.
 */
import { GoogleGenAI } from "@google/genai";
import puppeteer from "puppeteer";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "output");
mkdirSync(OUT, { recursive: true });

// ---- Config ----
const CFG = {
  childName: process.env.CHILD_NAME || "Abbas",
  age: process.env.CHILD_AGE || "4",
  color: process.env.FAV_COLOR || "metallic blue",
  theme: process.env.FAV_THEME || "dinosaurs",
  depiction: process.env.DEPICTION || "animals & nature only (no depiction of human faces)",
  imageProvider: (process.env.IMAGE_PROVIDER || "gemini").toLowerCase(),
  textModel: process.env.TEXT_MODEL || "gemini-2.5-flash",
  geminiImageModel: process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image",
  imagenModel: process.env.IMAGEN_MODEL || "imagen-4.0-generate-001",
};

const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Set GEMINI_API_KEY.");
  process.exit(1);
}
const ai = new GoogleGenAI({ apiKey });

// ---- Embedded Arabic font (so dua/letter render on any machine) ----
let ARABIC_FONT_CSS = "";
try {
  const b64 = readFileSync(join(__dirname, "assets/NotoNaskhArabic.ttf")).toString("base64");
  ARABIC_FONT_CSS = `@font-face{font-family:'NotoArabic';src:url(data:font/woff2;base64,${b64}) format('woff2');}`;
} catch {
  console.warn("[warn] Arabic font not found — Arabic text may not render.");
}

// =====================================================================
// 1. TEXT CONTENT (Gemini — works on free tier)
// =====================================================================
async function withRetry(fn, { tries = 4, label = "call" } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      const msg = e?.message || String(e);
      // Retry only transient errors (503/500/UNAVAILABLE). 429/quota is not transient here.
      if (!/50[03]|UNAVAILABLE|high demand/i.test(msg)) throw e;
      const wait = 1500 * (i + 1);
      console.log(`  [retry] ${label} transient error, retrying in ${wait}ms...`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw last;
}

async function generateContent() {
  const prompt = `You are a warm children's educational author for "Little Quran Kids", an Islamic
Arabic/Quran learning brand. Create workbook content for:
- Child's name: ${CFG.childName}
- Age: ${CFG.age}
- Favorite theme: ${CFG.theme}
- Favorite color: ${CFG.color}

Content must be wholesome and aligned with Islamic family values. Age-appropriate for a ${CFG.age}-year-old.

Return ONLY valid JSON:
{
  "story": ["<paragraph 1>", "<paragraph 2>"],
  "counting": [ { "prompt": "<count-the-<theme> style question>", "answer": "<number>" } ],
  "arabicLetter": {
    "letter": "<a single Arabic letter, e.g. ا>",
    "name": "<its name in English, e.g. Alif>",
    "transliteration": "<how it sounds>",
    "exampleWord": "<a simple Arabic word starting with it>",
    "exampleMeaning": "<English meaning>"
  },
  "dua": {
    "title": "<short title, e.g. 'Say Bismillah'>",
    "arabic": "<the Arabic text>",
    "transliteration": "<latin transliteration>",
    "meaning": "<simple English meaning>"
  },
  "encouragement": "<one short cheerful sentence addressed to ${CFG.childName}>"
}

Rules: exactly 2 story paragraphs (2-3 sentences each, featuring ${CFG.childName} and ${CFG.theme}, teaching a value like kindness/gratitude/saying Bismillah); exactly 4 counting items suited to age ${CFG.age}; keep language very simple. JSON only, no markdown.`;

  const res = await withRetry(
    () =>
      ai.models.generateContent({
        model: CFG.textModel,
        contents: prompt,
        config: { responseMimeType: "application/json", temperature: 0.9 },
      }),
    { label: "text" },
  );
  const txt = res.text.replace(/^```(json)?/i, "").replace(/```$/i, "").trim();
  return JSON.parse(txt);
}

// =====================================================================
// 2. IMAGES (provider switch + graceful placeholder fallback)
// =====================================================================
async function genImageGemini(prompt) {
  const res = await ai.models.generateContent({
    model: CFG.geminiImageModel,
    contents: prompt,
    config: { responseModalities: ["IMAGE", "TEXT"] },
  });
  const parts = res?.candidates?.[0]?.content?.parts || [];
  const img = parts.find((p) => p.inlineData?.data);
  if (!img) throw new Error("no image part returned");
  return { mime: img.inlineData.mimeType || "image/png", b64: img.inlineData.data };
}

async function genImageImagen(prompt) {
  const res = await ai.models.generateImages({
    model: CFG.imagenModel,
    prompt,
    config: { numberOfImages: 1, aspectRatio: "1:1" },
  });
  const img = res?.generatedImages?.[0]?.image;
  if (!img?.imageBytes) throw new Error("no image bytes returned");
  return { mime: img.mimeType || "image/png", b64: img.imageBytes };
}

async function makeImage(label, prompt, fileTag) {
  if (CFG.imageProvider === "none") return { ok: false, reason: "provider=none" };
  try {
    const gen = CFG.imageProvider === "imagen" ? genImageImagen : genImageGemini;
    const { mime, b64 } = await gen(prompt);
    writeFileSync(join(OUT, `${CFG.childName}-${fileTag}.png`), Buffer.from(b64, "base64"));
    console.log(`  [image] ${label}: OK`);
    return { ok: true, dataUri: `data:${mime};base64,${b64}` };
  } catch (e) {
    const reason = (e?.message || String(e)).slice(0, 120);
    console.log(`  [image] ${label}: FAILED (${reason})`);
    return { ok: false, reason };
  }
}

// =====================================================================
// 3. HTML TEMPLATE
// =====================================================================
function esc(s = "") {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function titleCase(s = "") {
  return String(s).replace(/\b\w/g, (m) => m.toUpperCase());
}

/**
 * Customers type free-text colors ("metallic blue", "teal", "sky"). Those aren't
 * all valid CSS, so we map to a safe CSS color for styling while the RAW text is
 * still used in the story + image prompts. Falls back to a pleasant default.
 */
function cssColor(raw = "") {
  const s = String(raw).trim().toLowerCase();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return s;
  const NAMED = new Set(["red","blue","green","teal","purple","orange","pink","yellow","brown","black","navy","gold","silver","gray","grey","cyan","magenta","maroon","olive","lime","indigo","violet","turquoise","coral","salmon","crimson"]);
  if (NAMED.has(s)) return s;
  const KW = [
    [/blue|navy|sky|azure|cobalt/, "#2f5bd7"],
    [/red|crimson|ruby|scarlet/, "#e03131"],
    [/green|emerald|mint|forest/, "#2f9e44"],
    [/purple|violet|lilac|lavender/, "#7048e8"],
    [/pink|rose|magenta/, "#e64980"],
    [/orange|amber|tangerine/, "#f76707"],
    [/yellow|gold/, "#f0a800"],
    [/teal|turquoise|cyan|aqua/, "#0c8599"],
    [/brown|bronze|copper|tan/, "#8a5a2b"],
    [/gray|grey|silver|metallic/, "#5c6b80"],
  ];
  for (const [re, hex] of KW) if (re.test(s)) return hex;
  return "#3b5bdb";
}
function imageOrPlaceholder(img, label, accent, height = "150mm") {
  if (img?.ok) {
    return `<img src="${img.dataUri}" style="width:100%;max-height:${height};object-fit:contain;border-radius:14px;" />`;
  }
  return `<div style="height:${height};border:3px dashed ${accent};border-radius:14px;display:flex;
    align-items:center;justify-content:center;flex-direction:column;color:#9a9ab0;text-align:center;padding:20px;">
    <div style="font-size:40px;">🖼️</div>
    <div style="margin-top:8px;font-weight:bold;">${esc(label)}</div>
    <div style="font-size:12px;margin-top:6px;">(AI image appears here once billing is enabled)</div>
    ${img?.reason ? `<div style="font-size:10px;margin-top:4px;opacity:.6;">${esc(img.reason)}</div>` : ""}
  </div>`;
}

function buildHtml(c, imgs) {
  const accent = cssColor(CFG.color);
  const countingRows = (c.counting || [])
    .map(
      (q, i) => `<div style="display:flex;align-items:center;gap:14px;margin:12px 0;padding:12px 16px;
        background:#f5f6ff;border-radius:12px;">
        <b style="color:${accent};font-size:20px;">${i + 1}.</b>
        <span style="flex:1;font-size:18px;">${esc(q.prompt)}</span>
        <span style="width:70px;height:44px;border:2px solid ${accent};border-radius:8px;"></span>
      </div>`,
    )
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${ARABIC_FONT_CSS}
  *{box-sizing:border-box;margin:0;padding:0;}
  @page{size:A4;margin:0;}
  body{font-family:'Trebuchet MS',sans-serif;color:#2b2b40;}
  .page{width:210mm;height:297mm;padding:18mm 16mm;page-break-after:always;
    position:relative;display:flex;flex-direction:column;overflow:hidden;}
  .page:last-child{page-break-after:auto;}
  h1{font-size:40px;line-height:1.1;}
  h2{font-size:26px;margin-bottom:14px;}
  p{font-size:18px;line-height:1.6;}
  .arabic{font-family:'NotoArabic','Trebuchet MS',sans-serif;direction:rtl;}
  .footer{position:absolute;bottom:9mm;left:0;right:0;text-align:center;font-size:11px;color:#b6b6c8;}
  .badge{display:inline-block;padding:5px 14px;border-radius:999px;background:rgba(255,255,255,.25);
    font-size:13px;letter-spacing:1px;color:#fff;}
  </style></head><body>

  <!-- COVER -->
  <section class="page" style="align-items:center;justify-content:center;text-align:center;
    background:linear-gradient(135deg, ${accent}, #17203f);color:#fff;">
    <div class="badge">LITTLE QURAN KIDS</div>
    <div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;width:100%;">
      <div style="width:78%;margin-bottom:18px;">${imageOrPlaceholder(imgs.cover, "Cover illustration", "#ffffff88", "120mm")}</div>
      <h1 style="text-shadow:0 2px 10px rgba(0,0,0,.35);">${esc(CFG.childName)}'s<br/>${esc(titleCase(CFG.theme))} Workbook</h1>
      <p style="margin-top:10px;color:#eef;">An Arabic & Quran learning adventure</p>
    </div>
    <div class="footer" style="color:#dde;">littlequrankids.sg</div>
  </section>

  <!-- STORY -->
  <section class="page">
    <h2 style="color:${accent};">${esc(CFG.childName)}'s Special Story ✨</h2>
    <div style="margin-bottom:16px;">${imageOrPlaceholder(imgs.story, "Story scene illustration", accent, "95mm")}</div>
    ${(c.story || []).map((p) => `<p style="margin-bottom:12px;">${esc(p)}</p>`).join("")}
    <div class="footer">${esc(CFG.childName)}'s Workbook · The Story</div>
  </section>

  <!-- ARABIC LETTER -->
  <section class="page">
    <h2 style="color:${accent};">Let's Learn a Letter! ✏️</h2>
    <div style="display:flex;gap:18px;align-items:center;">
      <div style="flex:1;">${imageOrPlaceholder(imgs.letter, "Arabic letter illustration", accent, "80mm")}</div>
      <div style="flex:1;text-align:center;">
        <div class="arabic" style="font-size:150px;color:${accent};line-height:1;">${esc(c.arabicLetter?.letter || "ا")}</div>
        <p style="font-size:22px;margin-top:6px;"><b>${esc(c.arabicLetter?.name || "Alif")}</b> — "${esc(c.arabicLetter?.transliteration || "a")}"</p>
      </div>
    </div>
    <div style="margin-top:14px;padding:16px;border-radius:12px;background:#f5f6ff;">
      <p>Example word: <span class="arabic" style="font-size:26px;">${esc(c.arabicLetter?.exampleWord || "")}</span>
         — <b>${esc(c.arabicLetter?.exampleMeaning || "")}</b></p>
    </div>
    <div style="margin-top:16px;">
      <p style="margin-bottom:8px;">Trace it with your ${esc(CFG.color)} crayon:</p>
      <div class="arabic" style="font-size:90px;color:#d8d8e6;letter-spacing:26px;text-align:center;">
        ${esc(c.arabicLetter?.letter || "ا")} ${esc(c.arabicLetter?.letter || "ا")} ${esc(c.arabicLetter?.letter || "ا")}
      </div>
    </div>
    <div class="footer">${esc(CFG.childName)}'s Workbook · Arabic Letters</div>
  </section>

  <!-- COUNTING -->
  <section class="page">
    <h2 style="color:${accent};">Counting Fun 🔢</h2>
    <p style="margin-bottom:8px;">Count and write the number in the box, ${esc(CFG.childName)}!</p>
    ${countingRows}
    <div class="footer">${esc(CFG.childName)}'s Workbook · Counting</div>
  </section>

  <!-- DUA -->
  <section class="page">
    <h2 style="color:${accent};">${esc(c.dua?.title || "A Little Dua")} 🤲</h2>
    <div style="flex:1;display:flex;flex-direction:column;justify-content:center;text-align:center;gap:18px;">
      <div class="arabic" style="font-size:44px;color:${accent};line-height:1.8;">${esc(c.dua?.arabic || "")}</div>
      <p style="font-style:italic;color:#666;">${esc(c.dua?.transliteration || "")}</p>
      <p style="font-size:20px;">"${esc(c.dua?.meaning || "")}"</p>
    </div>
    <div class="footer">${esc(CFG.childName)}'s Workbook · Dua</div>
  </section>

  <!-- COLORING -->
  <section class="page">
    <h2 style="color:${accent};">Coloring Page 🎨</h2>
    <p style="margin-bottom:10px;">Color this ${esc(CFG.theme)} picture however you like!</p>
    <div style="flex:1;">${imageOrPlaceholder(imgs.coloring, "Coloring page (black & white line art)", accent, "200mm")}</div>
    <div class="footer">${esc(CFG.childName)}'s Workbook · Color Me!</div>
  </section>

  </body></html>`;
}

// =====================================================================
// 4. RENDER PDF
// =====================================================================
async function renderPdf(html, outPath) {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });
    await page.pdf({ path: outPath, format: "A4", printBackground: true, preferCSSPageSize: true });
  } finally {
    await browser.close();
  }
}

// =====================================================================
// MAIN
// =====================================================================
(async () => {
  console.log(`\nGenerating booklet for: ${CFG.childName}, age ${CFG.age}, ${CFG.color}, ${CFG.theme}`);
  console.log(`Image provider: ${CFG.imageProvider}  |  depiction: ${CFG.depiction}\n`);

  const contentPath = join(OUT, `${CFG.childName}-content.json`);
  let content;
  if (process.env.REUSE_CONTENT === "1") {
    console.log("[1/4] Reusing saved content.json (REUSE_CONTENT=1)...");
    content = JSON.parse(readFileSync(contentPath, "utf8"));
  } else {
    console.log("[1/4] Generating text content (Gemini)...");
    content = await generateContent();
    writeFileSync(contentPath, JSON.stringify(content, null, 2));
  }
  console.log("  Story p1:", content.story?.[0]?.slice(0, 90) + "...");

  console.log("[2/4] Generating images...");
  const style = `Soft, friendly, colorful kid-friendly cartoon storybook illustration.
Depiction rule: ${CFG.depiction}. Family-friendly, wholesome, modest. No text or words in the image.`;
  const [cover, story, letter, coloring] = await Promise.all([
    makeImage("cover", `${style} Theme: ${CFG.theme}. Color palette: ${CFG.color}. A cheerful ${CFG.theme} cover scene.`, "cover"),
    makeImage("story scene", `${style} Theme: ${CFG.theme}. A gentle ${CFG.theme} scene illustrating a children's story about kindness.`, "story"),
    makeImage("arabic letter", `${style} A big decorative Arabic letter Alif (ا) combined with friendly ${CFG.theme} elements, color ${CFG.color}.`, "letter"),
    makeImage(
      "coloring page",
      `Black and white LINE-ART coloring page for young children: bold clean outlines, pure white background,
       NO color, NO shading, NO gray. Subject: a cheerful ${CFG.theme} scene. ${CFG.depiction}. No text.`,
      "coloring",
    ),
  ]);

  console.log("[3/4] Building HTML...");
  const html = buildHtml(content, { cover, story, letter, coloring });
  writeFileSync(join(OUT, `${CFG.childName}-booklet.html`), html);

  console.log("[4/4] Rendering PDF...");
  const pdfPath = join(OUT, `${CFG.childName}-booklet.pdf`);
  await renderPdf(html, pdfPath);

  console.log(`\n✅ Done: ${pdfPath}\n`);
})().catch((e) => {
  console.error("\n❌ Error:", e?.message || e);
  process.exit(1);
});
