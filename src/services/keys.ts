// ============================================================
// API 密钥管理服务
// ============================================================

import type { Env, ApiKeyRecord } from "../types";

/** 密钥格式: ocs- + 32位hex */
const KEY_PREFIX = "ocs-";
const KEY_LENGTH = 32;

/**
 * 生成 SHA-256 哈希（使用 Web Crypto API）
 */
async function sha256(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 生成随机 hex 字符串
 */
function randomHex(length: number): string {
  const bytes = new Uint8Array(length / 2);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 生成新的 API 密钥
 */
export function generateApiKey(): string {
  const randomPart = randomHex(KEY_LENGTH);
  return `${KEY_PREFIX}${randomPart}`;
}

/**
 * 创建并存储 API 密钥
 * @returns {{ key: string, record: ApiKeyRecord }} 完整的密钥（仅返回一次）
 */
export async function createApiKey(
  env: Env,
  label: string = ""
): Promise<{ key: string; record: ApiKeyRecord }> {
  const key = generateApiKey();
  const keyHash = await sha256(key);
  const keyPrefix = key.slice(0, 12) + "...";
  const now = Date.now();

  const result = await env.DB.prepare(
    `INSERT INTO api_keys (key_hash, key_prefix, label, enabled, created_at, request_count)
     VALUES (?, ?, ?, 1, ?, 0)`
  )
    .bind(keyHash, keyPrefix, label, now)
    .run();

  const record: ApiKeyRecord = {
    id: result.meta.last_row_id as number,
    key_hash: keyHash,
    key_prefix: keyPrefix,
    label,
    enabled: 1,
    created_at: now,
    last_used_at: null,
    request_count: 0,
  };

  return { key, record };
}

/**
 * 验证 API 密钥，成功返回 ApiKeyRecord
 */
export async function validateApiKey(
  env: Env,
  key: string
): Promise<ApiKeyRecord | null> {
  if (!key || !key.startsWith(KEY_PREFIX)) return null;

  const keyHash = await sha256(key);
  const record = await env.DB.prepare(
    "SELECT * FROM api_keys WHERE key_hash = ? AND enabled = 1"
  )
    .bind(keyHash)
    .first<ApiKeyRecord>();

  return record ?? null;
}

/**
 * 获取所有密钥列表（含今日流量）
 */
export async function listApiKeys(
  env: Env,
  page: number = 1,
  pageSize: number = 20
): Promise<{
  total: number;
  list: ApiKeyRecord[];
}> {
  // 获取今日起始时间戳（按小时对齐）
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStartTs = Math.floor(todayStart.getTime() / 1000);
  const currentHourTs =
    Math.floor(Date.now() / 3600000) * 3600;

  const countResult = await env.DB.prepare(
    "SELECT COUNT(*) as total FROM api_keys"
  ).first<{ total: number }>();

  const offset = (page - 1) * pageSize;
  const result = await env.DB.prepare(
    "SELECT * FROM api_keys ORDER BY created_at DESC LIMIT ? OFFSET ?"
  )
    .bind(pageSize, offset)
    .all<ApiKeyRecord>();

  return {
    total: countResult?.total ?? 0,
    list: result.results || [],
  };
}

/**
 * 获取单个密钥的今日请求数
 */
export async function getKeyTodayCount(
  env: Env,
  keyId: number
): Promise<number> {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStartTs = Math.floor(todayStart.getTime() / 1000);

  const result = await env.DB.prepare(
    "SELECT COALESCE(SUM(request_count), 0) as cnt FROM traffic_logs WHERE key_id = ? AND hour_ts >= ?"
  )
    .bind(keyId, todayStartTs)
    .first<{ cnt: number }>();

  return result?.cnt ?? 0;
}

/**
 * 删除密钥
 */
export async function deleteApiKey(env: Env, keyId: number): Promise<boolean> {
  const result = await env.DB.prepare("DELETE FROM api_keys WHERE id = ?")
    .bind(keyId)
    .run();

  return result.meta.changes > 0;
}

/**
 * 切换密钥启用/禁用状态
 */
export async function toggleApiKey(
  env: Env,
  keyId: number
): Promise<ApiKeyRecord | null> {
  const key = await env.DB.prepare("SELECT * FROM api_keys WHERE id = ?")
    .bind(keyId)
    .first<ApiKeyRecord>();

  if (!key) return null;

  const newEnabled = key.enabled === 1 ? 0 : 1;
  await env.DB.prepare("UPDATE api_keys SET enabled = ? WHERE id = ?")
    .bind(newEnabled, keyId)
    .run();

  return { ...key, enabled: newEnabled };
}
