# LQK Teachers — Quran Tracker (Teacher Portal)

Source of truth for the Quran lesson tracker running on the
[teachers.littlequrankids.sg](https://teachers.littlequrankids.sg) Shopify store
(store: **LQK Teachers**, theme: **Clarity**).

## What it is

A mobile-first teacher portal where LQK teachers log each student's daily Quran
lesson (surah/ayah range, grade, note), view lesson history, and share a lesson
card image with parents. Data lives in a Google Sheet behind a Google Apps
Script web app; the portal is a static front end embedded in the Shopify theme.

- **Access**: Shopify customer login (tags `admin` or `branch:<CLASS NAME>`) or a
  PIN fallback (`CONFIG.PIN` in `theme/assets/lqk-portal.js`).
- **Backend**: `CONFIG.SCRIPT_URL` (Google Apps Script) — actions `roster`,
  `history`, `teacher`, and POST `lesson`.
- **External APIs**: aladhan.com (prayer times, MUIS method), alquran.cloud
  (ayah preview / ayah of the day), cdnjs html2canvas (share-card image).

## Repository layout

```
theme/
  assets/lqk-portal.js          # all portal logic (config at the top)
  assets/lqk-portal.css         # all portal styles
  templates/index.json          # homepage template — renders the portal markup
  templates/page.lqk-portal.json# same template for /pages/lqk-teachers-portal
  templates/page.json           # clean default page template (no tracker)
```

The portal markup lives inside a `custom-liquid` section in the two templates;
it loads the CSS/JS from the theme assets. `templates/index.json` and
`templates/page.lqk-portal.json` are intentionally identical.

## Deploying changes

The store's live theme is **Clarity**. A fixed copy, **“Clarity + portal fix
(Claude)”**, contains exactly these files. To deploy:

1. Shopify admin → Online Store → Themes.
2. On “Clarity + portal fix (Claude)” choose **Publish**.

To make future edits, change the files here, then copy them into the theme
(Edit code) — keep `index.json` and `page.lqk-portal.json` in sync.

## History (July 2026 repair)

The tracker broke because the homepage's Custom Liquid section contained only
the portal's *JavaScript* — no HTML markup and no `<script>` tag — so the
homepage rendered a wall of raw code. The portal page's copy (inlined in the
default `page.json` template) also had a `ReferenceError` (`NOTES` is not
defined). The repair moved the code into proper theme assets, created a
dedicated `page.lqk-portal` template, restored a clean default page template,
and fixed the JS errors. The repaired theme was verified end-to-end headlessly:
gate → PIN unlock → live roster (26 students) → student history panel → lesson
sheet with full surah/juz picker.
