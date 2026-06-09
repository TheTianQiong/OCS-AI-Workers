// ============================================================
// OCS Workers 配置管理
// ============================================================

import type { Env, ProviderConfig, ProviderName } from "./types";

/**
 * 从环境变量读取 AI 提供商配置
 */
export function getProviderConfig(
  env: Env,
  providerName: ProviderName
): ProviderConfig {
  const prefix = providerName.toUpperCase();
  const isEnabled = env[`${prefix}_ENABLED` as keyof Env];
  const apiKey = env[`${prefix}_API_KEY` as keyof Env] as string | undefined;
  const baseUrl =
    (env[`${prefix}_BASE_URL` as keyof Env] as string | undefined) ||
    getDefaultBaseUrl(providerName);
  const model =
    (env[`${prefix}_MODEL` as keyof Env] as string | undefined) ||
    getDefaultModel(providerName);
  const temperature = parseFloat(
    (env[`${prefix}_TEMPERATURE` as keyof Env] as string) || "0.1"
  );

  const config: ProviderConfig = {
    enabled: isEnabled === "true" || providerName === "deepseek",
    apiKey: apiKey || "",
    baseUrl,
    model,
    temperature,
  };

  // Claude 专用
  if (providerName === "claude") {
    const maxTokensStr = env["CLAUDE_MAX_TOKENS" as keyof Env] as
      | string
      | undefined;
    config.maxTokens = parseInt(maxTokensStr || "1024", 10);
  }

  return config;
}

function getDefaultBaseUrl(provider: ProviderName): string {
  switch (provider) {
    case "openai":
      return "https://api.openai.com/v1";
    case "claude":
      return "https://api.anthropic.com/v1";
    case "gemini":
      return "https://generativelanguage.googleapis.com/v1beta";
    case "deepseek":
      return "https://api.deepseek.com/v1";
    case "custom":
      return "";
    default:
      return "";
  }
}

function getDefaultModel(provider: ProviderName): string {
  switch (provider) {
    case "openai":
      return "gpt-4o-mini";
    case "claude":
      return "claude-sonnet-4-6";
    case "gemini":
      return "gemini-1.5-flash";
    case "deepseek":
      return "deepseek-chat";
    case "custom":
      return "";
    default:
      return "";
  }
}

/**
 * 获取默认 AI 提供商名称
 */
export function getDefaultProvider(env: Env): ProviderName {
  const p = env.OCS_DEFAULT_PROVIDER || "deepseek";
  return p as ProviderName;
}

/**
 * 获取系统提示词
 */
export function getSystemPrompt(env: Env): string {
  return env.OCS_SYSTEM_PROMPT || "你是一个专业的解题助手，请给出准确简洁的答案。";
}

/**
 * 调试模式
 */
export function isDebug(env: Env): boolean {
  return env.OCS_DEBUG === "true";
}

/**
 * 请求超时（毫秒）
 */
export function getTimeout(env: Env): number {
  return parseInt(env.OCS_TIMEOUT || "30000", 10);
}
