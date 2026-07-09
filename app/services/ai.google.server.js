import { GoogleGenAI } from "@google/genai";

/**
 * Google AI layer for the PREMIUM tier.
 *  - Text  (story + math problems): Gemini
 *  - Images (cover + coloring page): Imagen
 *
 * Uses the Gemini Developer API with a simple API key (GEMINI_API_KEY) from Google
 * AI Studio. Model ids are configurable via env because Google rev's them frequently;
 * the defaults below are current, sensible choices. If you later move to Vertex AI,
 * only this file changes.
 */

const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
// Image generation provider. Both require a BILLING-ENABLED key (free tier image
// quota is 0). "imagen" = Imagen models via generateImages; "gemini" = the
// gemini-*-image model via generateContent (IMAGE modality).
const IMAGE_PROVIDER = (process.env.IMAGE_PROVIDER || "imagen").toLowerCase();
const IMAGEN_MODEL = process.env.IMAGEN_MODEL || process.env.GEMINI_IMAGE_MODEL || "imagen-4.0-generate-001";
const GEMINI_IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL_NATIVE || "gemini-2.5-flash-image";

let client = null;
function ai() {
  if (client) return client;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set.");
  client = new GoogleGenAI({ apiKey });
  return client;
}

/**
 * Generate a 2-paragraph personalized story + a small set of themed math problems.
 * Returns structured JSON so the PDF template can lay it out reliably.
 *
 * @returns {Promise<{story: string[], mathProblems: {question: string, answer: string}[], funFact: string}>}
 */
export async function generateStoryAndMath({ childName, age, theme }) {
  const prompt = `You are a gentle, encouraging children's educational author for "Little Quran Kids",
creating content for an Islamic values-friendly Arabic/Quran learning workbook.

Child's name: ${childName}
Child's age: ${age}
Favorite theme/interest: ${theme}

Produce content that is warm, age-appropriate for a ${age}-year-old, wholesome, and free of any
content conflicting with Islamic family values (no music, gambling, dating, or scary content).

Return ONLY valid JSON matching this shape:
{
  "story": ["<paragraph 1>", "<paragraph 2>"],
  "mathProblems": [
    { "question": "<simple word problem themed around ${theme}, age-appropriate>", "answer": "<answer>" }
  ],
  "funFact": "<one short, cheerful fun fact tied to ${theme}>"
}

Rules:
- "story": exactly 2 paragraphs, each 2-4 sentences, featuring ${childName} and ${theme}. Encourage kindness and curiosity.
- "mathProblems": exactly 4 problems appropriate for age ${age} (counting/addition for young; multiplication/word problems for older).
- Keep language simple. No markdown, no code fences, JSON only.`;

  const response = await ai().models.generateContent({
    model: TEXT_MODEL,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      temperature: 0.9,
    },
  });

  const text = response.text;
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    // Defensive: strip accidental code fences and retry parse.
    const cleaned = text.replace(/^```(json)?/i, "").replace(/```$/i, "").trim();
    parsed = JSON.parse(cleaned);
  }

  return {
    story: Array.isArray(parsed.story) ? parsed.story.slice(0, 2) : [String(parsed.story || "")],
    mathProblems: Array.isArray(parsed.mathProblems) ? parsed.mathProblems.slice(0, 4) : [],
    funFact: parsed.funFact || "",
  };
}

/**
 * Generate a single image and return it as a base64 data URI (so it embeds
 * directly into the HTML PDF template with no network fetch at render time).
 * Uses Imagen or the Gemini native image model per IMAGE_PROVIDER.
 *
 * @returns {Promise<string>} data URI, e.g. "data:image/png;base64,...."
 */
async function generateImage(prompt) {
  if (IMAGE_PROVIDER === "gemini") {
    const response = await ai().models.generateContent({
      model: GEMINI_IMAGE_MODEL,
      contents: prompt,
      config: { responseModalities: ["IMAGE", "TEXT"] },
    });
    const parts = response?.candidates?.[0]?.content?.parts || [];
    const img = parts.find((p) => p.inlineData?.data);
    if (!img) throw new Error("Gemini image model returned no image data.");
    const mime = img.inlineData.mimeType || "image/png";
    return `data:${mime};base64,${img.inlineData.data}`;
  }

  const response = await ai().models.generateImages({
    model: IMAGEN_MODEL,
    prompt,
    config: {
      numberOfImages: 1,
      aspectRatio: "1:1",
    },
  });

  const image = response?.generatedImages?.[0]?.image;
  if (!image?.imageBytes) {
    throw new Error("Imagen returned no image bytes.");
  }
  const mime = image.mimeType || "image/png";
  return `data:${mime};base64,${image.imageBytes}`;
}

/**
 * Cover illustration for the workbook.
 */
export function generateCoverImage({ childName, theme, favoriteColor }) {
  const prompt = `A joyful, wholesome children's book cover illustration for an Arabic/Quran learning workbook.
Theme: ${theme}. Dominant color palette: ${favoriteColor}. Soft, friendly, colorful cartoon style suitable
for young Muslim children. Include cheerful decorative elements related to ${theme}. No text, no letters,
no words in the image. Modest, family-friendly, warm and inviting.`;
  return generateImage(prompt);
}

/**
 * Black-and-white line-art coloring page.
 */
export function generateColoringPage({ theme }) {
  const prompt = `A black and white line-art COLORING PAGE for young children. Simple, bold, clean outlines
on a pure white background, no shading, no color, no gray fills — just clear outlines a child can color in.
Subject: a cheerful scene about ${theme}. Family-friendly and wholesome. No text or words.`;
  return generateImage(prompt);
}
