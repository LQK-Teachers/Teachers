# Setup Guide

From zero to a working MajelisNote-style app wired to your Shopify store.

## 1. Run it locally (5 minutes, no API keys needed)

```bash
cp .env.example .env        # defaults are fine for a first run
npm install
npm run db:push             # creates data/app.db (SQLite)
npm run dev                 # http://localhost:3000
```

- Sign in with any email — the login code is printed in the terminal (dev mode).
- New accounts get `FREE_TRIAL_MINUTES` (default 30) automatically.
- Upload any audio file: with no `OPENAI_API_KEY` the **mock provider** produces a sample
  transcript so you can exercise the whole flow (library → viewer → export) for free.
- Try **Live** in Chrome/Edge — the browser's speech recognition is real even without keys.

## 2. Turn on the real AI

Add to `.env`:

| Variable | Get it from | Enables |
|---|---|---|
| `OPENAI_API_KEY` | platform.openai.com | Real Whisper transcription of uploads/links |
| `ANTHROPIC_API_KEY` | console.anthropic.com | Verse/Hadith detection, summaries, Ask Reference |
| `ASK_WEB_SEARCH=true` | (same Anthropic key) | Ask Reference answers grounded in live results from your `CURATED_SOURCES` domains |
| `RESEND_API_KEY` + `EMAIL_FROM` | resend.com | Real login-code emails (otherwise console) |
| `YTDLP_ENABLED=true` | `pip install yt-dlp` on the server | YouTube/Facebook/Telegram link ingestion |

## 3. Deploy

Any Node host works. **Railway / Fly.io / a VPS is recommended** because transcription jobs
run in-process; SQLite + local uploads work out of the box there.

```bash
npm run build && npm start
```

Set every value in `.env` (especially a real `AUTH_SECRET`: `openssl rand -hex 32`).
For Vercel/serverless you'll want Postgres + a background queue first (see BLUEPRINT.md § 4).

## 4. Wire up your Shopify store

This is the pay-as-you-go engine. Customers buy "transcription hours" on your existing
storefront; the webhook credits their account here automatically.

### 4a. Create the credit-pack products

In Shopify Admin → **Products → Add product**, create three products (or ask Claude Code to
create them via the Shopify MCP tools):

| Product | SKU | Suggested price |
|---|---|---|
| Transcription Credit — 1 hour | `CREDIT-60` | S$8 |
| Transcription Credit — 5 hours | `CREDIT-300` | S$35 |
| Transcription Credit — 10 hours | `CREDIT-600` | S$60 |

Critical details:
- **SKU is the contract**: `CREDIT-<minutes>`. The webhook reads minutes from the SKU, so any
  product/variant with that SKU pattern becomes a credit pack — you can add more sizes freely.
- Untick **"This is a physical product"** (no shipping).
- Track quantity: off.

### 4b. Create the webhook

Shopify Admin → **Settings → Notifications → Webhooks → Create webhook**:
- Event: **Order payment** (`orders/paid`)
- Format: JSON
- URL: `https://YOUR-APP-DOMAIN/api/webhooks/shopify`
- API version: latest stable

Copy the signing secret shown at the bottom of the Webhooks page into `.env` as
`SHOPIFY_WEBHOOK_SECRET`, and set `NEXT_PUBLIC_SHOPIFY_STORE_URL=https://your-store.com`
so all "Top up" buttons link to your storefront.

### 4c. How crediting behaves

- Buyer's **order email** is matched to their account email (that's why login is email-based).
- No account yet? The credit is parked in `PendingCredit` and granted the moment they first
  log in with that email.
- Webhook retries are idempotent (unique constraint on order id), so double-crediting can't happen.
- If the buyer was referred (`/login?ref=CODE`), the referrer automatically receives
  `AFFILIATE_BONUS_PERCENT`% (default 10%) of the purchased minutes as bonus credit.

### 4d. Test the loop

1. Place a test order for `CREDIT-60` (Shopify Admin → Orders → Create order, mark as paid).
2. Watch your app logs for the webhook hit.
3. Log in with the order's email — balance shows +1h (or it appears on first login).

## 5. Customise

- **Branding**: `NEXT_PUBLIC_APP_NAME` in `.env`; colours in `tailwind.config.ts` (`brand` palette).
- **Trial size**: `FREE_TRIAL_MINUTES`.
- **Curated Ask sources**: `CURATED_SOURCES` (comma-separated domains).
- **Landing copy**: `src/app/page.tsx` — sections map 1:1 to majelisnote.com's structure.
