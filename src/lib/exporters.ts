import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import type { Reference, Segment, Transcript } from "@prisma/client";

export type FullTranscript = Transcript & { segments: Segment[]; references: Reference[] };

function fmtTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function toMarkdown(t: FullTranscript): string {
  const lines: string[] = [`# ${t.title}`, ""];
  if (t.summary) lines.push("## Summary", "", t.summary, "");
  if (t.references.length > 0) {
    lines.push("## Detected References", "");
    for (const r of t.references) {
      lines.push(`- **${r.citation}** (${r.type}, confidence ${Math.round(r.confidence * 100)}%)`);
      if (r.arabicText) lines.push(`  > ${r.arabicText}`);
      if (r.translation) lines.push(`  > ${r.translation}`);
    }
    lines.push("");
  }
  lines.push("## Transcript", "");
  for (const s of t.segments) {
    const speaker = s.speaker ? `**${s.speaker}:** ` : "";
    lines.push(`\`[${fmtTime(s.startMs)}]\` ${speaker}${s.text}`, "");
  }
  return lines.join("\n");
}

export function toPlainText(t: FullTranscript): string {
  const lines: string[] = [t.title, "=".repeat(t.title.length), ""];
  if (t.summary) lines.push("SUMMARY", t.summary, "");
  if (t.references.length > 0) {
    lines.push("DETECTED REFERENCES");
    for (const r of t.references) lines.push(`- ${r.citation}`);
    lines.push("");
  }
  lines.push("TRANSCRIPT", "");
  for (const s of t.segments) {
    const speaker = s.speaker ? `${s.speaker}: ` : "";
    lines.push(`[${fmtTime(s.startMs)}] ${speaker}${s.text}`);
  }
  return lines.join("\n");
}

export async function toDocx(t: FullTranscript): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({ text: t.title, heading: HeadingLevel.TITLE }),
  ];
  if (t.summary) {
    children.push(new Paragraph({ text: "Summary", heading: HeadingLevel.HEADING_1 }));
    for (const line of t.summary.split("\n")) {
      children.push(new Paragraph({ text: line }));
    }
  }
  if (t.references.length > 0) {
    children.push(new Paragraph({ text: "Detected References", heading: HeadingLevel.HEADING_1 }));
    for (const r of t.references) {
      children.push(
        new Paragraph({ children: [new TextRun({ text: r.citation, bold: true })] })
      );
      if (r.arabicText) {
        children.push(
          new Paragraph({
            bidirectional: true,
            children: [new TextRun({ text: r.arabicText, size: 28 })],
          })
        );
      }
      if (r.translation) children.push(new Paragraph({ text: r.translation, style: "IntenseQuote" }));
    }
  }
  children.push(new Paragraph({ text: "Transcript", heading: HeadingLevel.HEADING_1 }));
  for (const s of t.segments) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: `[${fmtTime(s.startMs)}] `, color: "888888" }),
          ...(s.speaker ? [new TextRun({ text: `${s.speaker}: `, bold: true })] : []),
          new TextRun({ text: s.text }),
        ],
      })
    );
  }
  const doc = new Document({ sections: [{ children }] });
  return Packer.toBuffer(doc);
}
