import { NextResponse } from "next/server";
import { z } from "zod";
import { issueLoginCode } from "@/lib/auth";

const schema = z.object({ email: z.string().email() });

export async function POST(req: Request) {
  const body = schema.safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }
  const email = body.data.email.toLowerCase().trim();
  try {
    const { devCode } = await issueLoginCode(email);
    return NextResponse.json({ ok: true, devCode });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send code" },
      { status: 500 }
    );
  }
}
