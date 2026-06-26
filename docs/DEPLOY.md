# 安康守 部署文档

> 本地开发环境搭建 + 生产环境部署（Railway / Vercel）说明

## 一、本地开发环境

### 1.1 环境要求

| 工具 | 版本要求 | 说明 |
| --- | --- | --- |
| Node.js | `>= 18` | 推荐 LTS 版本（18.x / 20.x） |
| pnpm | `>= 9` | 包管理器，根 `package.json` 已声明 `packageManager: pnpm@9.0.0` |
| Git | 任意 | 拉取代码 |
| 操作系统 | macOS / Linux / Windows | 推荐 macOS / Linux |

验证环境：

```bash
node -v   # v18.x 或更高
pnpm -v   # 9.x 或更高
```

### 1.2 本地启动步骤

#### 步骤 1：安装依赖

在项目根目录执行：

```bash
pnpm install
```

该命令会根据 `pnpm-workspace.yaml` 一次性安装 `backend`、`web-admin`、`web-family` 三个工作区的全部依赖。

#### 步骤 2：配置后端环境变量

复制示例配置并按需修改：

```bash
cp backend/.env.example backend/.env
```

`backend/.env` 默认内容如下（本地开发通常无需修改即可运行）：

```ini
PORT=3001
DB_PATH=./data/ankangshou.db
LLM_API_BASE=https://api.openai.com/v1
LLM_API_KEY=your-key-here
LLM_MODEL=gpt-4o-mini
```

> 如需启用真实的 LLM 语音判定功能，请将 `LLM_API_KEY` 替换为有效的 API Key。Demo 阶段若未配置有效 Key，语音确认将回退为 `unknown` 判定，不影响其余流程。

#### 步骤 3：初始化数据库与种子数据

```bash
pnpm db:seed
```

该命令会：

1. 在 `backend/data/` 下创建 SQLite 数据库文件（`ankangshou.db`）
2. 执行 `backend/src/schema.sql` 建表
3. 写入演示用种子数据（老人、设备、家属、若干历史事件）

#### 步骤 4：启动后端服务

```bash
pnpm dev:backend
```

后端默认监听 **3001** 端口：

- HTTP API：`http://localhost:3001/api/*`
- WebSocket：`ws://localhost:3001/ws`
- 健康检查：`http://localhost:3001/api/health`

#### 步骤 5：启动社区管理后台

```bash
pnpm dev:admin
```

Vite 开发服务器默认监听 **5173** 端口：`http://localhost:5173`

#### 步骤 6：启动家属端

```bash
pnpm dev:family
```

Vite 开发服务器默认监听 **5174** 端口：`http://localhost:5174`

> 三个服务可分别启动、独立热更新。建议开发时开 3 个终端窗口分别运行。

### 1.3 端口一览

| 服务 | 端口 | 访问地址 |
| --- | --- | --- |
| 后端 backend | 3001 | `http://localhost:3001` |
| 管理端 web-admin | 5173 | `http://localhost:5173` |
| 家属端 web-family | 5174 | `http://localhost:5174` |

---

## 二、环境变量说明

后端通过 `backend/.env` 读取配置，全部变量如下：

| 变量名 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `PORT` | 否 | `3001` | 后端 HTTP 监听端口 |
| `DB_PATH` | 否 | `./data/ankangshou.db` | SQLite 数据库文件路径（相对 `backend/` 目录） |
| `LLM_API_BASE` | 否 | `https://api.openai.com/v1` | LLM 服务地址，可替换为兼容 OpenAI 协议的任意服务 |
| `LLM_API_KEY` | 是（启用 LLM 时） | — | LLM API Key |
| `LLM_MODEL` | 否 | `gpt-4o-mini` | 使用的模型名称 |

### 2.1 使用其他 LLM 服务

本项目兼容 OpenAI Chat Completions 协议，可替换为：

- DeepSeek：`LLM_API_BASE=https://api.deepseek.com/v1`，`LLM_MODEL=deepseek-chat`
- 通义千问：`LLM_API_BASE=https://dashscope.aliyuncs.com/compatible-mode/v1`，`LLM_MODEL=qwen-turbo`
- 本地 Ollama：`LLM_API_BASE=http://localhost:11434/v1`，`LLM_MODEL=llama3`

