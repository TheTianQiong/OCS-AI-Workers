-- ============================================================
-- OCS AI Workers - D1 数据库初始化迁移
-- ============================================================

-- API 密钥表
CREATE TABLE IF NOT EXISTS api_keys (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key_hash TEXT NOT NULL UNIQUE,
  key_prefix TEXT NOT NULL,
  label TEXT DEFAULT '',
  enabled INTEGER DEFAULT 1,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER,
  request_count INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);
CREATE INDEX IF NOT EXISTS idx_api_keys_enabled ON api_keys(enabled);

-- 流量日志表（按小时聚合）
CREATE TABLE IF NOT EXISTS traffic_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key_id INTEGER NOT NULL,
  hour_ts INTEGER NOT NULL,
  request_count INTEGER DEFAULT 0,
  FOREIGN KEY (key_id) REFERENCES api_keys(id),
  UNIQUE(key_id, hour_ts)
);
CREATE INDEX IF NOT EXISTS idx_traffic_key_hour ON traffic_logs(key_id, hour_ts);

-- 题目存档表
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  options TEXT DEFAULT '',
  answer TEXT DEFAULT '',
  provider TEXT DEFAULT '',
  api_key_id INTEGER,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_questions_title_type ON questions(title, type);
CREATE INDEX IF NOT EXISTS idx_questions_created_at ON questions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_questions_key_id ON questions(api_key_id);
