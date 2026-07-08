import type { Metadata } from "next";
import "./globals.css";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Majalis Note";

export const metadata: Metadata = {
  title: `${appName} — Turn Lectures Into Smart Notes`,
  description:
    "AI transcription for Islamic lectures: every Quranic verse and Hadith detected and cited, ready to share in minutes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
