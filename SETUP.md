# LQK Workbook Generator — Setup & Deploy Guide

This app watches your Shopify store for **paid orders** of personalized workbooks,
generates a PDF (Basic = template only; Premium = AI story + AI images), saves it to
**Google Drive**, logs the order to a **Google Sheet**, and **emails the customer a
Drive download link**.

```
Customer fills form on product page (Theme App Block)
        │  (line item properties saved with order)
        ▼
Order is PAID ──► Shopify fires ORDERS_PAID webhook
        │
        ▼
Cloud Run backend (this app)
   ├─ Basic tier   → inject name into HTML template → PDF
   └─ Premium tier → Gemini (story+math) + Imagen (cover+coloring) → PDF
        │
        ├─ upload PDF → Google Drive (shareable link)
        ├─ append row → Google Sheet
        └─ email link → customer (Gmail API)
```

You currently have **no credentials set up**, so follow the steps in order. Every
value you create maps to a variable in `.env.example`.

---

## 0. Prerequisites (install locally)

```bash
# Node 20–22 and npm
node -v

# Shopify CLI (for linking the app + deploying the theme extension)
npm install -g @shopify/cli@latest

# Google Cloud CLI (for deploying to Cloud Run)
# https://cloud.google.com/sdk/docs/install
gcloud --version
```

Then, in the project root:

```bash
npm install
cp .env.example .env    # you'll fill this in as you go
```

---

## 1. Shopify: Partner account, app, and dev store

1. Create a free **Shopify Partner account**: https://partners.shopify.com
2. In the Partner dashboard, create a **development store** to test on (Stores → Add store).
3. Create the app and link this code to it:
   ```bash
   npm run config:link
   ```
   Pick "Create a new app". This writes your real `client_id` into `shopify.app.toml`
   and gives you the **API key** and **API secret** — put them in `.env` as
   `SHOPIFY_API_KEY` and `SHOPIFY_API_SECRET`.
4. Create your two products in the store (Basic and Premium workbooks). Note each
   product's **numeric ID** (open the product in admin; the number in the URL
   `/products/<ID>`). Put them in `.env`:
   ```
   PREMIUM_PRODUCT_IDS=8123456789012
   BASIC_PRODUCT_IDS=8123456780000
   ```
   (You can list several, comma-separated. If you leave these blank the app falls
   back to matching product titles containing "premium"/"basic".)

> Local development before deploying: `npm run dev` starts a Cloudflare tunnel and
> installs the app on your dev store so you can test the form + webhooks end-to-end.

---

## 2. Google Cloud project + service account

1. Create a project at https://console.cloud.google.com (note the **Project ID**).
2. Enable these APIs (APIs & Services → Enable APIs):
   - **Google Drive API**
   - **Google Sheets API**
   - **Gmail API**
   - **Generative Language API** (for Gemini + Imagen)
3. Create a **service account** (IAM & Admin → Service Accounts → Create):
   - Name it e.g. `workbook-bot`.
   - Create a **JSON key** (Keys → Add key → JSON). Download it — keep it secret.
4. Base64-encode the key and put it in `.env`:
   ```bash
   base64 -w0 workbook-bot-key.json    # Linux
   base64 -i workbook-bot-key.json     # macOS
   ```
   ```
   GOOGLE_SERVICE_ACCOUNT_KEY=<the base64 string>
   ```

---

## 3. Gemini / Imagen API key

1. Go to **Google AI Studio**: https://aistudio.google.com/apikey
2. Create an API key **in the same Google Cloud project** from step 2.
3. Put it in `.env`:
   ```
   GEMINI_API_KEY=AIza...
   GEMINI_TEXT_MODEL=gemini-2.5-flash
   GEMINI_IMAGE_MODEL=imagen-4.0-generate-001
   ```
   > Imagen requires a billing-enabled project. If image generation errors with a
   > permission/billing message, enable billing on the project. Model IDs move fast —
   > if one 404s, check https://ai.google.dev/gemini-api/docs/models for the current id
   > and update the env var (no code change needed).

---

## 4. Domain-wide delegation (so the bot acts as teachers@littlequrankids.sg)

Because `littlequrankids.sg` is a Google Workspace domain, this is the cleanest path:
the service account impersonates your real user for Drive, Sheets, and Gmail — no
interactive login, fully automated.

1. Copy the service account's **Client ID** (Service Accounts → your account →
   "Unique ID", a long number).
2. A **Workspace admin** goes to
   https://admin.google.com → Security → Access and data control →
   **API controls → Domain-wide delegation → Add new** and enters:
   - **Client ID**: the unique ID from step 1
   - **OAuth scopes** (comma-separated):
     ```
     https://www.googleapis.com/auth/drive.file,
     https://www.googleapis.com/auth/spreadsheets,
     https://www.googleapis.com/auth/gmail.send
     ```
3. Set the impersonated user in `.env`:
   ```
   GOOGLE_IMPERSONATE_USER=teachers@littlequrankids.sg
   MAIL_FROM=teachers@littlequrankids.sg
   ```

> **No Workspace / personal Gmail?** Leave `GOOGLE_IMPERSONATE_USER` blank, put the
> Drive folder inside a **Shared Drive**, and set `MAIL_TRANSPORT=smtp` with a Gmail
> **App Password** (see `.env.example` SMTP_* vars). The code supports both paths.

