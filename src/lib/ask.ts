// "Ask Reference" — AI answers grounded in curated Islamic scholarly sources.
// With ASK_WEB_SEARCH=true, Claude's server-side web_search tool is enabled and
// restricted to the curated domains, mirroring MajelisNote's sourced answers.

export interface AskResult {
  answer: string;
  usedWebSearch: boolean;
}

export async function askReference(question: string): Promise<AskResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return {
      answer:
        "Ask Reference is not configured yet. Add ANTHROPIC_API_KEY to your .env to enable it.",
      usedWebSearch: false,
    };
  }

  const curated = (process.env.CURATED_SOURCES ?? "sunnah.com,quran.com,islamqa.info")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const useSearch = process.env.ASK_WEB_SEARCH === "true";

  const system = `You are an Islamic knowledge reference assistant. Answer questions by citing Quran, authentic Hadith, and reputable scholarly sources (${curated.join(
    ", "
  )}). Rules:
- Always give the citation for every claim (surah:ayah, hadith collection + number, or source URL).
- Quote the relevant Arabic where helpful, with translation.
- If scholars differ, present the main positions neutrally.
- If you are not confident, say so plainly.
- End every answer with: "⚠️ AI-generated — verify with a qualified scholar before acting on it."
Answer in the language of the question.`;

  const body: Record<string, unknown> = {
    model: process.env.CLAUDE_MODEL ?? "claude-sonnet-5",
    max_tokens: 2048,
    system,
    messages: [{ role: "user", content: question }],
  };
  if (useSearch) {
    body.tools = [
      {
        type: "web_search_20250305",
        name: "web_search",
        allowed_domains: curated,
        max_uses: 5,
      },
    ];
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Anthropic API error ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as { content: { type: string; text?: string }[] };
  const answer = data.content
    .filter((c) => c.type === "text" && c.text)
    .map((c) => c.text)
    .join("\n");
  return { answer, usedWebSearch: useSearch };
}
