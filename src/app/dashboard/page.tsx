"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

interface Item {
  id: string;
  title: string;
  status: string;
  source: string;
  durationSec: number;
  language?: string | null;
  topic?: string | null;
  speakerName?: string | null;
  createdAt: string;
  error?: string | null;
}

const statusBadge: Record<string, string> = {
  queued: "bg-slate-100 text-slate-600",
  processing: "bg-amber-100 text-amber-700",
  detecting_references: "bg-blue-100 text-blue-700",
  done: "bg-brand-100 text-brand-800",
  error: "bg-red-100 text-red-700",
};

export default function LibraryPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [query, setQuery] = useState("");

  async function load() {
    const res = await fetch("/api/transcripts");
    if (res.ok) {
      const data = await res.json();
      setItems(data.transcripts);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 5000); // poll while jobs are processing
    return () => clearInterval(t);
  }, []);

  const filtered = useMemo(() => {
    if (!items) return null;
    const q = query.toLowerCase();
    return items.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        (i.topic ?? "").toLowerCase().includes(q) ||
        (i.speakerName ?? "").toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Your Library</h1>
        <div className="flex gap-3">
          <input
            placeholder="Search title, topic, ustadz…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <Link
            href="/dashboard/upload"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + New transcription
          </Link>
        </div>
      </div>

      {filtered === null ? (
        <p className="mt-10 text-slate-500">Loading…</p>
      ) : filtered.length === 0 ? (
        <div className="mt-16 rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <p className="text-lg font-medium">Start building your knowledge library</p>
          <p className="mt-1 text-sm text-slate-500">
            Upload a lecture recording or start a live session — every transcript
            is saved here, organised and searchable.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/dashboard/upload"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white"
            >
              Upload recording
            </Link>
            <Link
              href="/dashboard/live"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium"
            >
              Live transcription
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {filtered.map((item) => (
            <Link
              key={item.id}
              href={`/dashboard/transcripts/${item.id}`}
              className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-300"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {new Date(item.createdAt).toLocaleString()} · {item.source}
                    {item.speakerName ? ` · ${item.speakerName}` : ""}
                    {item.topic ? ` · ${item.topic}` : ""}
                    {item.durationSec > 0
                      ? ` · ${Math.round(item.durationSec / 60)} min`
                      : ""}
                  </p>
                  {item.error && (
                    <p className="mt-1 text-xs text-red-600">{item.error}</p>
                  )}
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${statusBadge[item.status] ?? ""}`}
                >
                  {item.status.replace("_", " ")}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
