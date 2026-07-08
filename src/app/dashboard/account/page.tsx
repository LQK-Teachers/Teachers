import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatCredit } from "@/lib/credits";
import { redirect } from "next/navigation";

const storeUrl = process.env.NEXT_PUBLIC_SHOPIFY_STORE_URL;

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [ledger, referrals] = await Promise.all([
    prisma.creditLedger.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.user.count({ where: { referredById: user.id } }),
  ]);
  const referralEarned = ledger
    .filter((l) => l.reason === "referral_bonus")
    .reduce((sum, l) => sum + l.deltaSeconds, 0);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">Account</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs uppercase tracking-wide text-slate-400">Credit balance</p>
          <p className="mt-1 text-2xl font-bold text-brand-700">
            {formatCredit(user.creditSeconds)}
          </p>
          <a
            href={storeUrl || "/#pricing"}
            className="mt-2 inline-block text-sm font-medium text-brand-700 underline"
          >
            Top up →
          </a>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs uppercase tracking-wide text-slate-400">Active referrals</p>
          <p className="mt-1 text-2xl font-bold">{referrals}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs uppercase tracking-wide text-slate-400">Referral earnings</p>
          <p className="mt-1 text-2xl font-bold">{formatCredit(referralEarned)}</p>
        </div>
      </div>

      <div className="mt-8 rounded-2xl border border-brand-100 bg-brand-50 p-5">
        <h2 className="font-semibold text-brand-900">Invite friends, earn credit</h2>
        <p className="mt-1 text-sm text-brand-950">
          Share your link — every time someone you invited tops up, you earn bonus
          minutes automatically.
        </p>
        <code className="mt-3 block overflow-x-auto rounded-lg bg-white p-3 text-xs">
          {`/login?ref=${user.affiliateCode}`}
        </code>
      </div>

      <h2 className="mt-10 font-semibold">Credit history</h2>
      <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400">
            <tr>
              <th className="px-4 py-2">Date</th>
              <th className="px-4 py-2">Reason</th>
              <th className="px-4 py-2 text-right">Change</th>
            </tr>
          </thead>
          <tbody>
            {ledger.map((l) => (
              <tr key={l.id} className="border-t border-slate-100">
                <td className="px-4 py-2 text-slate-500">
                  {l.createdAt.toLocaleDateString()}
                </td>
                <td className="px-4 py-2">
                  {l.reason.replace("_", " ")}
                  {l.note ? ` — ${l.note}` : ""}
                </td>
                <td
                  className={`px-4 py-2 text-right font-medium ${
                    l.deltaSeconds >= 0 ? "text-brand-700" : "text-red-600"
                  }`}
                >
                  {l.deltaSeconds >= 0 ? "+" : "−"}
                  {formatCredit(Math.abs(l.deltaSeconds))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
