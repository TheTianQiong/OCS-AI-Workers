# OCS AI Workers - Cloudflare Workers 版本

原 Express.js 项目的 Cloudflare Workers 兼容版本，增加了管理面板、API 密钥管理和流量监控功能。

## 与原项目的区别

| 特性         | 原项目 (Express)  | Workers 版本                |
| ------------ | ----------------- | --------------------------- |
| 框架         | Express.js        | Hono                        |
| 数据库       | sql.js (本地文件) | Cloudflare D1               |
| 部署         | 本地/服务器       | Cloudflare Workers 边缘网络 |
| API 密钥管理 | ❌                 | ✅                           |
| 管理面板     | ❌                 | ✅                           |
| 流量监控     | ❌                 | ✅                           |
| 管理员认证   | ❌                 | ✅ JWT                       |

## 支持的后端 AI

| 提供商     | 接口格式               | 环境变量前缀 | 默认模型            |
| ---------- | ---------------------- | ------------ | ------------------- |
| **DeepSeek** | OpenAI 兼容            | `DEEPSEEK_`  | `deepseek-chat`     |
| **OpenAI**   | OpenAI 原生            | `OPENAI_`    | `gpt-4o-mini`       |
| **Claude**   | Anthropic Messages API | `CLAUDE_`    | `claude-sonnet-4-6` |
| **Gemini**   | Google Gemini API      | `GEMINI_`    | `gemini-1.5-flash`  |
| **Custom**   | 自定义 OpenAI 兼容     | `CUSTOM_`    | 需手动指定          |

`Custom` 可接入任意兼容 OpenAI `/chat/completions` 格式的第三方 API（如 OneAPI、LobeHub、各类代理服务）。

---

## 部署步骤

### 前提条件

- Node.js 18+
- Cloudflare 账号
- 已安装 Wrangler CLI：`npm install -g wrangler`

### 1. 安装依赖

```bash
cd ocs-workers
npm install
```

### 2. 创建 D1 数据库

```bash
npx wrangler d1 create ocs-db
```

执行后会输出类似：

```
✅ Created database 'ocs-db' with database_id: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'
```

将输出的 `database_id` 填入 `wrangler.toml` 的 `[[d1_databases]]` 中：

```toml
[[d1_databases]]
binding = "DB"
database_name = "ocs-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"   # ← 替换为实际值
```

### 3. 执行数据库迁移

```bash
# 本地开发环境
npx wrangler d1 execute ocs-db --local --file=./migrations/0001_init.sql

# 远程生产环境
npx wrangler d1 execute ocs-db --remote --file=./migrations/0001_init.sql
```

迁移会在数据库中创建三张表：

| 表名           | 用途                 |
| -------------- | -------------------- |
| `api_keys`     | API 密钥存储         |
| `traffic_logs` | 流量日志（按小时聚合） |
| `questions`    | 题目存档             |

### 4. 配置环境变量

环境变量分为两类：

- **Secrets**（敏感信息）：通过 `wrangler secret put` 设置，加密存储
- **Vars**（非敏感配置）：写在 `wrangler.toml` 的 `[vars]` 中

#### 4a. 本地开发 — `.dev.vars` 文件

```bash
# 复制模板
cp .dev.vars.example .dev.vars
# 编辑 .dev.vars 填入实际值
```

