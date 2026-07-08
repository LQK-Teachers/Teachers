import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const transcript = await prisma.transcript.findFirst({
    where: { id: params.id, userId: user.id },
    include: {
      segments: { orderBy: { startMs: "asc" } },
      references: true,
    },
  });
  if (!transcript) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ transcript });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const transcript = await prisma.transcript.findFirst({
    where: { id: params.id, userId: user.id },
  });
  if (!transcript) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.transcript.delete({ where: { id: transcript.id } });
  return NextResponse.json({ ok: true });
}
