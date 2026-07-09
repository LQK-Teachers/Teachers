# Booklet test harness

Standalone preview tool to see the generated workbook **before** wiring anything
into Shopify. No Shopify, no webhooks, no email, no database — just:
child details in → sample PDF out.

## Run

```bash
GEMINI_API_KEY=xxxx node tools/test-booklet.mjs
```

Output lands in `tools/output/`:
- `<name>-booklet.pdf` — the rendered workbook
- `<name>-booklet.html` — the raw HTML (open in a browser to tweak layout fast)
- `<name>-content.json` — the AI-generated text (story, counting, dua, letter)
- `<name>-cover.png`, `-story.png`, `-letter.png`, `-coloring.png` — raw AI images (when billing is on)

## Options (env vars)

| Var | Default | Notes |
|---|---|---|
| `CHILD_NAME` | `Abbas` | |
| `CHILD_AGE` | `4` | |
| `FAV_COLOR` | `metallic blue` | free text; mapped to a safe CSS color for styling |
| `FAV_THEME` | `dinosaurs` | |
| `DEPICTION` | `animals & nature only (no human faces)` | modesty guidance injected into image prompts |
| `IMAGE_PROVIDER` | `gemini` | `gemini` \| `imagen` \| `none` |
| `REUSE_CONTENT` | – | set `=1` to reuse the saved content.json (iterate on layout without new API calls) |
| `TEXT_MODEL` | `gemini-2.5-flash` | |
| `GEMINI_IMAGE_MODEL` | `gemini-2.5-flash-image` | |
| `IMAGEN_MODEL` | `imagen-4.0-generate-001` | used when `IMAGE_PROVIDER=imagen` |
| `PUPPETEER_EXECUTABLE_PATH` | (auto) | path to a Chromium binary |

## ⚠️ Images need a billing-enabled key

Text generation works on a **free** Gemini key. **Image** generation does **not** —
the free-tier image quota is `0`, so every image call returns HTTP 429. To see real
illustrations, enable billing on the Google Cloud project behind the key
(https://ai.dev/projects). Cost is ~US$0.04 per image (a few cents per booklet).
Until then the harness renders labelled placeholder boxes so you can still review
layout + text.
