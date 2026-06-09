// ============================================================
// 做题 API 路由：/search, /search/batch, /archive
// 需要 API Key 认证
// ============================================================

import { Hono } from "hono";
import type { Env, ApiKeyRecord } from "../types";
import { apiKeyAuth } from "../middleware/auth";
import { askAI } from "../services/ai";
import {
  saveQuestion,
  queryQuestions,
  getStats,
  getQuestionById,
} from "../services/archive";
import { isDebug } from "../config";

const app = new Hono<{ Bindings: Env }>();

// 所有路由都需要 API Key 认证
app.use("*", apiKeyAuth());

/**
 * ALL /search - 单题解答（兼容 OCS AnswererWrapper 格式）
 */
app.all("/search", async (c) => {
  try {
    const body =
      c.req.method === "GET"
        ? c.req.query()
        : await c.req.json().catch(() => ({}));

    const title = c.req.query("title") || body.title || "";
    const options = c.req.query("options") || body.options || "";
    const type = c.req.query("type") || body.type || "";

    if (!title) {
      return c.json({ code: 0, msg: "缺少题目参数 (title)" });
    }

    const keyRecord = c.get("apiKey") as ApiKeyRecord;
    const debug = isDebug(c.env);

    if (debug) {
      console.log(
        `[${new Date().toISOString()}] 请求 AI key=${keyRecord.key_prefix} title="${title.slice(0, 50)}..."`
      );
    }

    const { answer, provider } = await askAI(c.env, title, options, type);

    // 异步存档（不阻塞响应）
    c.executionCtx.waitUntil(
      saveQuestion(c.env, {
        type,
        title,
        options,
        answer,
        provider,
        apiKeyId: keyRecord.id,
      })
    );

    if (!answer) {
      return c.json({ code: 0, msg: "AI 未返回答案" });
    }

    return c.json({
      code: 1,
      question: title,
      answer,
    });
  } catch (err) {
    console.error("[错误]", (err as Error).message);
    return c.json({ code: 0, msg: (err as Error).message });
  }
});

/**
 * ALL /search/batch - 批量解题
 */
app.all("/search/batch", async (c) => {
  try {
    const body =
      c.req.method === "GET"
        ? c.req.query()
        : await c.req.json().catch(() => ({}));

    const titles: string[] =
      (c.req.query("titles") as unknown) ||
      body.titles ||
      [];
    const optionsList: string[] =
      (c.req.query("options") as unknown) ||
      body.options ||
      [];
    const types: string[] =
      (c.req.query("types") as unknown) ||
      body.types ||
      [];

    if (!Array.isArray(titles) || titles.length === 0) {
      return c.json({ code: 0, msg: "缺少题目数组参数 (titles)" });
    }

    const keyRecord = c.get("apiKey") as ApiKeyRecord;

    const results: Array<[string, string | undefined]> = [];
    for (let i = 0; i < titles.length; i++) {
      try {
        const { answer, provider } = await askAI(
          c.env,
          titles[i],
          optionsList[i] || "",
          types[i] || ""
        );
        results.push([titles[i], answer]);

        // 异步存档
        c.executionCtx.waitUntil(
          saveQuestion(c.env, {
            type: types[i] || "",
            title: titles[i],
            options: optionsList[i] || "",
            answer,
            provider,
            apiKeyId: keyRecord.id,
          })
        );
      } catch (e) {
        results.push([titles[i], undefined]);
      }
    }

    return c.json({ code: 1, results });
  } catch (err) {
    console.error("[错误]", (err as Error).message);
    return c.json({ code: 0, msg: (err as Error).message });
  }
});

/**
 * GET /archive - 查询存档题目
 */
app.get("/archive", async (c) => {
  try {
    const type = c.req.query("type");
    const keyword = c.req.query("keyword");
    const page = parseInt(c.req.query("page") || "1", 10);
    const pageSize = parseInt(c.req.query("pageSize") || "20", 10);

    const result = await queryQuestions(c.env, {
      type,
      keyword,
      page,
      pageSize,
    });

    return c.json({ code: 1, data: result });
  } catch (err) {
    return c.json({ code: 0, msg: (err as Error).message });
  }
});

/**
 * GET /archive/stats - 存档统计
 */
app.get("/archive/stats", async (c) => {
  try {
    const stats = await getStats(c.env);
    return c.json({ code: 1, data: stats });
  } catch (err) {
    return c.json({ code: 0, msg: (err as Error).message });
  }
});

/**
 * GET /archive/:id - 单条题目详情
 */
app.get("/archive/:id", async (c) => {
  try {
    const id = parseInt(c.req.param("id"), 10);
    if (isNaN(id)) {
      return c.json({ code: 0, msg: "无效的 ID" });
    }

    const question = await getQuestionById(c.env, id);
    if (!question) {
      return c.json({ code: 0, msg: "题目不存在" });
    }

    return c.json({ code: 1, data: question });
  } catch (err) {
    return c.json({ code: 0, msg: (err as Error).message });
  }
});

export default app;
