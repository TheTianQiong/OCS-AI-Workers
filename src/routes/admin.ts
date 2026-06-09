// ============================================================
// 管理员 API 路由
// 包含: 登录、密钥管理、流量统计、配置更新
// ============================================================

import { Hono } from "hono";
import type { Env, ApiKeyRecord } from "../types";
import { adminAuth, createAdminToken, verifyAdminCredentials } from "../middleware/admin";
import {
  createApiKey,
  listApiKeys,
  getKeyTodayCount,
  deleteApiKey,
  toggleApiKey,
} from "../services/keys";
import { getKeyTraffic, getTotalTrafficTrend, getTodayTotalRequests, getTotalRequests } from "../services/traffic";
import { getProviderInfo } from "../services/ai";

const app = new Hono<{ Bindings: Env }>();

/**
 * POST /admin/api/login - 管理员登录
 */
app.post("/admin/api/login", async (c) => {
  try {
    const body = await c.req.json<{ username?: string; password?: string }>();
    const { username, password } = body;

    if (!username || !password) {
      return c.json({ code: 0, msg: "请输入用户名和密码" }, 400);
    }

    if (!verifyAdminCredentials(c.env, username, password)) {
      return c.json({ code: 0, msg: "用户名或密码错误" }, 401);
    }

    const token = await createAdminToken(c.env, username);

    return c.json({
      code: 1,
      token,
      expiresIn: 86400, // 24小时
    });
  } catch (err) {
    return c.json({ code: 0, msg: (err as Error).message }, 500);
  }
});

// ===== 以下路由需要管理员认证 =====

/**
 * GET /admin/api/stats - 仪表盘概览统计
 */
app.get("/admin/api/stats", adminAuth(), async (c) => {
  const todayRequests = await getTodayTotalRequests(c.env);
  const totalRequests = await getTotalRequests(c.env);

  // 密钥统计
  const keysResult = await c.env.DB.prepare(
    "SELECT COUNT(*) as total, SUM(CASE WHEN enabled = 1 THEN 1 ELSE 0 END) as enabled FROM api_keys"
  ).first<{ total: number; enabled: number }>();

  // 题目统计
  const questionsResult = await c.env.DB.prepare(
    "SELECT COUNT(*) as total FROM questions"
  ).first<{ total: number }>();

  const providerInfo = getProviderInfo(c.env);

  return c.json({
    code: 1,
    data: {
      totalKeys: keysResult?.total ?? 0,
      enabledKeys: keysResult?.enabled ?? 0,
      todayRequests,
      totalRequests,
      totalQuestions: questionsResult?.total ?? 0,
      provider: providerInfo.provider,
      model: providerInfo.model,
    },
  });
});

/**
 * GET /admin/api/keys - 密钥列表
 */
app.get("/admin/api/keys", adminAuth(), async (c) => {
  const page = parseInt(c.req.query("page") || "1", 10);
  const pageSize = parseInt(c.req.query("pageSize") || "50", 10);

  const { total, list } = await listApiKeys(c.env, page, pageSize);

  // 为每个密钥附加今日流量
  const items = await Promise.all(
    list.map(async (key) => {
      const todayCount = await getKeyTodayCount(c.env, key.id);
      return {
        id: key.id,
        key_prefix: key.key_prefix,
        label: key.label,
        enabled: key.enabled === 1,
        created_at: key.created_at,
        last_used_at: key.last_used_at,
        request_count: key.request_count,
        today_count: todayCount,
      };
    })
  );

  return c.json({
    code: 1,
    data: { total, page, pageSize, list: items },
  });
});

/**
 * POST /admin/api/keys - 创建密钥
 */
app.post("/admin/api/keys", adminAuth(), async (c) => {
  try {
    const body = await c.req.json<{ label?: string }>();
    const label = body.label || "";

    const { key } = await createApiKey(c.env, label);

    return c.json({
      code: 1,
      data: {
        key, // 完整密钥，仅此一次返回
        message: "密钥创建成功，请立即复制保存，后续无法查看完整密钥",
      },
    });
  } catch (err) {
    return c.json({ code: 0, msg: (err as Error).message }, 500);
  }
});

/**
 * DELETE /admin/api/keys/:id - 删除密钥
 */
app.delete("/admin/api/keys/:id", adminAuth(), async (c) => {
  const id = parseInt(c.req.param("id") || "", 10);
  if (isNaN(id)) {
    return c.json({ code: 0, msg: "无效的密钥 ID" });
  }

  const success = await deleteApiKey(c.env, id);
  if (!success) {
    return c.json({ code: 0, msg: "密钥不存在" });
  }

  return c.json({ code: 1, msg: "密钥已删除" });
});

/**
 * PUT /admin/api/keys/:id/toggle - 启用/禁用密钥
 */
app.put("/admin/api/keys/:id/toggle", adminAuth(), async (c) => {
  const id = parseInt(c.req.param("id") || "", 10);
  if (isNaN(id)) {
    return c.json({ code: 0, msg: "无效的密钥 ID" });
  }

  const key = await toggleApiKey(c.env, id);
  if (!key) {
    return c.json({ code: 0, msg: "密钥不存在" });
  }

  return c.json({
    code: 1,
    data: {
      id: key.id,
      enabled: key.enabled === 1,
    },
    msg: key.enabled === 1 ? "密钥已启用" : "密钥已禁用",
  });
});

/**
 * GET /admin/api/keys/:id/traffic - 单个密钥流量详情
 */
app.get("/admin/api/keys/:id/traffic", adminAuth(), async (c) => {
  const id = parseInt(c.req.param("id") || "", 10);
  if (isNaN(id)) {
    return c.json({ code: 0, msg: "无效的密钥 ID" });
  }

  const days = parseInt(c.req.query("days") || "7", 10);
  const traffic = await getKeyTraffic(c.env, id, days);

  return c.json({ code: 1, data: traffic });
});

/**
 * GET /admin/api/traffic/trend - 全局流量趋势
 */
app.get("/admin/api/traffic/trend", adminAuth(), async (c) => {
  const days = parseInt(c.req.query("days") || "7", 10);
  const trend = await getTotalTrafficTrend(c.env, days);

  return c.json({ code: 1, data: trend });
});

export default app;
