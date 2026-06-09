// ============================================================
// OCS AI Workers - 主入口
// ============================================================

import { Hono } from "hono";
import type { Env } from "./types";
import { ensureDatabase } from "./services/db-init";

import publicRoutes from "./routes/public";
import apiRoutes from "./routes/api";
import adminRoutes from "./routes/admin";
import dashboardRoutes from "./routes/dashboard";

// 创建 Hono 应用
const app = new Hono<{ Bindings: Env }>();

// 自动初始化数据库表（冷启动时执行，利用全局变量去重）
app.use("*", async (c, next) => {
  await ensureDatabase(c.env);
  await next();
});

// 注册路由
app.route("/", publicRoutes);
app.route("/", apiRoutes);
app.route("/", adminRoutes);
app.route("/", dashboardRoutes);

// 全局错误处理
app.onError((err, c) => {
  console.error("[全局错误]", err.message);
  return c.json(
    {
      code: 0,
      msg: `服务器内部错误: ${err.message}`,
    },
    500
  );
});

// 404 处理
app.notFound((c) => {
  return c.json(
    {
      code: 0,
      msg: `未找到路由: ${c.req.method} ${c.req.path}`,
    },
    404
  );
});

// 导出 Workers 入口
export default app;
