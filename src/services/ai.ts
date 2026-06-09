// ============================================================
// AI 调用编排服务
// ============================================================

import type { Env, AIMessage, AIResult, ProviderName } from "../types";
import { getProviderConfig, getDefaultProvider, getSystemPrompt } from "../config";
import { chat as openaiChat } from "../providers/openai";
import { chat as claudeChat } from "../providers/claude";
import { chat as geminiChat } from "../providers/gemini";

/**
 * 获取已启用的 AI 提供商名称
 */
export function getActiveProviderName(env: Env): ProviderName {
  const providerName = getDefaultProvider(env);
  const config = getProviderConfig(env, providerName);

  if (!config.enabled) {
    throw new Error(`AI 提供商 "${providerName}" 未启用`);
  }

  return providerName;
}

/**
 * 调用 AI 接口解题
 */
export async function askAI(
  env: Env,
  title: string,
  options: string,
  type: string
): Promise<AIResult> {
  const providerName = getActiveProviderName(env);
  const providerConfig = getProviderConfig(env, providerName);

  if (!providerConfig.apiKey) {
    throw new Error(
      `AI 提供商 "${providerName}" 未配置 API Key，请在 Cloudflare Secrets 中设置`
    );
  }

  // 构造题目描述
  const typeMap: Record<string, string> = {
    single: "单选题",
    multiple: "多选题",
    judgement: "判断题",
    completion: "填空题",
  };
  const typeText = typeMap[type] || type;

  let userContent = `题目：${title}`;
  if (typeText) userContent += `\n题型：${typeText}`;
  if (options) userContent += `\n选项：\n${options}`;

  const messages: AIMessage[] = [
    { role: "system", content: getSystemPrompt(env) },
    { role: "user", content: userContent },
  ];

  let answer: string;

  switch (providerName) {
    case "openai":
    case "deepseek":
    case "custom":
      answer = await openaiChat(providerConfig, messages);
      break;
    case "claude":
      answer = await claudeChat(providerConfig, messages);
      break;
    case "gemini":
      answer = await geminiChat(providerConfig, messages);
      break;
    default:
      throw new Error(`不支持的 AI 提供商: ${providerName}`);
  }

  return { answer, provider: providerName };
}

/**
 * 获取当前提供商信息（不返回 API Key）
 */
export function getProviderInfo(env: Env) {
  const providerName = getActiveProviderName(env);
  const config = getProviderConfig(env, providerName);

  return {
    provider: providerName,
    model: config.model,
    baseUrl: config.baseUrl,
  };
}
