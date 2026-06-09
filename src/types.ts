// ============================================================
// OCS Workers 类型定义
// ============================================================

/** AI 提供商名称 */
export type ProviderName = "openai" | "claude" | "gemini" | "deepseek" | "custom";

/** AI 提供商配置 */
export interface ProviderConfig {
  enabled: boolean;
  apiKey: string;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens?: number; // Claude 专用
}

/** OCS 题目类型 */
export type QuestionType = "single" | "multiple" | "judgement" | "completion" | "shortanswer";

/** 题目类型中文映射 */
export const QUESTION_TYPE_MAP: Record<string, string> = {
  single: "单项选择题",
  multiple: "多项选择题",
  judgement: "判断题",
  completion: "填空题",
  shortanswer: "简答题",
};

/** AI 消息格式 */
export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** AI 调用结果 */
export interface AIResult {
  answer: string;
  provider: string;
}

/** 数据库 API Key 记录 */
export interface ApiKeyRecord {
  id: number;
  key_hash: string;
  key_prefix: string;
  label: string;
  enabled: number;
  created_at: number;
  last_used_at: number | null;
  request_count: number;
}

/** 数据库题目记录 */
export interface QuestionRecord {
  id: number;
  type: string;
  title: string;
  options: string;
  answer: string;
  provider: string;
  api_key_id: number | null;
  created_at: number;
}

/** 流量日志记录 */
export interface TrafficLogRecord {
  id: number;
  key_id: number;
  hour_ts: number;
  request_count: number;
}

/** 密钥列表项（含今日流量） */
export interface KeyListItem {
  id: number;
  key_prefix: string;
  label: string;
  enabled: boolean;
  created_at: number;
  last_used_at: number | null;
  request_count: number;
  today_count: number;
}

/** 管理面板统计 */
export interface DashboardStats {
  totalKeys: number;
  enabledKeys: number;
  todayRequests: number;
  totalRequests: number;
  totalQuestions: number;
}

/** API 响应格式 */
export interface ApiResponse<T = unknown> {
  code: number;
  msg?: string;
  [key: string]: unknown;
}

/** 环境绑定 */
export interface Env {
  DB: D1Database;
  // Secrets
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  JWT_SECRET?: string;
  OPENAI_API_KEY?: string;
  CLAUDE_API_KEY?: string;
  GEMINI_API_KEY?: string;
  DEEPSEEK_API_KEY?: string;
  CUSTOM_API_KEY?: string;
  // Vars
  OCS_DEFAULT_PROVIDER?: string;
  OCS_DEBUG?: string;
  OCS_TIMEOUT?: string;
  OCS_SYSTEM_PROMPT?: string;
  // AI provider vars (non-secret overrides for baseUrl/model etc.)
  OPENAI_BASE_URL?: string;
  OPENAI_MODEL?: string;
  OPENAI_TEMPERATURE?: string;
  CLAUDE_BASE_URL?: string;
  CLAUDE_MODEL?: string;
  CLAUDE_TEMPERATURE?: string;
  CLAUDE_MAX_TOKENS?: string;
  GEMINI_BASE_URL?: string;
  GEMINI_MODEL?: string;
  GEMINI_TEMPERATURE?: string;
  DEEPSEEK_BASE_URL?: string;
  DEEPSEEK_MODEL?: string;
  DEEPSEEK_TEMPERATURE?: string;
  CUSTOM_BASE_URL?: string;
  CUSTOM_MODEL?: string;
  CUSTOM_TEMPERATURE?: string;
}
