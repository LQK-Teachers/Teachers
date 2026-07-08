import { prisma } from "./db";
import { applyCredit } from "./credits";
import { transcribeFile } from "./transcription";
import { detectAndStoreReferences, summarizeTranscript } from "./references";
import { execFile } from "child_process";
import { mkdir } from "fs/promises";
import path from "path";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export function dataDir(): string {
  return path.resolve(process.env.DATA_DIR ?? "./data");
}

// Full processing pipeline: (optionally download link) → transcribe → deduct
// credit → detect references → summarize. Runs fire-and-forget after upload.
// NOTE: on serverless hosts, move this into a background queue (see BLUEPRINT.md).
export async function processTranscript(transcriptId: string): Promise<void> {
  const t = await prisma.transcript.findUnique({ where: { id: transcriptId } });
  if (!t) return;
  try {
    await prisma.transcript.update({
      where: { id: transcriptId },
      data: { status: "processing" },
    });

    let filePath = t.filePath;
    if (!filePath && t.sourceUrl) {
      filePath = await downloadLink(t.sourceUrl, transcriptId);
      await prisma.transcript.update({ where: { id: transcriptId }, data: { filePath } });
    }
    if (!filePath) throw new Error("No file or link to process");

    const result = await transcribeFile(filePath);
    await prisma.$transaction(
      result.segments.map((s) =>
        prisma.segment.create({
          data: {
            transcriptId,
            startMs: s.startMs,
            endMs: s.endMs,
            text: s.text,
            speaker: s.speaker,
          },
        })
      )
    );
    await prisma.transcript.update({
      where: { id: transcriptId },
      data: {
        language: result.language,
        durationSec: result.durationSec,
        status: "detecting_references",
      },
    });

    // Pay-as-you-go: deduct the actual processed duration.
    await applyCredit({
      userId: t.userId,
      deltaSeconds: -result.durationSec,
      reason: "usage",
      note: `Transcription: ${t.title}`,
    });

    const fullText = result.segments.map((s) => s.text).join("\n");
    await detectAndStoreReferences(transcriptId, fullText);
    const summary = await summarizeTranscript(fullText);

    await prisma.transcript.update({
      where: { id: transcriptId },
      data: { status: "done", summary },
    });
  } catch (err) {
    await prisma.transcript.update({
      where: { id: transcriptId },
      data: { status: "error", error: err instanceof Error ? err.message : String(err) },
    });
  }
}

// Link ingestion. Direct media URLs are fetched; YouTube/Facebook/Telegram
// need yt-dlp installed on the server (YTDLP_ENABLED=true).
async function downloadLink(url: string, transcriptId: string): Promise<string> {
  const dir = path.join(dataDir(), "uploads");
  await mkdir(dir, { recursive: true });

  const isPlatformLink = /youtube\.com|youtu\.be|facebook\.com|fb\.watch|t\.me/.test(url);
  if (isPlatformLink) {
    if (process.env.YTDLP_ENABLED !== "true") {
      throw new Error(
        "YouTube/Facebook/Telegram links need yt-dlp on the server. Set YTDLP_ENABLED=true (see SETUP.md), or upload the audio file directly."
      );
    }
    const outPath = path.join(dir, `${transcriptId}.m4a`);
    await execFileAsync(
      process.env.YTDLP_PATH ?? "yt-dlp",
      ["-x", "--audio-format", "m4a", "-o", outPath, url],
      { timeout: 15 * 60 * 1000 }
    );
    return outPath;
  }

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not download ${url} (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  const ext = path.extname(new URL(url).pathname) || ".mp3";
  const outPath = path.join(dir, `${transcriptId}${ext}`);
  const { writeFile } = await import("fs/promises");
  await writeFile(outPath, buf);
  return outPath;
}
