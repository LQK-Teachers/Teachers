import prisma from "../db.server";
import {
  generateStoryAndMath,
  generateCoverImage,
  generateColoringPage,
} from "./ai.google.server";
import {
  renderBasicWorkbook,
  renderPremiumWorkbook,
} from "../templates/workbook.templates.server";
import { htmlToPdfBuffer } from "./pdf.server";
import { uploadPdfToDrive } from "./drive.server";
import { logOrderToSheet } from "./sheets.server";
import { sendWorkbookEmail } from "./mail.server";

function safeFileName(childName, orderName, tier) {
  const clean = (s) => String(s).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  return `${clean(childName)}-${clean(orderName)}-${tier}-workbook.pdf`;
}

/**
 * The engine. Given a job's details, produce the PDF, store it in Drive, email
 * the link, and log to Sheets. Updates the OrderJob row's status throughout.
 *
 * Designed to be idempotent-friendly: the caller creates the OrderJob first
 * (unique on shop+orderId), so a re-delivered webhook won't double-generate.
 *
 * @param {object} job  an OrderJob row (already persisted, status PENDING)
 */
export async function runGenerationJob(job) {
  await prisma.orderJob.update({
    where: { id: job.id },
    data: { status: "GENERATING" },
  });

  try {
    let html;

    if (job.tier === "PREMIUM") {
      // ---- Premium: AI text + AI images, run concurrently to cut latency. ----
      const [content, coverImageDataUri, coloringImageDataUri] = await Promise.all([
        generateStoryAndMath({
          childName: job.childName,
          age: job.childAge,
          theme: job.favoriteTheme,
        }),
        generateCoverImage({
          childName: job.childName,
          theme: job.favoriteTheme,
          favoriteColor: job.favoriteColor,
        }),
        generateColoringPage({ theme: job.favoriteTheme }),
      ]);

      html = renderPremiumWorkbook({
        childName: job.childName,
        age: job.childAge,
        favoriteColor: job.favoriteColor,
        favoriteTheme: job.favoriteTheme,
        story: content.story,
        mathProblems: content.mathProblems,
        funFact: content.funFact,
        coverImageDataUri,
        coloringImageDataUri,
      });
    } else {
      // ---- Basic: pure template, name injected, no AI calls. ----
      html = renderBasicWorkbook({
        childName: job.childName,
        favoriteColor: job.favoriteColor,
      });
    }

    const pdfBuffer = await htmlToPdfBuffer(html);

    const { fileId, link } = await uploadPdfToDrive({
      buffer: pdfBuffer,
      fileName: safeFileName(job.childName, job.orderName, job.tier),
    });

    await sendWorkbookEmail({
      to: job.customerEmail,
      childName: job.childName,
      driveLink: link,
    });

    const updated = await prisma.orderJob.update({
      where: { id: job.id },
      data: { status: "DELIVERED", driveFileId: fileId, driveLink: link, errorMessage: null },
    });

    await logOrderToSheet(rowFrom(updated));
    console.log(`[generation] DELIVERED order ${job.orderName} (${job.tier}) -> ${link}`);
    return updated;
  } catch (err) {
    const message = err?.message || String(err);
    console.error(`[generation] FAILED order ${job.orderName}:`, message);
    const failed = await prisma.orderJob.update({
      where: { id: job.id },
      data: { status: "FAILED", errorMessage: message.slice(0, 900) },
    });
    // Still log the failure to the sheet so the owner sees it.
    try {
      await logOrderToSheet(rowFrom(failed));
    } catch (_) {
      /* sheet logging is best-effort */
    }
    throw err;
  }
}

function rowFrom(job) {
  return {
    timestamp: job.updatedAt?.toISOString?.() || new Date().toISOString(),
    orderName: job.orderName,
    customerEmail: job.customerEmail,
    childName: job.childName,
    childAge: job.childAge,
    favoriteColor: job.favoriteColor,
    favoriteTheme: job.favoriteTheme,
    tier: job.tier,
    status: job.status,
    driveLink: job.driveLink,
    errorMessage: job.errorMessage,
  };
}
