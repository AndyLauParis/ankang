# Tasks

## Phase 1: 项目骨架与基础设施

- [x] Task 1: 初始化 monorepo 项目结构
  - [x] SubTask 1.1: 创建根目录 `package.json`（pnpm workspace）与目录骨架 `backend/` `web-admin/` `web-family/` `simulator/` `docs/`
  - [x] SubTask 1.2: 添加根级 `.gitignore`、`.editorconfig`、`README.md`（仅项目简介与启动说明）
  - [x] SubTask 1.3: 配置 TypeScript 共享配置 `tsconfig.base.json`

- [x] Task 2: 搭建后端服务骨架（backend/）
  - [x] SubTask 2.1: 初始化 Express + TypeScript 项目，安装依赖（express、cors、ws、better-sqlite3、zod、dotenv）
  - [x] SubTask 2.2: 定义数据模型与 SQLite schema（elders、devices、door_events、baselines、anomalies、alerts、users）
  - [x] SubTask 2.3: 实现数据库初始化脚本与种子数据（1 位老人 + 2 个门磁 + 7 天模拟事件）
  - [x] SubTask 2.4: 搭建 WebSocket 广播服务，用于实时推送门磁事件与告警

- [x] Task 3: 搭建前端骨架（web-admin/ 与 web-family/）
  - [x] SubTask 3.1: 用 Vite 初始化 web-admin（React + TS + TailwindCSS + Recharts + react-router）
  - [x] SubTask 3.2: 用 Vite 初始化 web-family（同上技术栈，独立部署）
  - [x] SubTask 3.3: 配置 API 客户端（fetch 封装 + WebSocket 客户端 hook）
  - [x] SubTask 3.4: 实现共享 UI 组件（Layout、Card、Tag、StatCard、EmptyState）

## Phase 2: 后端核心业务

- [x] Task 4: 门磁事件接入 API
  - [x] SubTask 4.1: 实现 `POST /api/events` 接收门磁事件，校验入参（deviceId、door、event、timestamp），持久化
  - [x] SubTask 4.2: 事件入库后通过 WebSocket 广播 `{ type: 'door_event', payload }`
  - [x] SubTask 4.3: 实现 `GET /api/events` 查询事件列表（支持老人 ID、时间范围过滤）

- [x] Task 5: 行为节律建模引擎
  - [x] SubTask 5.1: 实现基线计算算法：按天聚合事件，统计各关键节点（起床、出门、回家、就寝）的时间分布（均值、标准差、5%-95% 分位数）
  - [x] SubTask 5.2: 实现 `POST /api/baselines/rebuild` 触发基线重建
  - [x] SubTask 5.3: 实现 `GET /api/baselines/:elderId` 返回当前基线
  - [x] SubTask 5.4: 滚动更新策略：每次新事件入库后异步更新基线（去重 + 滑动窗口 30 天）

- [x] Task 6: 异常检测引擎
  - [x] SubTask 6.1: 实现规则引擎：长时间无活动（>2h）、关键节点缺失（11 点未起床）、异常时段活动（深夜频繁）
  - [x] SubTask 6.2: 事件入库后触发异常检测，命中规则则创建 anomaly 记录
  - [x] SubTask 6.3: 实现 `GET /api/anomalies` 查询异常列表
  - [x] SubTask 6.4: 异常创建后通过 WebSocket 广播 `{ type: 'anomaly', payload }`

- [x] Task 7: 语音确认与分级告警
  - [x] SubTask 7.1: 异常触发后创建 voice_check 记录（状态 pending），广播 `{ type: 'voice_check_start' }`
  - [x] SubTask 7.2: 实现 `POST /api/voice-checks/:id/respond` 接收老人回复（Phase 1 模拟输入），用 LLM 判断语义是否安全
  - [x] SubTask 7.3: 语音确认超时（5 分钟）或回复异常 → 创建一级告警，推送家属
  - [x] SubTask 7.4: 一级告警 30 分钟未确认 → 自动升级二级，推送社区网格员
  - [x] SubTask 7.5: 连续两次无响应 → 标记三级（建议拨 120）
  - [x] SubTask 7.6: 告警状态变更通过 WebSocket 广播

