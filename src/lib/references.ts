import { prisma } from "./db";

export interface DetectedReference {
  type: "quran" | "hadith";
  surah?: number;
  ayahFrom?: number;
  ayahTo?: number;
  collection?: string;
  number?: string;
  quotedText: string;
  citation: string;
  confidence: number;
}

const DETECT_SYSTEM = `You are an expert in Quran and Hadith citation. You will receive a transcript of an Islamic lecture (possibly mixing Arabic, Indonesian and English). Identify every Quranic verse and every Hadith that is quoted, paraphrased, or explicitly referenced.

Return ONLY a JSON array (no prose, no markdown fences). Each element:
{
  "type": "quran" | "hadith",
  "surah": <number, quran only>,
  "ayahFrom": <number, quran only>,
  "ayahTo": <number, quran only, omit if single ayah>,
  "collection": "<e.g. Bukhari, Muslim, Tirmidhi — hadith only>",
  "number": "<hadith number if determinable, else omit>",
  "quotedText": "<the exact snippet from the transcript that triggered this>",
  "citation": "<human-readable citation, e.g. 'QS Al-Mujadila 58:11' or 'HR Muslim 2699'>",
  "confidence": <0.0-1.0>
}

Only include references you can identify with reasonable confidence. These are surfaced to the user as "detected — please verify", so mark uncertain ones with lower confidence rather than omitting them entirely.`;

export async function detectReferences(text: string): Promise<DetectedReference[]> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return [];

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL ?? "claude-sonnet-5",
      max_tokens: 4096,
      system: DETECT_SYSTEM,
      messages: [{ role: "user", content: text.slice(0, 150_000) }],
    }),
  });
  if (!res.ok) {
    throw new Error(`Anthropic API error ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as { content: { type: string; text?: string }[] };
  const raw = data.content.find((c) => c.type === "text")?.text ?? "[]";
  const jsonStart = raw.indexOf("[");
  const jsonEnd = raw.lastIndexOf("]");
  if (jsonStart === -1 || jsonEnd === -1) return [];
  try {
    const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1)) as DetectedReference[];
    return parsed.filter((r) => r.type === "quran" || r.type === "hadith");
  } catch {
    return [];
  }
}

// Canonical Arabic + translation for Quran refs, via the free AlQuran Cloud API.
async function enrichQuranRef(ref: DetectedReference): Promise<{ arabic?: string; translation?: string }> {
  if (ref.type !== "quran" || !ref.surah || !ref.ayahFrom) return {};
  try {
    const res = await fetch(
      `https://api.alquran.cloud/v1/ayah/${ref.surah}:${ref.ayahFrom}/editions/quran-uthmani,en.sahih`,
      { signal: AbortSignal.timeout(10_000) }
    );
    if (!res.ok) return {};
    const data = (await res.json()) as { data?: { text: string; edition: { identifier: string } }[] };
    const arabic = data.data?.find((d) => d.edition.identifier === "quran-uthmani")?.text;
    const translation = data.data?.find((d) => d.edition.identifier === "en.sahih")?.text;
    return { arabic, translation };
  } catch {
    return {};
  }
}

export async function detectAndStoreReferences(transcriptId: string, fullText: string) {
  const detected = await detectReferences(fullText);
  for (const ref of detected) {
    const enrichment = await enrichQuranRef(ref);
    await prisma.reference.create({
      data: {
        transcriptId,
        type: ref.type,
        surah: ref.surah,
        ayahFrom: ref.ayahFrom,
        ayahTo: ref.ayahTo,
        collection: ref.collection,
        number: ref.number,
        quotedText: ref.quotedText,
        citation: ref.citation,
        confidence: ref.confidence,
        arabicText: enrichment.arabic,
        translation: enrichment.translation,
      },
    });
  }
  return detected.length;
}

// Short structured summary of the lecture, for the library card + exports.
export async function summarizeTranscript(text: string): Promise<string | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL ?? "claude-sonnet-5",
      max_tokens: 1024,
      system:
        "Summarize this Islamic lecture transcript in 3-6 bullet points capturing the key lessons. Reply in the transcript's dominant language. Plain text bullets only.",
      messages: [{ role: "user", content: text.slice(0, 150_000) }],
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { content: { type: string; text?: string }[] };
  return data.content.find((c) => c.type === "text")?.text ?? null;
}
