import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dataDir, processTranscript } from "@/lib/pipeline";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const transcripts = await prisma.transcript.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      status: true,
      source: true,
      durationSec: true,
      language: true,
      topic: true,
      speakerName: true,
      createdAt: true,
      error: true,
    },
  });
  return NextResponse.json({ transcripts, creditSeconds: user.creditSeconds });
}

// Create a transcription job from a file upload or a link.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.creditSeconds <= 0) {
    return NextResponse.json(
      { error: "No credit remaining. Top up to continue." },
      { status: 402 }
    );
  }

  const form = await req.formData();
  const file = form.get("file");
  const sourceUrl = (form.get("sourceUrl") as string | null)?.trim() || null;
  const title = ((form.get("title") as string | null) ?? "").trim();
  const topic = (form.get("topic") as string | null)?.trim() || null;
  const speakerName = (form.get("speakerName") as string | null)?.trim() || null;
  const series = (form.get("series") as string | null)?.trim() || null;
  const institution = (form.get("institution") as string | null)?.trim() || null;

  if (!(file instanceof File) && !sourceUrl) {
    return NextResponse.json({ error: "Provide a file or a link" }, { status: 400 });
  }

  const transcript = await prisma.transcript.create({
    data: {
      userId: user.id,
      title: title || (file instanceof File ? file.name : sourceUrl!),
      source: file instanceof File ? "upload" : "link",
      sourceUrl,
      topic,
      speakerName,
      series,
      institution,
    },
  });

  if (file instanceof File) {
    const dir = path.join(dataDir(), "uploads");
    await mkdir(dir, { recursive: true });
    const ext = path.extname(file.name) || ".mp3";
    const filePath = path.join(dir, `${transcript.id}${ext}`);
    await writeFile(filePath, Buffer.from(await file.arrayBuffer()));
    await prisma.transcript.update({ where: { id: transcript.id }, data: { filePath } });
  }

  // Fire-and-forget; the library page polls status. Use a queue in serverless deploys.
  void processTranscript(transcript.id);

  return NextResponse.json({ id: transcript.id });
}
