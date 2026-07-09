# LQK Workbook Generator

A custom Shopify app that automates personalized children's Quran/Arabic learning
workbooks. When a customer buys a workbook and the order is paid, the app generates a
PDF, stores it in Google Drive, logs the order to a Google Sheet, and emails the
customer a download link.

- **Basic tier** — pre-designed HTML/CSS template, child's name injected, no AI.
- **Premium tier** — Google **Gemini** writes a personalized 2-paragraph story + themed
  math problems; **Imagen** generates a cover illustration and a coloring page; all
  compiled into a structured PDF.

## Stack

| Concern | Choice |
|---|---|
| Framework | Shopify App **Remix** template (Node/React) |
| Storefront form | **Theme App Extension** (App Block) → line item properties |
| Webhook | `ORDERS_PAID` |
| AI | **Google Gemini** (text) + **Imagen** (images) |
| PDF | **Puppeteer** (HTML/CSS → A4 PDF) |
| Storage | **Google Drive** (shareable link) |
| Order log | **Google Sheets** + local Prisma/SQLite |
| Email | **Gmail API** (via service account, domain-wide delegation) |
| Hosting | **Google Cloud Run** (Docker) |

## Project layout

```
app/
  shopify.server.js            Shopify app config + auth + session storage
  routes/
    webhooks.orders.paid.jsx   ORDERS_PAID handler (the trigger)
    webhooks.app.uninstalled.jsx
    app._index.jsx             Admin dashboard (order log + retry)
    app.jsx / auth.$.jsx       Embedded app shell + OAuth
  services/
    google.auth.server.js      One service account for Drive/Sheets/Gmail
    ai.google.server.js        Gemini (story+math) + Imagen (cover+coloring)
    pdf.server.js              Puppeteer HTML->PDF
    drive.server.js            Upload PDF, return share link
    sheets.server.js           Append order row
    mail.server.js             Gmail-API (or SMTP) delivery of the Drive link
    tier.server.js             Basic vs Premium detection + property parsing
    generation.server.js       The engine: orchestrates the whole pipeline
  templates/
    workbook.templates.server.js   Basic + Premium HTML/CSS
extensions/
  workbook-form/               Theme App Extension (the storefront form)
prisma/schema.prisma           Session + OrderJob log
Dockerfile                     Cloud Run image (Chromium deps included)
SETUP.md                       Step-by-step credential + deploy guide
```

## Getting started

See **[SETUP.md](./SETUP.md)** for the full, step-by-step setup — creating the
Shopify app, Google Cloud project, service account, domain-wide delegation, Drive
folder, Sheet, Gemini key, and deploying to Cloud Run.

Quick local dev:

```bash
npm install
cp .env.example .env   # fill in values (see SETUP.md)
npm run dev            # installs on your dev store via a tunnel
```
