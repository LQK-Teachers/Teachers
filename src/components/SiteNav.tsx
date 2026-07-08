import Link from "next/link";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Majalis Note";

export default function SiteNav() {
  return (
    <nav className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-lg font-bold text-brand-800">
          {appName}
        </Link>
        <div className="flex items-center gap-5 text-sm">
          <Link href="/#features" className="text-slate-600 hover:text-brand-700">
            Features
          </Link>
          <Link href="/#pricing" className="text-slate-600 hover:text-brand-700">
            Pricing
          </Link>
          <Link href="/tools/nisab" className="text-slate-600 hover:text-brand-700">
            Free Tools
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700"
          >
            Login
          </Link>
        </div>
      </div>
    </nav>
  );
}
