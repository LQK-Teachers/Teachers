"use client";

import { useState } from "react";

interface Turn {
  role: "user" | "assistant";
  text: string;
}

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setQuestion("");
    setTurns((t) => [...t, { role: "user", text: q }]);
    setBusy(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      setTurns((t) => [
        ...t,
        { role: "assistant", text: res.ok ? data.answer : (data.error ?? "Something went wrong") },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">Ask Reference</h1>
      <p className="mt-1 text-sm text-slate-500">
        Ask a question and get an AI answer cited from curated Islamic scholarly
        sources. Always verify with a qualified scholar.
      </p>

      <div className="mt-6 space-y-4">
        {turns.map((t, i) => (
          <div
            key={i}
            className={`whitespace-pre-wrap rounded-2xl p-4 text-sm ${
              t.role === "user"
                ? "ml-12 bg-brand-600 text-white"
                : "mr-6 border border-slate-200 bg-white"
            }`}
          >
            {t.text}
          </div>
        ))}
        {busy && <p className="text-sm text-slate-400">Searching sources…</p>}
      </div>

      <form onSubmit={ask} className="mt-6 flex gap-3">
        <input
          placeholder="e.g. What is the ruling on combining prayers while travelling?"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          disabled={busy}
          className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          Ask
        </button>
      </form>
    </div>
  );
}
