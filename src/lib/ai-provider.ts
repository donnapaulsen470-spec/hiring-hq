export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type CallOptions = {
  model?: string;
  temperature?: number;
  maxTokens?: number;
};

export type FallbackOptions = {
  primaryCall: () => Promise<string>;
  fallbackCall: () => Promise<string>;
};

export function getDefaultProvider(): "moonshot" | "openai" {
  const provider = process.env.AI_PROVIDER;
  if (provider === "openai") return "openai";
  return "moonshot";
}

export async function callKimi(messages: ChatMessage[], options: CallOptions = {}): Promise<string> {
  const apiKey = process.env.MOONSHOT_API_KEY;
  if (!apiKey) {
    throw new Error("MOONSHOT_API_KEY is missing");
  }

  const baseUrl = process.env.MOONSHOT_BASE_URL || "https://api.moonshot.ai/v1";
  const model = options.model ?? process.env.MOONSHOT_MODEL ?? "moonshot-v1-8k";
  const temperature = options.temperature ?? 0.2;

  const body: Record<string, unknown> = {
    model,
    temperature,
    messages,
  };

  if (options.maxTokens !== undefined) {
    body.max_tokens = options.maxTokens;
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Moonshot request failed: ${response.status} ${text}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  return payload.choices?.[0]?.message?.content ?? "";
}

export async function callOpenAI(
  messages: ChatMessage[],
  options: CallOptions = {},
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is missing");
  }

  const model = options.model ?? process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  const temperature = options.temperature ?? 0.2;

  const body: Record<string, unknown> = {
    model,
    temperature,
    messages,
  };

  if (options.maxTokens !== undefined) {
    body.max_tokens = options.maxTokens;
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenAI request failed: ${response.status} ${text}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  return payload.choices?.[0]?.message?.content ?? "";
}

export async function callWithFallback(options: FallbackOptions): Promise<string> {
  try {
    return await options.primaryCall();
  } catch (primaryError) {
    console.error("Primary AI provider failed, trying fallback:", primaryError);
    return await options.fallbackCall();
  }
}

export async function callDefaultWithFallback(
  messages: ChatMessage[],
  options: CallOptions = {},
): Promise<string> {
  const provider = getDefaultProvider();

  if (provider === "moonshot") {
    return callWithFallback({
      primaryCall: () => callKimi(messages, options),
      fallbackCall: () => callOpenAI(messages, options),
    });
  }

  return callWithFallback({
    primaryCall: () => callOpenAI(messages, options),
    fallbackCall: () => callKimi(messages, options),
  });
}

export function extractJsonFromResponse(content: string): string {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start >= 0 && end >= 0) {
    return content.slice(start, end + 1);
  }
  return content;
}
