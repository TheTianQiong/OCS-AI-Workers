// ============================================================
// 题目存档服务 (D1)
// ============================================================

import type { Env, QuestionRecord, QuestionType } from "../types";
import { QUESTION_TYPE_MAP } from "../types";

/**
 * 保存或更新题目
 */
export async function saveQuestion(
  env: Env,
  params: {
    type: QuestionType | string;
    title: string;
    options?: string;
    answer?: string;
    provider?: string;
    apiKeyId?: number;
  }
): Promise<{ success: boolean; isNew: boolean; id?: number; error?: string }> {
  const {
    type,
    title,
    options = "",
    answer = "",
    provider = "",
    apiKeyId,
  } = params;

  if (!title) {
    return { success: false, isNew: false, error: "题目标题不能为空" };
  }

  const typeText = QUESTION_TYPE_MAP[type] || type || "未知题型";
  const now = Date.now();

  try {
    // 检查是否已存在
    const existing = await env.DB.prepare(
      "SELECT id FROM questions WHERE title = ? AND type = ?"
    )
      .bind(title, typeText)
      .first<{ id: number }>();

    if (existing) {
      // 更新已有记录
      await env.DB.prepare(
        `UPDATE questions SET
          options = ?, answer = ?, provider = ?,
          api_key_id = ?, created_at = ?
        WHERE id = ?`
      )
        .bind(options, answer, provider, apiKeyId ?? null, now, existing.id)
        .run();

      return { success: true, isNew: false, id: existing.id };
    } else {
      // 插入新记录
      const result = await env.DB.prepare(
        `INSERT INTO questions (type, title, options, answer, provider, api_key_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(typeText, title, options, answer, provider, apiKeyId ?? null, now)
        .run();

      return { success: true, isNew: true, id: result.meta.last_row_id as number };
    }
  } catch (err) {
    return { success: false, isNew: false, error: (err as Error).message };
  }
}

/**
 * 查询题目列表（分页）
 */
export async function queryQuestions(
  env: Env,
  filters: {
    type?: string;
    keyword?: string;
    page?: number;
    pageSize?: number;
  } = {}
): Promise<{
  total: number;
  page: number;
  pageSize: number;
  list: QuestionRecord[];
}> {
  const { type, keyword, page = 1, pageSize = 20 } = filters;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (type) {
    conditions.push("type = ?");
    params.push(type);
  }
  if (keyword) {
    conditions.push("title LIKE ?");
    params.push(`%${keyword}%`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  // 查询总数
  const countResult = await env.DB.prepare(
    `SELECT COUNT(*) as total FROM questions ${where}`
  )
    .bind(...params)
    .first<{ total: number }>();

  const total = countResult?.total ?? 0;

  // 分页查询
  const offset = (page - 1) * pageSize;
  const queryResult = await env.DB.prepare(
    `SELECT * FROM questions ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`
  )
    .bind(...params, pageSize, offset)
    .all<QuestionRecord>();

  return {
    total,
    page,
    pageSize,
    list: queryResult.results || [],
  };
}

/**
 * 获取题目存档统计
 */
export async function getStats(env: Env): Promise<{
  total: number;
  stats: Array<{ type: string; count: number }>;
}> {
  const statsResult = await env.DB.prepare(
    "SELECT type, COUNT(*) as count FROM questions GROUP BY type ORDER BY count DESC"
  ).all<{ type: string; count: number }>();

  const totalResult = await env.DB.prepare(
    "SELECT COUNT(*) as total FROM questions"
  ).first<{ total: number }>();

  return {
    total: totalResult?.total ?? 0,
    stats: statsResult.results || [],
  };
}

/**
 * 根据 ID 获取单条题目
 */
export async function getQuestionById(
  env: Env,
  id: number
): Promise<QuestionRecord | null> {
  return env.DB.prepare("SELECT * FROM questions WHERE id = ?")
    .bind(id)
    .first<QuestionRecord>();
}
