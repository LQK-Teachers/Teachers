import Link from "next/link";
import SiteNav from "@/components/SiteNav";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Majalis Note";
const storeUrl = process.env.NEXT_PUBLIC_SHOPIFY_STORE_URL;

const features = [
  {
    title: "Audio & video support",
    desc: "Upload common audio/video formats, or paste a YouTube, Facebook, or Telegram link.",
  },
  {
    title: "Verse & Hadith detection",
    desc: "Every potential Quranic verse and Hadith is detected, cited, and shown with the canonical Arabic for you to verify.",
  },
  {
    title: "Live transcription",
    desc: "Press start in the majlis and watch the text appear in real time — no upload afterwards.",
  },
  {
    title: "Mixed-language ready",
    desc: "Optimised for lectures that switch between Arabic, Indonesian, and English mid-sentence.",
  },
  {
    title: "Speaker labels",
    desc: "Segments are labelled by speaker so Q&A sessions stay readable.",
  },
  {
    title: "Your knowledge library",
    desc: "Organise by topic, ustadz, series, or masjid. Everything searchable, forever.",
  },
  {
    title: "Ask Reference",
    desc: "Ask a question, get an AI answer cited from curated Islamic scholarly sources.",
  },
  {
    title: "Export anywhere",
    desc: "Download as DOCX, Markdown, or plain text — or print to PDF. Ready for handouts and dakwah materials.",
  },
];

const personas = [
  {
    who: "Ustadz & Da'wah teams",
    what: "Preserve every lecture with validated references, ready to publish as articles and handouts.",
  },
  {
    who: "Knowledge seekers",
    what: "Turn the kajian you attend into organised study notes you can review (muroja'ah) any time.",
  },
  {
    who: "Educators & institutions",
    what: "Convert recorded classes into curricula, summaries, and learning materials in minutes.",
  },
  {
    who: "Masjid communities",
    what: "Archive weekly lectures as a searchable digital library for the whole congregation.",
  },
];

const faqs = [
  {
    q: "What files can I upload?",
    a: "Common audio and video formats, plus recording links from YouTube, Facebook, and Telegram. Each becomes a searchable transcript with a summary and detected references.",
  },
  {
    q: "How accurate is the transcription?",
    a: "The pipeline is optimised for lecture content mixing Arabic, Indonesian, and English. Clear audio produces the best results; noisy recordings may need light manual editing. Always verify detected references yourself.",
  },
  {
    q: "Can it identify Quran and Hadith references?",
    a: "Yes — potential verses and Hadith are detected and highlighted with a citation you can check. It is a validation aid, not a fatwa: review is always yours.",
  },
  {
    q: "Do I need a monthly subscription?",
    a: "No. Pay-as-you-go: buy credit packs from our store and pay only for the hours of audio actually processed.",
  },
  {
    q: "Are my files private and secure?",
    a: "Uploads are processed on private infrastructure and stored per-account. Your content is never used to train AI models.",
  },
  {
    q: "Can I use the output for teaching or dakwah?",
    a: "Absolutely — transcripts and notes are yours to turn into handouts, summaries, articles, and learning materials.",
  },
];

export default function LandingPage() {
  return (
    <main>
      <SiteNav />

      {/* Hero */}
      <section className="bg-gradient-to-b from-brand-50 to-white">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-brand-600">
            AI transcription for Islamic lectures
          </p>
          <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">
            Any lecture recording, into{" "}
            <span className="text-brand-700">complete notes with references</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
            Transcripts with every Ayah and Hadith detected and cited. Ready to
            share in minutes — not hours of manual note-taking.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link
              href="/dashboard"
              className="rounded-xl bg-brand-600 px-6 py-3 font-semibold text-white shadow hover:bg-brand-700"
            >
              Start Transcribing
            </Link>
            <a
              href="#how"
              className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50"
            >
              See How It Works
            </a>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h2 className="text-2xl font-bold">Study struggles we all know</h2>
        <p className="mx-auto mt-4 max-w-2xl text-slate-600">
          You attend the kajian, but the notes are scattered. The recording sits
          unplayed. Which surah was that verse from? Which collection was that
          hadith in? Hours of blessed knowledge, locked inside audio files.
        </p>
      </section>

      {/* How it works */}
      <section id="how" className="bg-slate-50 py-16">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-center text-2xl font-bold">How it works</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-4">
            {[
              ["1", "Upload", "Drop in a recording or paste a link"],
              ["2", "Transcribe", "AI converts speech to structured text"],
              ["3", "Detect", "Verses & Hadith found and cited"],
              ["4", "Share", "Edit, organise, and export your notes"],
            ].map(([n, title, desc]) => (
              <div key={n} className="rounded-2xl bg-white p-6 text-center shadow-sm">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700">
                  {n}
                </div>
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-2xl font-bold">Everything you need</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-slate-100 p-6 shadow-sm">
              <h3 className="font-semibold text-brand-800">{f.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Personas */}
      <section className="bg-brand-900 py-16 text-white">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-center text-2xl font-bold">Built for the ummah</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {personas.map((p) => (
              <div key={p.who} className="rounded-2xl bg-brand-800/60 p-6">
                <h3 className="font-semibold text-brand-200">{p.who}</h3>
                <p className="mt-2 text-sm text-brand-50/90">{p.what}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h2 className="text-2xl font-bold">Pay as you go — no subscription</h2>
        <p className="mx-auto mt-4 max-w-2xl text-slate-600">
          Buy transcription hours as credit packs from our store. Credits land in
          your account automatically after checkout, and you only spend them on
          the audio you actually process. Every new account starts with free
          trial minutes.
        </p>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {[
            ["Starter", "1 hour", "CREDIT-60"],
            ["Student of Knowledge", "5 hours", "CREDIT-300"],
            ["Da'wah Team", "10 hours", "CREDIT-600"],
          ].map(([name, hours, sku]) => (
            <div key={sku} className="rounded-2xl border border-brand-200 p-6">
              <h3 className="font-semibold">{name}</h3>
              <p className="mt-1 text-3xl font-extrabold text-brand-700">{hours}</p>
              <p className="mt-1 text-xs text-slate-400">SKU {sku}</p>
              <a
                href={storeUrl || "#pricing"}
                className="mt-4 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                Buy on our store
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Affiliate */}
      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">
            Referral program
          </p>
          <h2 className="mt-2 text-2xl font-bold">Invite friends, earn credit</h2>
          <p className="mt-4 text-slate-600">
            Share your personal link from the dashboard. Every time someone you
            invited tops up, bonus minutes land in your account automatically.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 py-16">
        <h2 className="text-center text-2xl font-bold">Frequently asked questions</h2>
        <div className="mt-8 space-y-4">
          {faqs.map((f) => (
            <details key={f.q} className="rounded-xl border border-slate-200 p-4">
              <summary className="cursor-pointer font-medium">{f.q}</summary>
              <p className="mt-2 text-sm text-slate-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-100 py-10 text-center text-sm text-slate-500">
        <p className="font-semibold text-slate-700">{appName}</p>
        <p className="mt-1">Turn lectures into smart notes — start free today.</p>
        <p className="mt-3">
          Free tools:{" "}
          <Link href="/tools/nisab" className="text-brand-700 underline">
            Nisab (zakat) calculator
          </Link>
        </p>
      </footer>
    </main>
  );
}