---

## 5. Google Drive folder + Google Sheet

1. **Drive folder**: create a folder in the impersonated user's Drive (e.g.
   "Workbook PDFs"). Open it; the URL ends in `/folders/<FOLDER_ID>`.
   ```
   GOOGLE_DRIVE_FOLDER_ID=<FOLDER_ID>
   DRIVE_PUBLIC=true            # link is "anyone with the link can view"
   ```
2. **Sheet**: create a Google Sheet, add a tab named `Orders`, and (optionally) a
   header row:
   `Timestamp | Order | Email | Child | Age | Color | Theme | Tier | Status | DriveLink | Error`
   The URL contains `/d/<SHEET_ID>/edit`.
   ```
   GOOGLE_SHEET_ID=<SHEET_ID>
   GOOGLE_SHEET_TAB=Orders
   ```
   > If NOT using impersonation, **share** the folder and the sheet with the service
   > account's email (`...@<project>.iam.gserviceaccount.com`) as Editor.

---

## 6. Deploy the backend to Cloud Run

```bash
gcloud config set project <YOUR_PROJECT_ID>

# Build & deploy from source (uses the Dockerfile).
gcloud run deploy lqk-workbook \
  --source . \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --memory 2Gi --cpu 2 \
  --timeout 600 \
  --no-cpu-throttling            # REQUIRED: lets background PDF/AI work finish after the 200 response
```

Set the env vars (either via `--set-env-vars` or, better, **Secret Manager** for the
key/secrets). Example with a mix:

```bash
gcloud run services update lqk-workbook --region asia-southeast1 \
  --update-env-vars \
SHOPIFY_API_KEY=...,\
SHOPIFY_API_SECRET=...,\
SCOPES=read_orders\,read_products,\
GOOGLE_IMPERSONATE_USER=teachers@littlequrankids.sg,\
GOOGLE_DRIVE_FOLDER_ID=...,\
GOOGLE_SHEET_ID=...,\
GEMINI_API_KEY=...,\
PREMIUM_PRODUCT_IDS=...,\
BASIC_PRODUCT_IDS=...,\
MAIL_FROM=teachers@littlequrankids.sg \
  --set-secrets GOOGLE_SERVICE_ACCOUNT_KEY=workbook-sa-key:latest
```

After deploy, copy the service URL (e.g. `https://lqk-workbook-xxxx.a.run.app`) and:
1. Set `SHOPIFY_APP_URL` to it (env var).
2. Put it into `shopify.app.toml` (`application_url` + the three `redirect_urls`).
3. Redeploy the Shopify config so webhooks register at the right URL:
   ```bash
   npm run deploy
   ```

> **Note on SQLite + Cloud Run:** the local SQLite DB is **ephemeral** — it resets on
> cold starts. The durable record of every order is the **Google Sheet**, so nothing is
> truly lost. For a persistent local DB (dashboard history + strict idempotency across
> restarts), either mount a **Cloud Storage volume** at `/app/prisma`
> (`gcloud run ... --add-volume` + `--add-volume-mount`) or point Prisma at a managed DB
> (Turso/libSQL or Cloud SQL). This is optional for launch.

---

## 7. Add the form to your product page (Theme App Extension)

1. Deploy the extension (done by `npm run deploy` in step 6, which pushes both the
   app config and the theme extension).
2. In Shopify admin → **Online Store → Themes → Customize**, open a **product**
   template.
3. **Add block** → under "Apps" pick **Workbook form**. Place it near the buy button.
4. Configure labels/colors in the block settings. For a Basic-only product you can
   untick "Show color & theme fields".

The block writes these **line item properties** (matched by the backend):
`Child's First Name`, `Age`, `Favorite Color`, `Favorite Theme`.

---

## 8. Test end-to-end

1. On the dev store, open the product, fill the form, add to cart, and complete a
   test checkout (use Shopify's **Bogus Gateway** or mark the order paid manually).
2. Watch Cloud Run logs: `gcloud run services logs tail lqk-workbook --region asia-southeast1`
3. Check: PDF appears in the Drive folder, a row is added to the Sheet, and the
   customer email arrives with the download link.
4. The embedded app's **Workbook Orders** page lists every job and lets you
   **Retry / Re-send** any that failed.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| Webhook 401 / HMAC error | `SHOPIFY_API_SECRET` mismatch, or app not deployed to the URL webhooks point at. |
| Nothing generates | Order's product ID isn't in `PREMIUM_/BASIC_PRODUCT_IDS` and title has no keyword — set the IDs. |
| Drive "insufficient permissions" | Domain-wide delegation scopes not authorized, or folder not shared with the service account (non-delegation mode). |
| Gmail "delegation denied" | Add the `gmail.send` scope in Admin console (step 4), or switch to `MAIL_TRANSPORT=smtp`. |
| Imagen 403 / billing | Enable billing on the GCP project; confirm the Generative Language API is enabled. |
| PDF blank / Chromium crash | Ensure Cloud Run has ≥1–2Gi memory; the Dockerfile installs Chromium's system libs. |
| Background job never finishes | Deploy with `--no-cpu-throttling` so CPU stays allocated after the 200 response. |
