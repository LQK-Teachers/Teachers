"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function UploadPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"file" | "link">("file");
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [speakerName, setSpeakerName] = useState("");
  const [series, setSeries] = useState("");
  const [institution, setInstitution] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData();
    if (mode === "file" && file) form.append("file", file);
    if (mode === "link") form.append("sourceUrl", sourceUrl);
    form.append("title", title);
    form.append("topic", topic);
    form.append("speakerName", speakerName);
    form.append("series", series);
    form.append("institution", institution);

    const res = await fetch("/api/transcripts", { method: "POST", body: form });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Upload failed");
    router.push("/dashboard");
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold">New transcription</h1>
      <p className="mt-1 text-sm text-slate-500">
        Upload a recording or paste a link. Processing time is deducted from your
        credit — you only pay for what is processed.
      </p>

      <div className="mt-6 flex gap-2">
        {(["file", "link"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              mode === m ? "bg-brand-600 text-white" : "border border-slate-300"
            }`}
          >
            {m === "file" ? "Upload file" : "Paste link"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4">
        {mode === "file" ? (
          <input
            type="file"
            accept="audio/*,video/*"
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        ) : (
          <input
            type="url"
            required
            placeholder="https://youtube.com/watch?v=… or direct audio URL"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        )}
        <input
          placeholder="Title (optional — defaults to file name)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <div className="grid grid-cols-2 gap-3">
          <input
            placeholder="Topic (e.g. Aqeedah)"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Ustadz / speaker"
            value={speakerName}
            onChange={(e) => setSpeakerName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Series / course"
            value={series}
            onChange={(e) => setSeries(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Masjid / institution"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          disabled={busy || (mode === "file" && !file)}
          className="w-full rounded-lg bg-brand-600 py-2.5 font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {busy ? "Uploading…" : "Start transcription"}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </div>
  );
}
