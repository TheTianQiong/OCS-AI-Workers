// ============================================================
// 流量记录与统计服务
// ============================================================

import type { Env, TrafficLogRecord } from "../types";

/**
 * 记录一次 API 请求（更新密钥计数 + 写入按小时聚合的流量日志）
 * 流量日志使用 UPSERT 避免并发重复
 */
export async function recordRequest(
  env: Env,
  keyId: number
): Promise<void> {
  const now = Date.now();
  // 按小时取整的时间戳（秒）
  const hourTs = Math.floor(now / 3600000) * 3600;

  // 更新密钥使用计数
  await env.DB.prepare(
    `UPDATE api_keys SET
      request_count = request_count + 1,
      last_used_at = ?
    WHERE id = ?`
  )
    .bind(now, keyId)
    .run();

  // 写入按小时聚合的流量日志（使用 INSERT OR REPLACE 策略）
  // 先尝试更新
  const updateResult = await env.DB.prepare(
    `UPDATE traffic_logs SET request_count = request_count + 1
     WHERE key_id = ? AND hour_ts = ?`
  )
    .bind(keyId, hourTs)
    .run();

  // 如果不存在则该小时记录，则插入
  if (updateResult.meta.changes === 0) {
    await env.DB.prepare(
      `INSERT INTO traffic_logs (key_id, hour_ts, request_count)
       VALUES (?, ?, 1)`
    )
      .bind(keyId, hourTs)
      .run();
  }
}

/**
 * 获取单个密钥的流量详情
 * @param days 查询最近 N 天的数据
 */
export async function getKeyTraffic(
  env: Env,
  keyId: number,
  days: number = 7
): Promise<{
  total: number;
  hourly: Array<{ hour_ts: number; request_count: number }>;
}> {
  const sinceTs = Math.floor(Date.now() / 1000) - days * 86400;

  const hourly = await env.DB.prepare(
    `SELECT hour_ts, request_count FROM traffic_logs
     WHERE key_id = ? AND hour_ts >= ?
     ORDER BY hour_ts ASC`
  )
    .bind(keyId, sinceTs)
    .all<{ hour_ts: number; request_count: number }>();

  const totalResult = await env.DB.prepare(
    `SELECT COALESCE(SUM(request_count), 0) as total
     FROM traffic_logs WHERE key_id = ? AND hour_ts >= ?`
  )
    .bind(keyId, sinceTs)
    .first<{ total: number }>();

  return {
    total: totalResult?.total ?? 0,
    hourly: hourly.results || [],
  };
}

/**
 * 获取近N天总流量趋势（所有密钥合计）
 */
export async function getTotalTrafficTrend(
  env: Env,
  days: number = 7
): Promise<Array<{ hour_ts: number; request_count: number }>> {
  const sinceTs = Math.floor(Date.now() / 1000) - days * 86400;

  const result = await env.DB.prepare(
    `SELECT hour_ts, SUM(request_count) as request_count
     FROM traffic_logs
     WHERE hour_ts >= ?
     GROUP BY hour_ts
     ORDER BY hour_ts ASC`
  )
    .bind(sinceTs)
    .all<{ hour_ts: number; request_count: number }>();

  return result.results || [];
}

/**
 * 获取今日总请求数
 */
export async function getTodayTotalRequests(env: Env): Promise<number> {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStartTs = Math.floor(todayStart.getTime() / 1000);

  const result = await env.DB.prepare(
    "SELECT COALESCE(SUM(request_count), 0) as cnt FROM traffic_logs WHERE hour_ts >= ?"
  )
    .bind(todayStartTs)
    .first<{ cnt: number }>();

  return result?.cnt ?? 0;
}

/**
 * 获取总请求数（所有时间）
 */
export async function getTotalRequests(env: Env): Promise<number> {
  const result = await env.DB.prepare(
    "SELECT COALESCE(SUM(request_count), 0) as cnt FROM traffic_logs"
  ).first<{ cnt: number }>();

  return result?.cnt ?? 0;
}