---

## 三、生产环境部署

### 3.1 整体架构

```
┌──────────────┐   ┌──────────────┐
│  web-admin   │   │  web-family  │
│ (Vercel)     │   │ (Vercel)     │
└──────┬───────┘   └──────┬───────┘
       │  HTTPS / WSS     │
       └────────┬─────────┘
                │
        ┌───────▼───────┐
        │   backend     │
        │  (Railway)    │
        │  Node+Express │
        └───────┬───────┘
                │
        ┌───────▼───────┐
        │   SQLite      │
        │  (Volume)     │
        └───────────────┘
```

- **前端**（web-admin / web-family）：部署到 Vercel，按静态站点托管
- **后端**（backend）：部署到 Railway，作为长驻服务运行
- **数据库**：SQLite 文件持久化在 Railway Volume 中

### 3.2 Railway 部署后端

#### 前置准备

1. 注册 [Railway](https://railway.app/) 账号
2. 项目已推送到 GitHub 仓库

#### 部署步骤

1. **新建项目**：在 Railway 控制台点击 `New Project` → `Deploy from GitHub repo`，选择本项目仓库。

2. **设置根目录**：由于仓库是 pnpm monorepo，需将服务根目录指向 `backend`：
   - 进入服务 `Settings` → `Source` → `Root Directory` 填写 `backend`

3. **配置构建命令**（`Settings` → `Build`）：

   ```bash
   pnpm install --frozen-lockfile && pnpm run build
   ```

   > 若 Railway 未识别 pnpm，可在 `Settings` → `Build` 中添加安装命令：`npm i -g pnpm@9`

4. **配置启动命令**（`Settings` → `Deploy` → `Start Command`）：

   ```bash
   pnpm run start
   ```

   > 若 `backend/package.json` 未提供 `start` 脚本，可使用 `node dist/index.js`（需先确认 build 输出目录）。

5. **配置环境变量**（`Variables` 标签页）：

   | 变量 | 值 |
   | --- | --- |
   | `PORT` | Railway 会自动注入 `PORT`，无需手动设置 |
   | `DB_PATH` | `/data/ankangshou.db`（配合 Volume 挂载路径） |
   | `LLM_API_BASE` | 你的 LLM 服务地址 |
   | `LLM_API_KEY` | 你的 LLM API Key |
   | `LLM_MODEL` | 如 `gpt-4o-mini` |

6. **挂载持久化卷**（关键步骤，保证 SQLite 数据不丢失）：
   - 进入服务 `Settings` → `Volumes` → `Add Volume`
   - **Mount path** 填写：`/data`
   - 这一步确保容器重启后数据库文件不会丢失

7. **初始化数据库**：首次部署后，通过 Railway 的 `Exec` 终端执行：

   ```bash
   pnpm run db:seed
   ```

   > 注意 `DB_PATH` 与 Volume 挂载路径一致，否则种子数据写入的是临时文件系统，重启即丢。

8. **获取域名**：在 `Settings` → `Networking` → `Generate Domain`，得到后端公网域名（如 `https://ankangshou-backend.up.railway.app`）。

9. **验证**：访问 `https://<your-domain>/api/health`，应返回 `{"status":"ok","time":"..."}`。

#### Railway 部署注意事项

- **WebSocket**：Railway 默认支持 WebSocket，无需额外配置；前端连接地址需使用 `wss://<domain>/ws`。
- **冷启动**：Railway 免费套餐存在冷启动延迟，首次请求可能较慢。
- **数据库迁移**：当前 Demo 使用 `db:seed` 初始化，生产环境如需保留数据，请勿重复执行 seed。

### 3.3 Vercel 部署前端

web-admin 与 web-family 均为 Vite 构建的 SPA，分别部署为两个独立的 Vercel 项目。

#### 前置准备

1. 注册 [Vercel](https://vercel.com/) 账号
2. 项目已推送到 GitHub 仓库

#### 部署 web-admin

1. 在 Vercel 控制台 `Add New Project` → 导入 GitHub 仓库
2. 配置项目：
   - **Framework Preset**：`Vite`
   - **Root Directory**：`web-admin`
   - **Build Command**：`pnpm run build`（默认即可）
   - **Output Directory**：`dist`（默认即可）
3. **环境变量**（`Settings` → `Environment Variables`）：

   | 变量 | 值 | 说明 |
   | --- | --- | --- |
   | `VITE_API_BASE` | `https://ankangshou-backend.up.railway.app` | 后端 API 地址 |
   | `VITE_WS_URL` | `wss://ankangshou-backend.up.railway.app/ws` | WebSocket 地址 |

   > 具体变量名以 `web-admin/src/lib/api.ts` 与 `useWebSocket.ts` 中读取的环境变量为准。

4. 点击 `Deploy`，部署完成后获得域名（如 `https://ankangshou-admin.vercel.app`）。

#### 部署 web-family

重复上述步骤，将 Root Directory 改为 `web-family`，环境变量保持一致（指向同一后端）。

#### Vercel 部署注意事项

- **pnpm 识别**：Vercel 自动检测 `packageManager` 字段，无需手动安装 pnpm。
- **SPA 路由**：如遇刷新 404，需在项目根目录添加 `vercel.json` 重写规则：

  ```json
  {
    "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
  }
  ```

---

## 四、生产环境注意事项

### 4.1 WebSocket 代理配置

- **Vercel → Railway**：前端通过 `wss://` 直连后端域名，**不经过 Vercel 代理**，因此无需在 Vercel 配置 WebSocket 转发。
- **Railway**：原生支持 WebSocket，但需注意：
  - 连接超时：长时间无消息时 Railway 可能断开空闲连接，建议前端实现心跳/重连机制（`useWebSocket` 已含自动重连）。
  - 协议升级：确保前端使用 `wss://`（HTTPS 站点不允许 `ws://`）。

### 4.2 SQLite 数据持久化

- SQLite 文件必须存放在 Railway **Volume 挂载目录**（如 `/data`），否则容器重启后数据丢失。
- **不适合高并发场景**：SQLite 单写入者模型，Demo 与小规模使用足够；如需扩展，建议迁移至 PostgreSQL（Railway 提供托管 PG）。
- **备份**：可通过 Railway `Exec` 终端执行 `sqlite3 /data/ankangshou.db .dump > backup.sql` 进行备份。

### 4.3 LLM API Key 安全

- 切勿将 `LLM_API_KEY` 提交到代码仓库（`.env` 已在 `.gitignore` 中）。
- 生产环境通过 Railway `Variables` 注入，不会暴露在前端。
- 前端不直接调用 LLM，所有 LLM 请求由后端发起。

### 4.4 跨域（CORS）

- 后端已开启 CORS（允许所有来源，Demo 阶段）。
- 生产环境建议在 `backend/src/index.ts` 中限制 `origin` 为 Vercel 域名白名单。

### 4.5 健康检查与监控

- Railway 可配置 Health Check 路径为 `/api/health`，用于自动重启异常实例。
- 建议为后端服务配置日志告警（Railway 内置日志面板）。

---

## 五、故障排查

| 现象 | 可能原因 | 解决方案 |
| --- | --- | --- |
| 前端无法连接后端 API | `VITE_API_BASE` 未配置或地址错误 | 检查 Vercel 环境变量，确保指向 Railway 域名 |
| WebSocket 连接失败 | 使用了 `ws://` 而非 `wss://` | HTTPS 站点必须使用 `wss://` |
| 数据库重启后数据丢失 | `DB_PATH` 未指向 Volume 挂载路径 | 将 `DB_PATH` 设为 `/data/ankangshou.db` 并挂载 Volume 到 `/data` |
| 语音确认判定始终为 `unknown` | `LLM_API_KEY` 无效或未配置 | 检查 Railway 环境变量，确认 Key 有效 |
| `pnpm db:seed` 报错 | 数据库文件已存在且表已创建 | 删除 `backend/data/ankangshou.db` 后重试 |
| Railway 构建失败 | 未识别 pnpm | 在 Build 命令前加 `npm i -g pnpm@9 &&` |

---

## 六、相关文档

- API 接口文档：见 [API.md](./API.md)
- 项目总览：见根目录 [README.md](../README.md)
