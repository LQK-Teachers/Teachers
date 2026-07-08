import { prisma } from "./db";

export async function applyCredit(opts: {
  userId: string;
  deltaSeconds: number;
  reason: "topup" | "usage" | "trial" | "referral_bonus" | "adjustment";
  shopifyOrderId?: string;
  note?: string;
}) {
  const { userId, deltaSeconds, reason, shopifyOrderId, note } = opts;
  await prisma.$transaction([
    prisma.creditLedger.create({
      data: { userId, deltaSeconds, reason, shopifyOrderId, note },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { creditSeconds: { increment: deltaSeconds } },
    }),
  ]);
}

export async function grantTrial(userId: string) {
  const minutes = Number(process.env.FREE_TRIAL_MINUTES ?? 30);
  if (minutes > 0) {
    await applyCredit({
      userId,
      deltaSeconds: minutes * 60,
      reason: "trial",
      note: "Welcome trial credit",
    });
  }
}

// Credits bought on Shopify before an account existed are held in
// PendingCredit and claimed on first login.
export async function claimPendingCredits(userId: string, email: string) {
  const pending = await prisma.pendingCredit.findMany({
    where: { email, claimedAt: null },
  });
  for (const p of pending) {
    await prisma.pendingCredit.update({
      where: { id: p.id },
      data: { claimedAt: new Date() },
    });
    await applyCredit({
      userId,
      deltaSeconds: p.seconds,
      reason: "topup",
      shopifyOrderId: p.shopifyOrderId,
      note: "Claimed pre-signup Shopify purchase",
    });
  }
}

export function formatCredit(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