`.dev.vars` 完整内容及说明见下方 [配置参考](#配置参考)。

#### 4b. 生产环境 — Cloudflare Secrets

```bash
# 管理员凭据（必填）
npx wrangler secret put ADMIN_USERNAME
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put JWT_SECRET

# AI 提供商 API Key（按需配置，至少配一个）
npx wrangler secret put DEEPSEEK_API_KEY
# npx wrangler secret put OPENAI_API_KEY
# npx wrangler secret put CLAUDE_API_KEY
# npx wrangler secret put GEMINI_API_KEY
# npx wrangler secret put CUSTOM_API_KEY
```

### 5. 本地开发测试

```bash
npm run dev
```

启动后访问 `http://localhost:8787` 验证服务是否正常。

### 6. 部署到 Cloudflare

```bash
npm run deploy
```

---

## 配置参考

### 全部环境变量一览

#### 管理员认证

| 变量名           | 类型   | 说明                   | 默认值               |
| ---------------- | ------ | ---------------------- | -------------------- |
| `ADMIN_USERNAME` | Secret | 管理面板登录用户名     | `admin`              |
| `ADMIN_PASSWORD` | Secret | 管理面板登录密码       | `admin123`           |
| `JWT_SECRET`     | Secret | JWT 签名密钥（随机串） | 无，生产环境必须设置 |

#### 全局设置（`wrangler.toml` 的 `[vars]`）

| 变量名                | 说明                 | 默认值       |
| --------------------- | -------------------- | ------------ |
| `OCS_DEFAULT_PROVIDER` | 默认 AI 提供商       | `deepseek`   |
| `OCS_DEBUG`            | 调试模式（输出日志） | `true`       |
| `OCS_TIMEOUT`          | 请求超时（毫秒）     | `30000`      |
| `OCS_SYSTEM_PROMPT`    | AI 系统提示词        | 见下方默认值 |

<details>
<summary>默认系统提示词（点击展开）</summary>

```
你是一个专业的解题助手。用户会提供网课题目，请根据题目内容给出最准确的答案。

要求：
1. 直接给出答案，不要解释推理过程
2. 如果是选择题，只返回选项字母（如 A, B, C, D）或选项内容
3. 如果是判断题，只返回"正确"或"错误"
4. 如果是填空题，只返回需要填写的内容
5. 如果题目包含多个小题，用换行符分隔答案
6. 答案必须简洁准确，不要添加额外说明
```
</details>

#### AI 提供商通用配置

每个提供商都支持以下变量（将 `{PREFIX}` 替换为 `OPENAI` / `CLAUDE` / `GEMINI` / `DEEPSEEK` / `CUSTOM`）：

| 变量名                | 类型   | 说明             | 默认值                            |
| --------------------- | ------ | ---------------- | --------------------------------- |
| `{PREFIX}_API_KEY`    | Secret | API 密钥         | 无（不配则不可用）                |
| `{PREFIX}_ENABLED`    | Var    | 是否启用         | DeepSeek 默认 `true`，其余 `false` |
| `{PREFIX}_BASE_URL`   | Var    | API 基础地址     | 各提供商有默认值                  |
| `{PREFIX}_MODEL`      | Var    | 模型名称         | 各提供商有默认值                  |
| `{PREFIX}_TEMPERATURE` | Var    | 生成温度 (0-2)   | `0.1`                             |

#### Claude 专属配置

| 变量名              | 说明                | 默认值 |
| ------------------- | ------------------- | ------ |
| `CLAUDE_MAX_TOKENS` | 最大输出 token 数   | `1024` |

### 各提供商默认值详情

| 提供商   | `_BASE_URL` 默认值                                | `_MODEL` 默认值       |
| -------- | ------------------------------------------------- | --------------------- |
| DeepSeek | `https://api.deepseek.com/v1`                     | `deepseek-chat`       |
| OpenAI   | `https://api.openai.com/v1`                       | `gpt-4o-mini`         |
| Claude   | `https://api.anthropic.com/v1`                    | `claude-sonnet-4-6`   |
| Gemini   | `https://generativelanguage.googleapis.com/v1beta` | `gemini-1.5-flash`    |
| Custom   | 无默认，必须手动指定                              | 无默认，必须手动指定  |

> **注意**：Claude 使用 Anthropic Messages API (`x-api-key` 头认证），Gemini 使用 `?key=` 查询参数认证，其余均使用 `Authorization: Bearer` 头认证。

---

## API 使用说明

### 公开接口（无需认证）

```bash
# 健康检查 + 服务状态
GET /

# 响应示例
{
  "code": 1,
  "msg": "OCS AI 接口服务运行中 (Cloudflare Workers)",
  "provider": "deepseek",
  "model": "deepseek-chat",
  "stats": { "todayRequests": 42, "totalRequests": 1024 },
  "docs": {
    "search": "https://your-worker.workers.dev/search",
    "admin": "https://your-worker.workers.dev/admin"
  }
}

# 当前 AI 提供商信息
GET /info

# 响应示例
{
  "code": 1,
  "provider": "deepseek",
  "model": "deepseek-chat",
  "baseUrl": "https://api.deepseek.com/v1"
}
```

### 做题接口（需要 API Key）

> 先在管理面板创建 API Key，后续请求在 Header 中携带。

#### 单题解答

```bash
POST /search
Header: X-API-Key: ocs-xxxxxxxxxxxxxxxx
Content-Type: application/json

{
  "title": "以下哪个是中国的首都？",
  "options": "A. 上海\nB. 北京\nC. 广州\nD. 深圳",
  "type": "single"
}
```

| 参数      | 类型   | 必填 | 说明                                          |
| --------- | ------ | ---- | --------------------------------------------- |
| `title`   | string | ✅    | 题目内容                                      |
| `options` | string | ❌    | 选项文本，换行分隔                             |
| `type`    | string | ❌    | 题型：`single`/`multiple`/`judgement`/`completion`/`shortanswer` |

> 也支持 GET 请求：`/search?title=...&options=...&type=...`

#### 批量解答

```bash
POST /search/batch
Header: X-API-Key: ocs-xxxxxxxxxxxxxxxx
Content-Type: application/json

{
  "titles": ["题目1", "题目2", "题目3"],
  "options": ["A. 选项1\nB. 选项2", "", "A. 对\nB. 错"],
  "types": ["single", "completion", "judgement"]
}
```

响应：

```json
{
  "code": 1,
  "results": [
    ["题目1", "B"],
    ["题目2", "填空答案"],
    ["题目3", "正确"]
  ]
}
```

> 数组中 `titles`、`options`、`types` 按索引一一对应。某题调用失败时对应答案为 `null`。

#### 统一响应格式

```json
// 成功
{ "code": 1, "question": "...", "answer": "B" }

// 失败
{ "code": 0, "msg": "错误原因" }
```

### 题目存档接口（需要 API Key）

```bash
# 查询存档列表（支持分页和筛选）
GET /archive?type=single&keyword=首都&page=1&pageSize=20

# 存档统计
GET /archive/stats

# 单条题目详情
GET /archive/:id
```

---

## 管理面板

### 访问方式

浏览器打开 `https://your-worker.workers.dev/admin`，使用管理员账号登录。

### 默认凭据

| 字段     | 默认值     |
| -------- | ---------- |
| 用户名   | `admin`    |
| 密码     | `admin123` |

> ⚠️ **安全提醒**：部署后务必通过 Secrets 修改默认凭据！

### 管理功能

登录后可进行以下操作：

- **仪表盘**：查看服务状态、当前 AI 提供商、请求统计数据
- **API 密钥管理**：创建 / 删除 / 启用 / 禁用 API Key
- **流量监控**：查看每个密钥的流量趋势、全局请求趋势
- **密钥详情**：每个密钥的累计调用量、今日调用量、最后使用时间

### 管理 API（供外部集成）

| 方法     | 路径                          | 说明               | 认证   |
| -------- | ----------------------------- | ------------------ | ------ |
| `POST`   | `/admin/api/login`            | 管理员登录，获取 JWT | 无     |
| `GET`    | `/admin/api/stats`            | 仪表盘统计数据     | JWT    |
| `GET`    | `/admin/api/keys`             | 密钥列表（分页）   | JWT    |
| `POST`   | `/admin/api/keys`             | 创建新密钥         | JWT    |
| `DELETE` | `/admin/api/keys/:id`         | 删除密钥           | JWT    |
| `PUT`    | `/admin/api/keys/:id/toggle`  | 启用/禁用密钥      | JWT    |
| `GET`    | `/admin/api/keys/:id/traffic` | 单密钥流量详情     | JWT    |
| `GET`    | `/admin/api/traffic/trend`    | 全局流量趋势       | JWT    |

#### 登录示例

```bash
POST /admin/api/login
Content-Type: application/json

{ "username": "admin", "password": "admin123" }

# 响应
{ "code": 1, "token": "eyJhbG...", "expiresIn": 86400 }
```

后续管理接口在 Header 中携带：`Authorization: Bearer <token>`

#### 创建密钥示例

```bash
POST /admin/api/keys
Authorization: Bearer <token>
Content-Type: application/json

{ "label": "我的应用" }

# 响应
{
  "code": 1,
  "data": {
    "key": "ocs-abcd1234efgh5678",
    "message": "密钥创建成功，请立即复制保存，后续无法查看完整密钥"
  }
}
```

> ⚠️ 完整密钥仅在此次响应中返回，之后无法再次查看（数据库中只存储哈希值）。

---

## 项目结构

```
ocs-workers/
├── src/
│   ├── index.ts              # 入口 + 路由组装
│   ├── config.ts             # 配置读取（环境变量 → ProviderConfig）
│   ├── types.ts              # TypeScript 类型定义
│   ├── middleware/
│   │   ├── auth.ts           # API Key 认证中间件 (X-API-Key)
│   │   └── admin.ts          # JWT 管理员认证中间件
│   ├── routes/
│   │   ├── public.ts         # 公开路由 (/, /info)
│   │   ├── api.ts            # 做题 API (/search, /search/batch, /archive)
│   │   ├── admin.ts          # 管理 API (/admin/api/*)
│   │   └── dashboard.ts      # 管理面板页面 (HTML)
│   ├── services/
│   │   ├── ai.ts             # AI 调用编排（选择提供商 → 调用 → 返回）
│   │   ├── archive.ts        # 题目存档（增删查）
│   │   ├── db-init.ts        # 数据库自动建表
│   │   ├── keys.ts           # 密钥管理（创建/验证/列表/删除/开关）
│   │   └── traffic.ts        # 流量统计（写入/查询/趋势）
│   └── providers/
│       ├── openai.ts         # OpenAI 兼容接口（含 DeepSeek、Custom）
│       ├── claude.ts         # Claude (Anthropic) 接口
│       └── gemini.ts         # Gemini (Google) 接口
├── migrations/
│   └── 0001_init.sql         # D1 数据库建表迁移
├── dashboard/                # 管理面板前端资源
├── wrangler.toml             # Workers 部署配置
├── .dev.vars.example         # 本地开发环境变量模板
├── tsconfig.json
└── package.json
```

## 请求流程

```
客户端请求
  │
  ├─ /admin ──────────► dashboard.ts ──► 管理面板 HTML 页面
  │
  ├─ /admin/api/* ────► adminAuth (JWT) ──► admin.ts ──► 管理 REST API
  │
  ├─ /search ─────────► apiKeyAuth ──► api.ts ──► ai.ts ──► providers/* ──► AI 接口
  ├─ /search/batch ───► apiKeyAuth ──► api.ts ──► ai.ts ──► providers/* ──► AI 接口
  ├─ /archive ────────► apiKeyAuth ──► api.ts ──► D1 数据库
  │
  └─ /, /info ────────► public.ts ──► 公开信息
```

### 认证方式对比

| 接口                   | 认证方式             | 说明                           |
| ---------------------- | -------------------- | ------------------------------ |
| `/, /info`             | 无                   | 公开访问                       |
| `/search, /archive`    | `X-API-Key` 请求头   | 在管理面板创建 Key 后使用       |
| `/admin`               | 无（页面）           | 需登录表单提交凭据获取 JWT      |
| `/admin/api/*`         | `Authorization: Bearer` | 管理 API，JWT 24 小时有效    |

---

## 常见问题

### Q: 如何切换 AI 提供商？

修改 `wrangler.toml` 中 `OCS_DEFAULT_PROVIDER` 的值，并确保目标提供商的 API Key 和 `_ENABLED=true` 已配置。

### Q: 如何接入 OneAPI / 自定义代理？

使用 `custom` 提供商：

```env
# .dev.vars 或 wrangler secret put
CUSTOM_ENABLED=true
CUSTOM_API_KEY=sk-your-key
CUSTOM_BASE_URL=https://your-proxy.com/v1
CUSTOM_MODEL=gpt-4o-mini
```

然后修改 `wrangler.toml`：

```toml
[vars]
OCS_DEFAULT_PROVIDER = "custom"
```

### Q: API Key 格式是什么？

系统生成的 Key 格式为 `ocs-` 前缀 + 16 位随机十六进制字符，例如 `ocs-abcd1234efgh5678`。

### Q: 默认管理员密码是什么？如何修改？

默认用户名 `admin`，密码 `admin123`。修改方式：

```bash
# 本地开发：编辑 .dev.vars
ADMIN_USERNAME=your-username
ADMIN_PASSWORD=your-strong-password

# 生产环境
npx wrangler secret put ADMIN_USERNAME
npx wrangler secret put ADMIN_PASSWORD
```

### Q: 密钥创建后能再次查看完整的 Key 吗？

不能。完整密钥仅在创建时返回一次，数据库中只存储哈希值。如果丢失，需重新创建。

### Q: 请求被限流吗？

Cloudflare Workers 免费版每日 10 万次请求。本项目本身不额外限流，但可通过管理面板禁用某个 Key。
