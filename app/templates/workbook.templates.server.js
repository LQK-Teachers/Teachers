/**
 * HTML/CSS templates for the workbooks. Each function returns a complete HTML
 * document string that Puppeteer renders to PDF (A4). Images are embedded as
 * base64 data URIs so there are no external network fetches during PDF render.
 *
 * Keep everything inline (no external CSS/fonts/images) for deterministic,
 * offline-safe rendering inside the Cloud Run container.
 */

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Customers type free-text colors ("metallic blue", "teal", "sky"), which are not
 * all valid CSS. Map to a safe CSS color for styling; the RAW text is still used in
 * the AI story/image prompts. Prevents an invalid gradient from silently blanking
 * the page background.
 */
export function cssColor(raw = "") {
  const s = String(raw).trim().toLowerCase();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) return s;
  const NAMED = new Set(["red","blue","green","teal","purple","orange","pink","yellow","brown","black","navy","gold","silver","gray","grey","cyan","magenta","maroon","olive","lime","indigo","violet","turquoise","coral","salmon","crimson"]);
  if (NAMED.has(s)) return s;
  const KW = [
    [/blue|navy|sky|azure|cobalt/, "#2f5bd7"],
    [/red|crimson|ruby|scarlet/, "#e03131"],
    [/green|emerald|mint|forest/, "#2f9e44"],
    [/purple|violet|lilac|lavender/, "#7048e8"],
    [/pink|rose|magenta/, "#e64980"],
    [/orange|amber|tangerine/, "#f76707"],
    [/yellow|gold/, "#f0a800"],
    [/teal|turquoise|cyan|aqua/, "#0c8599"],
    [/brown|bronze|copper|tan/, "#8a5a2b"],
    [/gray|grey|silver|metallic/, "#5c6b80"],
  ];
  for (const [re, hex] of KW) if (re.test(s)) return hex;
  return "#3b5bdb";
}

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  @page { size: A4; margin: 0; }
  body { font-family: 'Comic Sans MS', 'Trebuchet MS', sans-serif; color: #2b2b40; }
  .page {
    width: 210mm; height: 297mm; position: relative;
    page-break-after: always; overflow: hidden; padding: 18mm 16mm;
    display: flex; flex-direction: column;
  }
  .page:last-child { page-break-after: auto; }
  h1 { font-size: 34px; line-height: 1.15; }
  h2 { font-size: 24px; margin-bottom: 14px; }
  p  { font-size: 17px; line-height: 1.6; }
  .center { text-align: center; }
  .grow { flex: 1; }
  .footer { position: absolute; bottom: 10mm; left: 0; right: 0; text-align: center;
            font-size: 12px; color: #9a9ab0; }
  .cover { align-items: center; justify-content: center; text-align: center; color: #fff; }
  .badge { display: inline-block; padding: 6px 16px; border-radius: 999px;
           background: rgba(255,255,255,.25); font-size: 14px; letter-spacing: 1px; }
`;

function coverPage({ childName, subtitle, accent, imageDataUri }) {
  const bg = imageDataUri
    ? `background: linear-gradient(rgba(20,20,60,.35), rgba(20,20,60,.55)), url('${imageDataUri}') center/cover no-repeat;`
    : `background: linear-gradient(135deg, ${accent}, #1f2a5a);`;
  return `
  <section class="page cover" style="${bg}">
    <div class="badge">LITTLE QURAN KIDS</div>
    <div class="grow" style="display:flex;flex-direction:column;justify-content:center;">
      <h1 style="font-size:46px;text-shadow:0 2px 10px rgba(0,0,0,.4);">${escapeHtml(childName)}'s<br/>Learning Workbook</h1>
      <p style="margin-top:16px;font-size:20px;color:#f4f4ff;">${escapeHtml(subtitle)}</p>
    </div>
    <div class="footer" style="color:#eaeaff;">Made with love · littlequrankids.sg</div>
  </section>`;
}

/**
 * BASIC tier: no AI. Pre-designed template, only the child's name is injected.
 */
export function renderBasicWorkbook({ childName, favoriteColor }) {
  const accent = favoriteColor?.trim() ? cssColor(favoriteColor) : "#4a6cf7";
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head>
<body>
  ${coverPage({ childName, subtitle: "Arabic & Quran Basics", accent })}

  <section class="page">
    <h2 style="color:${escapeHtml(accent)}">Assalamu Alaikum, ${escapeHtml(childName)}! 🌙</h2>
    <p>Welcome to your very own learning workbook. Every page is made just for you.
       Let's learn our Arabic letters and beautiful words from the Quran together!</p>
    <div class="grow" style="margin-top:20px;border:3px dashed ${escapeHtml(accent)};border-radius:16px;padding:20px;">
      <h2 style="color:${escapeHtml(accent)}">Trace the letter: Alif ( ا )</h2>
      <p style="font-size:120px;text-align:center;color:#dcdce8;letter-spacing:20px;">ا ا ا ا</p>
      <p class="center">Trace each Alif with your favorite ${escapeHtml(accent)} crayon!</p>
    </div>
    <div class="footer">${escapeHtml(childName)}'s Workbook · Page 2</div>
  </section>

  <section class="page">
    <h2 style="color:${escapeHtml(accent)}">Count &amp; Learn with ${escapeHtml(childName)}</h2>
    <p>How many stars can you count? Write the number in the box.</p>
    <p style="font-size:60px;text-align:center;margin:24px 0;">⭐⭐⭐ &nbsp; ⭐⭐⭐⭐⭐</p>
    <div class="center" style="display:flex;gap:30px;justify-content:center;">
      <div style="width:80px;height:80px;border:3px solid ${escapeHtml(accent)};border-radius:12px;"></div>
      <div style="width:80px;height:80px;border:3px solid ${escapeHtml(accent)};border-radius:12px;"></div>
    </div>
    <div class="grow"></div>
    <p class="center" style="font-size:22px;">Great job, ${escapeHtml(childName)}! Keep going! 🎉</p>
    <div class="footer">${escapeHtml(childName)}'s Workbook · Page 3</div>
  </section>
</body></html>`;
}

/**
 * PREMIUM tier: AI story, AI math problems, AI cover + AI coloring page.
 * `assets` carries the generated data URIs and text.
 */
export function renderPremiumWorkbook({
  childName,
  age,
  favoriteColor,
  favoriteTheme,
  story = [],
  mathProblems = [],
  funFact = "",
  coverImageDataUri,
  coloringImageDataUri,
}) {
  const accent = favoriteColor?.trim() ? cssColor(favoriteColor) : "#7a3cf7";
  const storyHtml = story
    .map((p) => `<p style="margin-bottom:14px;">${escapeHtml(p)}</p>`)
    .join("");
  const mathHtml = mathProblems
    .map(
      (m, i) => `
      <div style="margin:14px 0;padding:14px 18px;border-radius:12px;background:#f4f4fb;">
        <p><b style="color:${escapeHtml(accent)}">Q${i + 1}.</b> ${escapeHtml(m.question)}</p>
        <p style="margin-top:8px;">Answer: <span style="display:inline-block;min-width:120px;border-bottom:2px dotted #b9b9cf;">&nbsp;</span></p>
      </div>`,
    )
    .join("");

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head>
<body>
  ${coverPage({
    childName,
    subtitle: `A ${escapeHtml(favoriteTheme)} Adventure`,
    accent,
    imageDataUri: coverImageDataUri,
  })}

  <section class="page">
    <h2 style="color:${escapeHtml(accent)}">${escapeHtml(childName)}'s Special Story ✨</h2>
    ${storyHtml || `<p>Once upon a time, ${escapeHtml(childName)} went on a wonderful ${escapeHtml(favoriteTheme)} adventure...</p>`}
    ${funFact ? `<div style="margin-top:20px;padding:16px;border-left:6px solid ${escapeHtml(accent)};background:#f8f8ff;">
        <b style="color:${escapeHtml(accent)}">Did you know?</b> ${escapeHtml(funFact)}</div>` : ""}
    <div class="footer">${escapeHtml(childName)}'s Workbook · The Story</div>
  </section>

  <section class="page">
    <h2 style="color:${escapeHtml(accent)}">Math Fun for ${escapeHtml(childName)} 🔢</h2>
    <p>Themed math problems just for you — take your time and have fun!</p>
    <div style="margin-top:12px;">${mathHtml}</div>
    <div class="footer">${escapeHtml(childName)}'s Workbook · Math</div>
  </section>

  <section class="page">
    <h2 style="color:${escapeHtml(accent)}">Coloring Page 🎨</h2>
    <p>Color this ${escapeHtml(favoriteTheme)} picture with your favorite colors!</p>
    <div class="grow center" style="display:flex;align-items:center;justify-content:center;margin-top:12px;">
      ${
        coloringImageDataUri
          ? `<img src="${coloringImageDataUri}" style="max-width:100%;max-height:190mm;border:2px solid #eee;border-radius:12px;" />`
          : `<div style="width:100%;height:180mm;border:3px dashed ${escapeHtml(accent)};border-radius:16px;display:flex;align-items:center;justify-content:center;color:#bbb;">Coloring page</div>`
      }
    </div>
    <div class="footer">${escapeHtml(childName)}'s Workbook · Color Me!</div>
  </section>
</body></html>`;
}
