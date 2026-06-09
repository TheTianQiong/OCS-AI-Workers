// ============================================================
// 管理员 JWT 认证中间件
// ============================================================

import type { Context, Next } from "hono";
import type { Env } from "../types";
import * as jose from "jose";

/**
 * 生成管理员 JWT Token
 */
export async function createAdminToken(
  env: Env,
  username: string
): Promise<string> {
  const secret = env.JWT_SECRET || "ocs-admin-secret-change-me";
  const encoder = new TextEncoder();

  const jwt = await new jose.SignJWT({
    sub: username,
    role: "admin",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(encoder.encode(secret));

  return jwt;
}

/**
 * 验证管理员 JWT Token
 */
export async function verifyAdminToken(
  env: Env,
  token: string
): Promise<jose.JWTPayload | null> {
  try {
    const secret = env.JWT_SECRET || "ocs-admin-secret-change-me";
    const encoder = new TextEncoder();

    const { payload } = await jose.jwtVerify(token, encoder.encode(secret), {
      algorithms: ["HS256"],
    });

    return payload;
  } catch {
    return null;
  }
}

/**
 * 验证管理员凭据（用户名密码）
 */
export function verifyAdminCredentials(
  env: Env,
  username: string,
  password: string
): boolean {
  const adminUser = env.ADMIN_USERNAME || "admin";
  const adminPass = env.ADMIN_PASSWORD || "admin123";

  return username === adminUser && password === adminPass;
}

/**
 * 管理员 JWT 认证中间件
 */
export function adminAuth() {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const authHeader = c.req.header("Authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return c.json(
        { code: 0, msg: "未登录，请提供管理员 Token" },
        401
      );
    }

    const token = authHeader.slice(7);
    const payload = await verifyAdminToken(c.env, token);

    if (!payload) {
      return c.json(
        { code: 0, msg: "Token 无效或已过期，请重新登录" },
        401
      );
    }

    await next();
  };
}
