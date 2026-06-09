# OCS AI Workers - Cloudflare Workers 版本

原 Express.js 项目的 Cloudflare Workers 兼容版本，增加了管理面板、API 密钥管理和流量监控功能。

## 与原项目的区别

| 特性 | 原项目 (Express) | Workers 版本 |
|------|-----------------|-------------|
| 框架 | Express.js | Hono |
| 数据库 | sql.js (本地文件) | Cloudflare D1 |
| 部署 | 本地/服务器 | Cloudflare Workers 边缘网络 |
| API 密钥管理 | ❌ | ✅ |
| 管理面板 | ❌ | ✅ |
| 流量监控 | ❌ | ✅ |
| 管理员认证 | ❌ | ✅ JWT |

## 部署步骤

### 1. 安装依赖

```bash
cd ocs-workers
npm install
```

### 2. 创建 D1 数据库

```bash
npx wrangler d1 create ocs-db
```

将输出的 database_id 填入 `wrangler.toml` 的 `[[d1_databases]]` 中。

### 3. 执行数据库迁移

```bash
npx wrangler d1 execute ocs-db --file=./migrations/0001_init.sql
```

### 4. 配置环境变量

```bash
# 管理员账号
npx wrangler secret put ADMIN_USERNAME
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put JWT_SECRET

# AI 提供商 API Key（按需配置）
npx wrangler secret put DEEPSEEK_API_KEY
# npx wrangler secret put OPENAI_API_KEY
# npx wrangler secret put CLAUDE_API_KEY
# npx wrangler secret put GEMINI_API_KEY
```

### 5. 本地开发测试

```bash
# 创建 .dev.vars（参考 .dev.vars.example）
cp .dev.vars.example .dev.vars
# 编辑 .dev.vars 填入实际值

# 启动本地开发服务器
npm run dev
```

### 6. 部署到 Cloudflare

```bash
npm run deploy
```

## API 使用说明

### 公开接口

```bash
# 健康检查
GET https://your-worker.workers.dev/

# 当前提供商信息
GET https://your-worker.workers.dev/info
```

### 做题接口（需要 API Key）

在管理面板中创建 API Key 后使用：

```bash
# 单题解答
POST https://your-worker.workers.dev/search
Header: X-API-Key: ocs-xxxxxxxxxxxxxxxx
Body: {
  "title": "题目内容",
  "options": "A. 选项1\nB. 选项2",
  "type": "single"
}

# 批量解答
POST https://your-worker.workers.dev/search/batch
Header: X-API-Key: ocs-xxxxxxxxxxxxxxxx
Body: {
  "titles": ["题目1", "题目2"],
  "options": ["选项A", "选项B"],
  "types": ["single", "judgement"]
}
```

### 管理面板

访问 `https://your-worker.workers.dev/admin`，使用管理员账号登录后可：
- 查看服务状态和统计数据
- 创建/删除/启用/禁用 API 密钥
- 查看每个密钥的流量统计
- 查看全局流量趋势图

## 项目结构

```
ocs-workers/
├── src/
│   ├── index.ts          # 入口 + 路由组装
│   ├── config.ts         # 配置管理
│   ├── types.ts          # TypeScript 类型
│   ├── middleware/
│   │   ├── auth.ts       # API Key 认证中间件
│   │   └── admin.ts      # JWT 管理员认证
│   ├── routes/
│   │   ├── public.ts     # 公开路由 (/, /info)
│   │   ├── api.ts        # 做题 API (/search, /archive)
│   │   ├── admin.ts      # 管理 API
│   │   └── dashboard.ts  # 管理面板页面
│   ├── services/
│   │   ├── ai.ts         # AI 调用编排
│   │   ├── archive.ts    # 题目存档
│   │   ├── keys.ts       # 密钥管理
│   │   └── traffic.ts    # 流量统计
│   └── providers/
│       ├── openai.ts     # OpenAI 兼容
│       ├── claude.ts     # Claude
│       └── gemini.ts     # Gemini
├── migrations/
│   └── 0001_init.sql     # D1 数据库建表
├── wrangler.toml         # Workers 配置
└── package.json
```
