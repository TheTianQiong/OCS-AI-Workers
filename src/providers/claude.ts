// ============================================================
// Claude (Anthropic) 提供商
// ============================================================

import type { AIMessage, ProviderConfig } from "../types";

export async function chat(
  config: ProviderConfig,
  messages: AIMessage[]
): Promise<string> {
  const { apiKey, baseUrl, model, temperature, maxTokens } = config;

  if (!apiKey) {
    throw new Error("Claude 未配置 API Key");
  }

  const url = `${baseUrl.replace(/\/$/, "")}/messages`;

  // 分离 system 消息
  const systemMessage =
    messages.find((m) => m.role === "system")?.content || "";
  const otherMessages = messages.filter((m) => m.role !== "system");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens || 1024,
      temperature: temperature ?? 0.1,
      system: systemMessage,
      messages: otherMessages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Claude 接口错误 (${res.status}): ${text}`);
  }

  const data = (await res.json()) as {
    content?: Array<{ text?: string }> | { text?: string };
  };

  if (Array.isArray(data.content)) {
    return data.content.map((c) => c.text).join("").trim();
  }

  return (data.content as { text?: string })?.text?.trim() ?? "";
}
