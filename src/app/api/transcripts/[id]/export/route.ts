import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toDocx, toMarkdown, toPlainText } from "@/lib/exporters";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const format = new URL(req.url).searchParams.get("format") ?? "md";

  const transcript = await prisma.transcript.findFirst({
    where: { id: params.id, userId: user.id },
    include: { segments: { orderBy: { startMs: "asc" } }, references: true },
  });
  if (!transcript) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const safeName = transcript.title.replace(/[^\w\d-]+/g, "_").slice(0, 60) || "transcript";

  if (format === "md") {
    return new NextResponse(toMarkdown(transcript), {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeName}.md"`,
      },
    });
  }
  if (format === "txt") {
    return new NextResponse(toPlainText(transcript), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeName}.txt"`,
      },
    });
  }
  if (format === "docx") {
    const buf = await toDocx(transcript);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${safeName}.docx"`,
      },
    });
  }
  // PDF: use the viewer's print stylesheet (Cmd/Ctrl+P → Save as PDF).
  return NextResponse.json({ error: "Unknown format. Use md, txt, or docx." }, { status: 400 });
}
