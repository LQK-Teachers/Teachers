import { readFile } from "fs/promises";
import path from "path";

export interface TranscribedSegment {
  startMs: number;
  endMs: number;
  text: string;
  speaker?: string;
}

export interface TranscriptionResult {
  segments: TranscribedSegment[];
  language?: string;
  durationSec: number;
}

// Pluggable provider: OpenAI Whisper when OPENAI_API_KEY is set, otherwise a
// mock provider so the whole flow (upload → library → viewer → export) can be
// exercised without any API keys. Swap in Deepgram/AssemblyAI here for
// realtime + speaker diarization (see BLUEPRINT.md).
export async function transcribeFile(filePath: string): Promise<TranscriptionResult> {
  if (process.env.OPENAI_API_KEY) {
    return whisperTranscribe(filePath);
  }
  return mockTranscribe(filePath);
}

async function whisperTranscribe(filePath: string): Promise<TranscriptionResult> {
  const buf = await readFile(filePath);
  const form = new FormData();
  form.append("file", new Blob([buf]), path.basename(filePath));
  form.append("model", process.env.WHISPER_MODEL ?? "whisper-1");
  form.append("response_format", "verbose_json");

  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Whisper API error ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as {
    language?: string;
    duration?: number;
    segments?: { start: number; end: number; text: string }[];
    text?: string;
  };

  const segments: TranscribedSegment[] = (data.segments ?? []).map((s) => ({
    startMs: Math.round(s.start * 1000),
    endMs: Math.round(s.end * 1000),
    text: s.text.trim(),
  }));
  if (segments.length === 0 && data.text) {
    segments.push({ startMs: 0, endMs: Math.round((data.duration ?? 0) * 1000), text: data.text });
  }
  return {
    segments,
    language: data.language,
    durationSec: Math.round(data.duration ?? segments.at(-1)?.endMs ?? 0) || 60,
  };
}

async function mockTranscribe(_filePath: string): Promise<TranscriptionResult> {
  const lines = [
    "Bismillahirrahmanirrahim. Alhamdulillah, we begin today's lesson on the virtue of seeking knowledge.",
    "Allah says in the Quran, in Surah Al-Mujadila verse 11, that Allah raises those who believe and those who were given knowledge by degrees.",
    "And the Prophet, peace be upon him, said: whoever travels a path seeking knowledge, Allah makes easy for him a path to Paradise. This is reported by Muslim.",
    "So my dear brothers and sisters, make a habit of recording, reviewing, and sharing what you learn in the majlis.",
    "[This is a MOCK transcript — set OPENAI_API_KEY in .env to enable real Whisper transcription.]",
  ];
  return {
    segments: lines.map((text, i) => ({
      startMs: i * 15000,
      endMs: (i + 1) * 15000,
      text,
      speaker: "Speaker 1",
    })),
    language: "en",
    durationSec: lines.length * 15,
  };
}
