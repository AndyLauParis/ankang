# Checklist

## 项目骨架
- [x] monorepo 目录结构完整（backend/ web-admin/ web-family/ simulator/ docs/）
- [x] TypeScript 共享配置就绪
- [x] 根级 README 含项目简介与启动说明

## 后端
- [x] Express + TypeScript 服务可启动
- [x] SQLite schema 包含 elders、devices、door_events、baselines、anomalies、alerts、voice_checks、users 表
- [x] 种子数据包含 1 位老人 + 2 个门磁 + 至少 7 天模拟事件
- [x] WebSocket 广播门磁事件与告警状态变更
- [x] `POST /api/events` 接收并持久化门磁事件，校验入参
- [x] `GET /api/events` 支持老人 ID 与时间范围过滤
- [x] 行为节律基线算法输出各关键节点的时间窗口（均值、标准差、分位数）
- [x] `POST /api/baselines/rebuild` 可触发重建
- [x] `GET /api/baselines/:elderId` 返回当前基线
- [x] 异常检测规则覆盖：长时间无活动、关键节点缺失、异常时段活动
- [x] 异常创建后通过 WebSocket 广播
- [x] 语音确认记录创建后广播 `voice_check_start`
- [x] `POST /api/voice-checks/:id/respond` 接收回复并用 LLM 判断语义
- [x] 一级告警在语音超时或回复异常时自动创建
- [x] 二级告警在一级 30 分钟未确认时自动升级
- [x] 三级告警在连续两次无响应时标记"建议拨 120"
- [x] 老人与告警管理 API（列表、详情、认领、处置）完整

## 前端 — 模拟器
- [x] 模拟器界面含卧室门、大门两个门磁卡片
- [x] 点击切换开/关状态并产生与真实门磁相同协议的事件
- [x] 事件时间线实时展示
- [x] 快捷脚本按钮可一键模拟正常/异常场景

## 前端 — 社区管理后台（web-admin）
- [x] 布局含侧边栏导航（概览、老人、告警、统计）
- [x] 概览页展示辖区老人状态汇总与今日告警
- [x] 老人列表页含状态标签、搜索、分页
- [x] 老人详情页含基本信息、设备、活动时间线、节律热力图、历史告警
- [x] 告警工单页支持认领、处置、关闭
- [x] 统计页展示告警趋势、响应时长、覆盖率

## 前端 — 家属端（web-family）
- [x] 首页展示绑定老人当日概况（起床时间、出门次数、最近活动、状态）
- [x] 节律图表页含 7 天热力图与基线对比图
- [x] 告警通知页含列表、详情、一键确认
- [x] 收到 voice_check 事件时弹窗，可输入模拟老人回复

## 数据可视化
- [x] 活动热力图组件（24h × 7d）
- [x] 事件时间线组件
- [x] 基线对比图组件
- [x] 异常事件高亮标注

## 端到端验证
- [x] "王阿姨的一天"Demo 脚本数据就绪
- [x] 完整链路验证：事件 → 节律 → 异常 → 语音 → 告警 → 家属/网格员
- [x] 误报抑制路径验证：老人回复"我没事" → 异常解除

## 部署与文档
- [ ] 后端部署到 Railway（需用户实际账号操作）
- [ ] 前端部署到 Vercel（需用户实际账号操作）
- [x] `docs/API.md` 接口文档完整
- [x] `docs/DEPLOY.md` 部署说明完整
- [x] 根 README 含在线 Demo 链接（占位待部署后填写）
