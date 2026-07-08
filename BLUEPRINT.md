# Blueprint — Recreating MajelisNote (majelisnote.com)

This document is a full teardown of [majelisnote.com](https://majelisnote.com/en/) and a map of how
every one of its features is recreated in this codebase, integrated with your Shopify store
for payments.

## 1. What MajelisNote is

MajelisNote is an AI transcription platform for Islamic lectures ("kajian"). Its pitch:
**"Any lecture recording becomes complete notes with references — every Ayah and Hadith
detected and cited, ready to share in minutes."**

### Complete observed feature list

| # | MajelisNote feature | Details observed on the site |
|---|---------------------|------------------------------|
| 1 | File transcription | Upload common audio/video formats; also YouTube, Facebook, and Telegram links |
| 2 | Live transcription | Press Start, text appears word-by-word in real time; no upload after the session; auto-saved with speaker labels |
| 3 | Mixed-language | Optimised for Arabic + Indonesian + English within one recording, switching mid-sentence |
| 4 | Speaker detection | Automatic speaker labelling (mockup shows "Ustadz" / "Jamaah" labels with timestamps) |
| 5 | Quran verse detection | Potential verses detected, highlighted, and cited (e.g. "QS Al-Mujadila 58:11") for user verification |
| 6 | Hadith detection | Hadith mentions detected with collection reference (e.g. "HR Muslim") |
| 7 | Summaries & key points | Structured notes and key points of the study generated automatically |
| 8 | Library ("Perpustakaan") | Personal archive organised by topic, ustadz, lecture series/course, or masjid/institution; searchable; one-click access to old lectures |
| 9 | Ask Reference | Ask a question → AI answer sourced from curated Islamic scholarly sites, with quotations showing the source; also a raw search mode |
| 10 | Export | DOCX, PDF, plain text, Markdown |
| 11 | Pricing | Pay-as-you-go: pay only for hours of audio actually processed; no subscription; top-up credits |
| 12 | Affiliate program | Unique referral link; commission auto-deposited on every referred friend's top-up; dashboard shows active referrals + monthly commission |
| 13 | Auth | Login at app.majelisnote.com |
| 14 | Privacy | Encrypted at rest/in transit, isolated private infrastructure, no AI training on user data without consent |
| 15 | Free tools | Mirath (inheritance calculator), Nisab (zakat calculator) |
| 16 | Marketing site | Hero → problem → how-it-works (4 steps) → features → live demo → library → ask reference → use cases (4 personas) → testimonials → pricing → affiliate → FAQ → blog |
| 17 | Bilingual site | Indonesian / English toggle |

## 2. How this codebase recreates it

**Stack:** Next.js 14 (App Router) + TypeScript + Tailwind + Prisma/SQLite. One deployable app
serves the marketing site, the dashboard, and the API.

| MajelisNote feature | Where it lives here | How it works |
|---|---|---|
| File transcription | `src/lib/transcription.ts`, `src/lib/pipeline.ts`, `POST /api/transcripts` | Upload stored to `DATA_DIR/uploads`, sent to OpenAI Whisper (`verbose_json` → timestamped segments). A **mock provider** runs when no key is set so you can test end-to-end free. |
| Link ingestion | `src/lib/pipeline.ts → downloadLink()` | Direct media URLs fetched; YouTube/Facebook/Telegram via optional `yt-dlp` (`YTDLP_ENABLED=true`). |
| Live transcription | `src/app/dashboard/live/page.tsx`, `POST /api/live/save` | Browser Web Speech API (Chrome/Edge): interim text renders live, final segments get timestamps + a speaker label selector (Ustadz/Jamaah/Moderator). Saving runs reference detection. |
| Mixed-language | Whisper handles code-switching natively | Live mode is one language at a time (browser limitation) — see Upgrades below. |
| Speaker labels | `Segment.speaker` column | Manual selector in live mode. Whisper doesn't diarize — see Upgrades. |
| Quran/Hadith detection | `src/lib/references.ts` | Claude reads the transcript and returns structured JSON refs (type, surah:ayah / collection+number, quoted snippet, confidence). Quran refs are **enriched with canonical Arabic + Sahih International translation** from the free AlQuran Cloud API. Stored with a `detected / verified / rejected` status for the review workflow. |
| Summaries | `summarizeTranscript()` in `src/lib/references.ts` | Claude bullet-point summary in the lecture's language, shown on the viewer + included in exports. |
| Library | `src/app/dashboard/page.tsx` | List with status badges, client-side search over title/topic/ustadz, metadata facets (topic, speaker, series, institution) captured at upload. |
| Ask Reference | `src/lib/ask.ts`, `/dashboard/ask` | Claude with a citation-mandatory system prompt; optionally enables Claude's `web_search` tool **restricted to curated domains** (`CURATED_SOURCES`, default sunnah.com, quran.com, islamqa.info) — the same "answers sourced from vetted sites" behaviour. Every answer ends with a verify-with-a-scholar disclaimer. |
| Export | `src/lib/exporters.ts`, `GET /api/transcripts/:id/export` | Markdown, TXT, DOCX (with RTL Arabic runs). PDF via the viewer's print stylesheet (Print → Save as PDF). |
| Pay-as-you-go | `src/lib/credits.ts`, `CreditLedger` | Credits held as **seconds of audio**. Actual processed duration is deducted per job. Every account starts with `FREE_TRIAL_MINUTES`. Balance shown in the nav; top-up links to your Shopify store. |
| **Payments (the Shopify part)** | `POST /api/webhooks/shopify` | You sell **credit-pack products** on your existing Shopify store (SKU `CREDIT-60` = 60 min). The `orders/paid` webhook verifies HMAC, reads SKUs, and credits the buyer by order email. Purchases made before signup are parked in `PendingCredit` and claimed on first login. Idempotent on retries. |
| Affiliate program | `User.affiliateCode`, webhook bonus logic, `/dashboard/account` | Share `/login?ref=CODE`; signups are linked to the referrer; every Shopify top-up by a referral auto-credits the referrer `AFFILIATE_BONUS_PERCENT`% bonus minutes. Account page shows active referrals + earnings — mirroring their dashboard. |
| Auth | `src/lib/auth.ts` | Passwordless email one-time codes (Resend, or console in dev) + signed HMAC session cookies. Email-based auth is what lets Shopify orders match accounts. |
| Privacy | Per-account data, local/private storage | Files stay on your server; nothing is sent anywhere except the STT/LLM APIs you configure. |
| Free tools | `/tools/nisab` | Nisab/zakat calculator implemented. **Mirath is intentionally omitted** — Islamic inheritance division is fiqh-sensitive enough that it should be built with scholarly review, not scaffolded. |
| Marketing site | `src/app/page.tsx` | Same section structure: hero, problem, 4-step how-it-works, feature grid, 4 personas, pay-as-you-go pricing with credit packs, affiliate, FAQ (their 6 questions, rewritten). Copy is original, not copied. |

## 3. Why this shape (Shopify reality check)

Shopify can't host a transcription app — themes/Liquid have no server compute, media
processing, or AI APIs. What Shopify **is** great at (and what you already have) is checkout.
So the like-for-like architecture is:

```
Customer ──buys credit pack──► Your Shopify store ──orders/paid webhook──► This app credits their account
Customer ──uploads lecture───► This app (your own hosting) ──Whisper/Claude──► Notes + references
```

Your storefront gets three new digital products; this app does everything else. That's also
exactly how MajelisNote itself works — their marketing site sells top-ups into a separate
app at app.majelisnote.com.

## 4. Deliberate scaffold simplifications & upgrade path

| Area | Scaffold behaviour | Production upgrade |
|---|---|---|
| Job queue | `void processTranscript()` fire-and-forget; fine on a long-running server (Railway/Fly/VPS) | On serverless (Vercel), move to Inngest/QStash/BullMQ so jobs survive function timeouts |
| Live STT | Browser Web Speech API (free, Chrome/Edge, one language at a time) | Deepgram or AssemblyAI realtime WebSocket: true mixed-language + automatic diarization, ~$0.0059/min |
| Speaker diarization (uploads) | Not available from Whisper | Deepgram prerecorded API (`diarize=true`) or AssemblyAI — swap inside `transcribeFile()` |
| Database | SQLite (zero-config) | Set `DATABASE_URL` to Postgres and change `provider` in `prisma/schema.prisma` |
| File storage | Local `DATA_DIR` | S3/R2 presigned uploads for large lecture videos |
| Hadith canonical text | Citation only (no free canonical API with stable numbering) | sunnah.com API (request a key) to embed full hadith text like Quran refs |
| Affiliate payout | Bonus **minutes** (keeps everything inside this app) | Cash commissions: track in ledger and pay via Shopify gift cards or a payout provider |
| Transcript editing | Read-only viewer | Add inline segment editing (simple `PATCH /api/segments/:id`) |
| Blog / ID-EN toggle | Not included | Add Next.js i18n routing + MDX blog when marketing matters |

## 5. Cost model (so you can price your credit packs)

Per hour of audio processed, roughly:
- Whisper API: ~$0.36/hr ($0.006/min)
- Claude reference detection + summary: ~$0.05–0.15/hr of lecture (one pass over the text)
- Total COGS ≈ **$0.40–0.50/hour** → a S$5–8 per-hour credit pack is a healthy margin, in line
  with pay-as-you-go transcription pricing.

## 6. File map

```
prisma/schema.prisma          Data model: User, OtpCode, Transcript, Segment,
                              Reference, CreditLedger, PendingCredit
src/lib/
  auth.ts                     OTP login, signed session cookies
  credits.ts                  Ledger, trial grant, pending-credit claim
  shopify.ts                  Webhook HMAC verify, SKU→minutes parsing
  transcription.ts            Whisper provider + mock provider
  references.ts               Claude verse/hadith detection + AlQuran enrichment + summary
  ask.ts                      Ask Reference (curated-source web search)
  exporters.ts                Markdown / TXT / DOCX builders
  pipeline.ts                 End-to-end job: download → transcribe → deduct → detect
src/app/
  page.tsx                    Marketing landing page (like-for-like structure)
  login/                      Email + code sign-in (?ref= referral capture)
  tools/nisab/                Free zakat calculator
  dashboard/                  Library, Upload, Live, Ask, Account, Transcript viewer
  api/                        auth, transcripts, live/save, ask, export, webhooks/shopify
```

See `SETUP.md` for step-by-step deployment and Shopify wiring.
