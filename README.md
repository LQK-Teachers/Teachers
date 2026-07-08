# Majalis Note

A like-for-like recreation of [MajelisNote](https://majelisnote.com/en/) — AI transcription
for Islamic lectures with automatic Quran verse & Hadith detection — integrated with your
Shopify store for pay-as-you-go credit sales.

**Turn lectures into smart notes:** upload a recording (or go live), get a timestamped
transcript with every Ayah and Hadith detected and cited, organise it in your library, and
export to DOCX/Markdown/TXT/PDF.

## Features

- 🎙 **Upload or link** — audio/video files, plus YouTube/Facebook/Telegram links (via yt-dlp)
- ⚡ **Live transcription** — real-time text in the browser with speaker labels
- 📖 **Verse & Hadith detection** — Claude finds citations; Quran refs enriched with canonical Arabic + translation
- 🗂 **Knowledge library** — organise by topic, ustadz, series, masjid; searchable
- 🤖 **Ask Reference** — AI answers cited from curated Islamic scholarly sources
- 📄 **Export** — DOCX, Markdown, plain text, print-to-PDF
- 💳 **Pay-as-you-go via Shopify** — credit packs sold on your storefront, auto-credited by webhook
- 🤝 **Referral program** — invite links earn bonus minutes on every referred top-up
- 🧮 **Free Nisab (zakat) calculator**

## Quick start

```bash
cp .env.example .env
npm install
npm run db:push
npm run dev
```

Works with **zero API keys** (mock transcription + console login codes) so you can explore
the full flow immediately.

## Docs

- **[BLUEPRINT.md](BLUEPRINT.md)** — full teardown of majelisnote.com and how each feature is recreated here
- **[SETUP.md](SETUP.md)** — API keys, deployment, and step-by-step Shopify wiring

## Stack

Next.js 14 · TypeScript · Tailwind · Prisma (SQLite → Postgres) · OpenAI Whisper ·
Anthropic Claude · Shopify webhooks
