// ============================================================
// 数据库自动初始化（冷启动时自动建表，无需手动迁移）
// ============================================================

import type { Env } from "../types";

let initialized = false;

/**
 * 在首次请求时自动创建 D1 数据库表
 * 利用全局变量确保每个 cold start 只执行一次
 */
export async function ensureDatabase(env: Env): Promise<void> {
  if (initialized) return;

  // 逐条执行建表 SQL（每条 prepare 只能包含一个语句）
  const ddl = [
    `CREATE TABLE IF NOT EXISTS api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key_hash TEXT NOT NULL UNIQUE,
      key_prefix TEXT NOT NULL,
      label TEXT DEFAULT '',
      enabled INTEGER DEFAULT 1,
      created_at INTEGER NOT NULL,
      last_used_at INTEGER,
      request_count INTEGER DEFAULT 0
    )`,
    `CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash)`,
    `CREATE INDEX IF NOT EXISTS idx_api_keys_enabled ON api_keys(enabled)`,
    `CREATE TABLE IF NOT EXISTS traffic_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key_id INTEGER NOT NULL,
      hour_ts INTEGER NOT NULL,
      request_count INTEGER DEFAULT 0,
      FOREIGN KEY (key_id) REFERENCES api_keys(id),
      UNIQUE(key_id, hour_ts)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_traffic_key_hour ON traffic_logs(key_id, hour_ts)`,
    `CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      options TEXT DEFAULT '',
      answer TEXT DEFAULT '',
      provider TEXT DEFAULT '',
      api_key_id INTEGER,
      created_at INTEGER NOT NULL
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_questions_title_type ON questions(title, type)`,
    `CREATE INDEX IF NOT EXISTS idx_questions_created_at ON questions(created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_questions_key_id ON questions(api_key_id)`,
  ];

  for (const sql of ddl) {
    await env.DB.prepare(sql).run();
  }

  initialized = true;
  console.log("[数据库] 3 张表已就绪 (api_keys, traffic_logs, questions)");
}
