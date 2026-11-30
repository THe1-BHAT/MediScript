export type AiProviderMode = "mock" | "live";

export function getAiProviderMode(): AiProviderMode {
  const raw = process.env.AI_PROVIDER_MODE?.trim().toLowerCase();
  if (raw === "live" && process.env.OPENAI_API_KEY) {
    return "live";
  }
  return "mock";
}

export async function callOpenAiJson<T>(params: {
  systemPrompt: string;
  userPrompt: string;
}): Promise<T> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured for live AI mode.");
  }

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: params.systemPrompt },
        { role: "user", content: params.userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${body}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Empty response from OpenAI API.");
  }
  return JSON.parse(content) as T;
}