- [x] Task 8: 老人与告警管理 API
  - [x] SubTask 8.1: `GET /api/elders` 老人列表（含状态汇总）
  - [x] SubTask 8.2: `GET /api/elders/:id` 老人详情（含设备、家属、最近活动）
  - [x] SubTask 8.3: `GET /api/alerts` 告警列表（支持状态过滤）
  - [x] SubTask 8.4: `POST /api/alerts/:id/ack` 网格员认领
  - [x] SubTask 8.5: `POST /api/alerts/:id/resolve` 网格员处置关闭

## Phase 3: 前端实现

- [x] Task 9: 门磁事件模拟器（simulator/，并入 web-admin 的一个页面）
  - [x] SubTask 9.1: 模拟器界面：两个门磁卡片（卧室门、大门），点击切换开/关状态
  - [x] SubTask 9.2: 事件时间线实时展示（WebSocket 推送）
  - [x] SubTask 9.3: 快捷脚本按钮："模拟正常一天"、"模拟异常（11 点未起床）"、"模拟深夜频繁活动"

- [x] Task 10: web-admin 社区管理后台
  - [x] SubTask 10.1: 布局与导航（侧边栏：概览、老人、告警、统计）
  - [x] SubTask 10.2: 概览页：辖区老人状态汇总卡片 + 今日告警列表
  - [x] SubTask 10.3: 老人列表页：状态标签（正常/关注/告警中）、搜索、分页
  - [x] SubTask 10.4: 老人详情页：基本信息、设备列表、活动时间线、节律热力图、历史告警
  - [x] SubTask 10.5: 告警工单页：列表 + 详情抽屉（认领、处置、关闭）
  - [x] SubTask 10.6: 统计页：告警数趋势、响应时长分布、覆盖率

- [x] Task 11: web-family 家属端
  - [x] SubTask 11.1: 首页：绑定老人当日概况卡片（起床时间、出门次数、最近活动、当前状态）
  - [x] SubTask 11.2: 节律图表页：7 天活动热力图 + 基线对比图
  - [x] SubTask 11.3: 告警通知页：告警列表 + 详情 + 一键确认
  - [x] SubTask 11.4: 语音确认弹窗：当收到 voice_check 事件时弹窗，输入框模拟老人回复

- [x] Task 12: 数据可视化组件
  - [x] SubTask 12.1: 活动热力图组件（24h × 7d 网格，颜色深浅表示活动强度）
  - [x] SubTask 12.2: 事件时间线组件（横向时间轴 + 事件标记）
  - [x] SubTask 12.3: 基线对比图组件（实际事件点 vs 基线窗口）
  - [x] SubTask 12.4: 异常高亮覆盖层

## Phase 4: 集成与验收

- [x] Task 13: 端到端 Demo 脚本验证
  - [x] SubTask 13.1: 编写"王阿姨的一天"Demo 脚本数据（覆盖正常 + 异常场景）
  - [x] SubTask 13.2: 验证完整链路：模拟器事件 → 节律更新 → 异常检测 → 语音确认 → 分级告警 → 家属/网格员收到
  - [x] SubTask 13.3: 验证误报抑制路径：老人回复"我没事" → 异常解除

- [x] Task 14: 部署与文档
  - [ ] SubTask 14.1: 后端部署到 Railway，配置环境变量（需用户实际账号操作）
  - [ ] SubTask 14.2: 前端部署到 Vercel，配置 API 代理（需用户实际账号操作）
  - [x] SubTask 14.3: 编写 `docs/API.md` 接口文档
  - [x] SubTask 14.4: 编写 `docs/DEPLOY.md` 部署说明
  - [x] SubTask 14.5: 更新根 `README.md` 添加在线 Demo 链接（占位待部署后填写）

# Task Dependencies
- Task 2、Task 3 依赖 Task 1（项目骨架）
- Task 4-8 依赖 Task 2（后端骨架）
- Task 9-12 依赖 Task 3（前端骨架）与 Task 4-8（后端 API）
- Task 13 依赖 Task 9-12 全部完成
- Task 14 依赖 Task 13 验证通过
- 可并行：Task 2 与 Task 3；Task 5、6、7、8 在 Task 4 完成后可部分并行
