"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface LiveSegment {
  startMs: number;
  endMs: number;
  text: string;
  speaker?: string;
}

// Live transcription using the browser's built-in speech recognition
// (Chrome/Edge). Free and instant; for production-grade mixed-language
// realtime with diarization, swap in a Deepgram/AssemblyAI WebSocket —
// see BLUEPRINT.md § Live transcription.
const LANGS = [
  ["id-ID", "Indonesian"],
  ["en-US", "English"],
  ["ar-SA", "Arabic"],
] as const;

export default function LivePage() {
  const router = useRouter();
  const [supported, setSupported] = useState(true);
  const [running, setRunning] = useState(false);
  const [lang, setLang] = useState("id-ID");
  const [speaker, setSpeaker] = useState("Ustadz");
  const [interim, setInterim] = useState("");
  const [segments, setSegments] = useState<LiveSegment[]>([]);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const recognitionRef = useRef<any>(null);
  const startedAtRef = useRef<number>(0);
  const speakerRef = useRef(speaker);
  speakerRef.current = speaker;

  useEffect(() => {
    const SR =
      (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) setSupported(false);
  }, []);

  function start() {
    const SR =
      (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    startedAtRef.current = startedAtRef.current || Date.now();

    rec.onresult = (event: any) => {
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript.trim();
        if (!text) continue;
        if (result.isFinal) {
          const now = Date.now() - startedAtRef.current;
          setSegments((prev) => [
            ...prev,
            {
              startMs: prev.at(-1)?.endMs ?? Math.max(0, now - 5000),
              endMs: now,
              text,
              speaker: speakerRef.current,
            },
          ]);
        } else {
          interimText += text + " ";
        }
      }
      setInterim(interimText);
    };
    rec.onend = () => {
      // Auto-restart: the browser stops recognition after silence.
      if (recognitionRef.current === rec) rec.start();
    };
    recognitionRef.current = rec;
    rec.start();
    setRunning(true);
  }

  function stop() {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    rec?.stop();
    setRunning(false);
    setInterim("");
  }

  async function save() {
    if (segments.length === 0) return;
    setSaving(true);
    const res = await fetch("/api/live/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title || `Live session ${new Date().toLocaleDateString()}`,
        segments,
      }),
    });
    setSaving(false);
    if (res.ok) {
      const data = await res.json();
      router.push(`/dashboard/transcripts/${data.id}`);
    }
  }

  if (!supported) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-8">
        <h1 className="text-xl font-bold">Live transcription</h1>
        <p className="mt-2 text-sm text-amber-800">
          Your browser does not support built-in speech recognition. Use Chrome or
          Edge, or upload a recording instead.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">Live transcription</h1>
      <p className="mt-1 text-sm text-slate-500">
        Press start and the text appears as you speak — the transcript is ready
        the moment the session ends.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          disabled={running}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {LANGS.map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={speaker}
          onChange={(e) => setSpeaker(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option>Ustadz</option>
          <option>Jamaah</option>
          <option>Moderator</option>
        </select>
        {!running ? (
          <button
            onClick={start}
            className="rounded-lg bg-brand-600 px-5 py-2 font-medium text-white hover:bg-brand-700"
          >
            ● Start
          </button>
        ) : (
          <button
            onClick={stop}
            className="rounded-lg bg-red-600 px-5 py-2 font-medium text-white hover:bg-red-700"
          >
            ■ Stop
          </button>
        )}
        {running && (
          <span className="flex items-center gap-2 text-sm text-brand-700">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            Listening ({lang})
          </span>
        )}
      </div>

      <div className="mt-6 min-h-64 space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
        {segments.length === 0 && !interim && (
          <p className="text-sm text-slate-400">Transcript will appear here…</p>
        )}
        {segments.map((s, i) => (
          <p key={i} className="text-sm">
            <span className="mr-2 text-xs text-slate-400">
              {new Date(s.endMs).toISOString().slice(14, 19)}
            </span>
            <span className="font-semibold text-brand-800">{s.speaker}: </span>
            {s.text}
          </p>
        ))}
        {interim && <p className="text-sm italic text-slate-400">{interim}</p>}
      </div>

      <div className="mt-4 flex gap-3">
        <input
          placeholder="Session title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          onClick={save}
          disabled={saving || running || segments.length === 0}
          className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save to library"}
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Saving runs verse & hadith detection automatically. Speaker labels are
        kept. Switch the speaker selector as different people talk.
      </p>
    </div>
  );
}
