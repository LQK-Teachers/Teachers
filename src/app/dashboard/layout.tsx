import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { formatCredit } from "@/lib/credits";
import LogoutButton from "@/components/LogoutButton";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Majalis Note";
const storeUrl = process.env.NEXT_PUBLIC_SHOPIFY_STORE_URL;

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="font-bold text-brand-800">
              {appName}
            </Link>
            <div className="hidden gap-4 text-sm sm:flex">
              <Link href="/dashboard" className="text-slate-600 hover:text-brand-700">
                Library
              </Link>
              <Link href="/dashboard/upload" className="text-slate-600 hover:text-brand-700">
                Upload
              </Link>
              <Link href="/dashboard/live" className="text-slate-600 hover:text-brand-700">
                Live
              </Link>
              <Link href="/dashboard/ask" className="text-slate-600 hover:text-brand-700">
                Ask Reference
              </Link>
              <Link href="/dashboard/account" className="text-slate-600 hover:text-brand-700">
                Account
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <a
              href={storeUrl || "/#pricing"}
              className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 font-medium text-brand-800 hover:bg-brand-100"
              title="Buy more credit"
            >
              ⏱ {formatCredit(user.creditSeconds)}
            </a>
            <LogoutButton />
          </div>
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
