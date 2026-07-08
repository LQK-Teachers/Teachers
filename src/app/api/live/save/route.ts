import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { detectAndStoreReferences, summarizeTranscript } from "@/lib/references";

const schema = z.object({
  title: z.string().min(1),
  segments: z
    .array(
      z.object({
        startMs: z.number(),
        endMs: z.number(),
        text: z.string(),
        speaker: z.string().optional(),
      })
    )
    .min(1),
});

// Save a live transcription session (captured client-side via the browser's
// speech recognition) straight into the library, then run reference detection.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = schema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });

  const { title, segments } = body.data;
  const transcript = await prisma.transcript.create({
    data: {
      userId: user.id,
      title,
      source: "live",
      status: "detecting_references",
      durationSec: Math.round((segments.at(-1)?.endMs ?? 0) / 1000),
      segments: { create: segments },
    },
  });

  void (async () => {
    try {
      const fullText = segments.map((s) => s.text).join("\n");
      await detectAndStoreReferences(transcript.id, fullText);
      const summary = await summarizeTranscript(fullText);
      await prisma.transcript.update({
        where: { id: transcript.id },
        data: { status: "done", summary },
      });
    } catch (err) {
      await prisma.transcript.update({
        where: { id: transcript.id },
        data: { status: "done", error: err instanceof Error ? err.message : String(err) },
      });
    }
  })();

  return NextResponse.json({ id: transcript.id });
}
