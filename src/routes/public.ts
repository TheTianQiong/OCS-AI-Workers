// ============================================================
// 公开路由：/, /info
// ============================================================

import { Hono } from "hono";
import type { Env } from "../types";
import { getProviderInfo } from "../services/ai";
import { getTotalRequests, getTodayTotalRequests } from "../services/traffic";

const app = new Hono<{ Bindings: Env }>();

/**
 * GET / - 健康检查 + 基本状态
 */
app.get("/", async (c) => {
  const providerInfo = getProviderInfo(c.env);
  const todayRequests = await getTodayTotalRequests(c.env);
  const totalRequests = await getTotalRequests(c.env);

  return c.json({
    code: 1,
    msg: "OCS AI 接口服务运行中 (Cloudflare Workers)",
    provider: providerInfo.provider,
    model: providerInfo.model,
    stats: {
      todayRequests,
      totalRequests,
    },
    docs: {
      search: `${new URL(c.req.url).origin}/search`,
      admin: `${new URL(c.req.url).origin}/admin`,
    },
  });
});

/**
 * GET /info - 当前 AI 提供商信息（不暴露密钥）
 */
app.get("/info", (c) => {
  try {
    const providerInfo = getProviderInfo(c.env);
    return c.json({
      code: 1,
      provider: providerInfo.provider,
      model: providerInfo.model,
      baseUrl: providerInfo.baseUrl,
    });
  } catch (err) {
    return c.json({
      code: 0,
      msg: (err as Error).message,
    });
  }
});

export default app;
