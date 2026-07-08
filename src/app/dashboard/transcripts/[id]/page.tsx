"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

interface Segment {
  id: string;
  startMs: number;
  endMs: number;
  speaker?: string | null;
  text: string;
}
interface Ref {
  id: string;
  type: string;
  citation: string;
  quotedText: string;
  arabicText?: string | null;
  translation?: string | null;
  confidence: number;
}
interface Transcript {
  id: string;
  title: string;
  status: string;
  summary?: string | null;
  language?: string | null;
  durationSec: number;
  segments: Segment[];
  references: Ref[];
}

function fmt(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export default function TranscriptPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [t, setT] = useState<Transcript | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    async function load() {
      const res = await fetch(`/api/transcripts/${id}`);
      if (!res.ok) return setNotFound(true);
      const data = await res.json();
      setT(data.transcript);
      if (["done", "error"].includes(data.transcript.status) && timer) {
        clearInterval(timer);
      }
    }
    load();
    timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  }, [id]);

  if (notFound) return <p className="text-slate-500">Transcript not found.</p>;
  if (!t) return <p className="text-slate-500">Loading…</p>;

  const processing = !["done", "error"].includes(t.status);

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{t.title}</h1>
          <div className="flex gap-2 text-sm">
            {["md", "txt", "docx"].map((f) => (
              <a
                key={f}
                href={`/api/transcripts/${t.id}/export?format=${f}`}
                className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-100"
              >
                {f.toUpperCase()}
              </a>
            ))}
            <button
              onClick={() => window.print()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-100"
            >
              PDF
            </button>
            <button
              onClick={async () => {
                if (!confirm("Delete this transcript?")) return;
                await fetch(`/api/transcripts/${t.id}`, { method: "DELETE" });
                router.push("/dashboard");
              }}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-red-600 hover:bg-red-50"
            >
              Delete
            </button>
          </div>
        </div>

        {processing && (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-700">
            Status: {t.status.replace("_", " ")}… this page refreshes automatically.
          </p>
        )}

        {t.summary && (
          <div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50 p-5">
            <h2 className="font-semibold text-brand-900">Summary</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-brand-950">{t.summary}</p>
          </div>
        )}

        <div className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
          {t.segments.length === 0 ? (
            <p className="text-sm text-slate-400">No segments yet.</p>
          ) : (
            t.segments.map((s) => (
              <p key={s.id} className="text-sm leading-relaxed">
                <span className="mr-2 font-mono text-xs text-slate-400">
                  [{fmt(s.startMs)}]
                </span>
                {s.speaker && (
                  <span className="font-semibold text-brand-800">{s.speaker}: </span>
                )}
                {s.text}
              </p>
            ))
          )}
        </div>
      </div>

      <aside>
        <h2 className="font-semibold">Detected references</h2>
        <p className="mt-1 text-xs text-slate-500">
          AI-detected — always verify before sharing.
        </p>
        <div className="mt-4 space-y-3">
          {t.references.length === 0 ? (
            <p className="text-sm text-slate-400">
              {processing ? "Detection in progress…" : "No references detected."}
            </p>
          ) : (
            t.references.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-brand-800">{r.citation}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      r.type === "quran"
                        ? "bg-brand-100 text-brand-800"
                        : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {r.type}
                  </span>
                </div>
                {r.arabicText && (
                  <p className="arabic mt-2 text-lg">{r.arabicText}</p>
                )}
                {r.translation && (
                  <p className="mt-1 text-xs text-slate-600">{r.translation}</p>
                )}
                <p className="mt-2 text-xs italic text-slate-400">
                  “{r.quotedText}” · {Math.round(r.confidence * 100)}% confidence
                </p>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
