// ============================================================
// API Key 认证中间件
// ============================================================

import type { Context, Next } from "hono";
import type { Env, ApiKeyRecord } from "../types";
import { validateApiKey } from "../services/keys";
import { recordRequest } from "../services/traffic";

/** 扩展 Hono Context 变量 */
declare module "hono" {
  interface ContextVariableMap {
    apiKey: ApiKeyRecord;
  }
}

/**
 * API Key 认证中间件
 * 从请求头 X-API-Key 获取密钥，验证后注入到 context
 */
export function apiKeyAuth() {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const apiKey = c.req.header("X-API-Key");

    if (!apiKey) {
      return c.json(
        {
          code: 0,
          msg: "缺少 API Key，请在请求头 X-API-Key 中提供",
        },
        401
      );
    }

    const keyRecord = await validateApiKey(c.env, apiKey);

    if (!keyRecord) {
      return c.json(
        {
          code: 0,
          msg: "无效的 API Key 或密钥已被禁用",
        },
        401
      );
    }

    // 注入到 context，后续路由可使用
    c.set("apiKey", keyRecord);

    await next();

    // 请求成功后记录流量（异步，不阻塞响应）
    // 注意：这里在响应发送后执行
    c.executionCtx.waitUntil(recordRequest(c.env, keyRecord.id));
  };
}
