import { NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookie, verifyLoginCode } from "@/lib/auth";

const schema = z.object({
  email: z.string().email(),
  code: z.string().min(4).max(8),
  referralCode: z.string().optional(),
});

export async function POST(req: Request) {
  const body = schema.safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json({ error: "Email and code required" }, { status: 400 });
  }
  const user = await verifyLoginCode(
    body.data.email.toLowerCase().trim(),
    body.data.code.trim(),
    body.data.referralCode
  );
  if (!user) {
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 401 });
  }
  setSessionCookie(user.id);
  return NextResponse.json({ ok: true });
}
