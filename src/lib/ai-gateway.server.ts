/**
 * Minimal Lovable AI Gateway client for the two natural-language features.
 *
 * Calls are streamed (the Responses API requires it) and accumulated
 * server-side, because both callers only need the final text.
 */
const ENDPOINT = "https://ai.gateway.lovable.dev/v1/responses";
const MODEL = "openai/gpt-6-astra";

export interface ResponsesOptions {
  instructions: string;
  input: string;
  /** Strict JSON schema; when omitted the model returns plain prose. */
  schema?: { name: string; schema: Record<string, unknown> };
  signal?: AbortSignal;
}

export async function callResponses(options: ResponsesOptions): Promise<string> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI gateway is not configured");

  const body: Record<string, unknown> = {
    model: MODEL,
    stream: true,
    reasoning: { effort: "low" },
    instructions: options.instructions,
    input: options.input,
  };
  if (options.schema) {
    body["text"] = {
      format: {
        type: "json_schema",
        name: options.schema.name,
        strict: true,
        schema: options.schema.schema,
      },
    };
  }

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify(body),
    ...(options.signal ? { signal: options.signal } : {}),
  });

  if (!res.ok || !res.body) {
    const detail = res.ok ? "no response body" : await res.text().catch(() => res.statusText);
    throw new Error(`AI gateway ${res.status}: ${detail.slice(0, 300)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const event = JSON.parse(payload) as {
          type?: string;
          delta?: string;
          response?: { output_text?: string };
        };
        if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
          text += event.delta;
        } else if (event.type === "response.completed" && !text) {
          text = event.response?.output_text ?? "";
        }
      } catch {
        /* partial frame — the next chunk completes it */
      }
    }
  }

  return text.trim();
}
