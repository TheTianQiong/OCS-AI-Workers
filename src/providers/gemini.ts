// ============================================================
// Google Gemini 提供商
// ============================================================

import type { AIMessage, ProviderConfig } from "../types";

export async function chat(
  config: ProviderConfig,
  messages: AIMessage[]
): Promise<string> {
  const { apiKey, baseUrl, model, temperature } = config;

  if (!apiKey) {
    throw new Error("Gemini 未配置 API Key");
  }

  const url = `${baseUrl.replace(/\/$/, "")}/models/${model}:generateContent?key=${apiKey}`;

  // 转换 messages 格式为 Gemini 的 contents 数组
  const contents: Array<{
    role: string;
    parts: Array<{ text: string }>;
  }> = [];

  for (const msg of messages) {
    if (msg.role === "system") {
      contents.push({
        role: "user",
        parts: [{ text: `[系统指令] ${msg.content}` }],
      });
    } else {
      contents.push({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      });
    }
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents,
      generationConfig: {
        temperature: temperature ?? 0.1,
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini 接口错误 (${res.status}): ${text}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const parts = data.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    return parts.map((p) => p.text).join("").trim();
  }

  return "";
}
