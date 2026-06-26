# 安康守 API 文档

> 独居老人安全守护系统 — 后端 HTTP / WebSocket 接口说明

## 一、项目简介

安康守是一套面向独居老人的安全守护系统，通过门磁传感器采集老人日常活动事件，由后端学习行为节律（基线），在检测到异常时自动发起语音确认，并按风险等级触发告警与家属通知。

本文档定义了后端服务对外暴露的全部 HTTP 接口与 WebSocket 消息协议，供管理端（web-admin）、家属端（web-family）以及模拟器/第三方集成方使用。

## 二、基础信息

| 项目 | 说明 |
| --- | --- |
| 协议 | HTTP/1.1（生产环境建议 HTTPS）+ WebSocket |
| BaseURL（本地开发） | `http://localhost:3001` |
| BaseURL（生产） | 部署后由 Railway 提供的域名，例如 `https://ankangshou-backend.up.railway.app` |
| WebSocket（本地） | `ws://localhost:3001/ws` |
| WebSocket（生产） | `wss://<backend-domain>/ws` |
| 数据格式 | `application/json; charset=utf-8` |
| 时间格式 | ISO 8601 字符串（如 `2026-06-18T08:30:00.000Z`）或 Unix 毫秒时间戳 |
| 认证方式 | **Demo 阶段无认证**，所有接口可直接调用；生产环境后续将引入 Bearer Token |

> ⚠️ 当前为 Demo 阶段，未启用鉴权。涉及 `userId` 的接口（如告警确认/解除）直接在请求体中传入用户标识即可。

## 三、数据模型

### 3.1 DoorEvent（门磁事件）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 事件唯一 ID |
| `elder_id` | string | 关联老人 ID |
| `device_id` | string | 设备 ID |
| `door` | enum | 门位置：`bedroom`（卧室）/ `entrance`（入户门） |
| `event` | enum | 动作：`open`（开门）/ `close`（关门） |
| `timestamp` | number | 事件发生时间（Unix 毫秒） |
| `created_at` | string | 入库时间（ISO 8601） |

### 3.2 Elder（老人）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 老人唯一 ID |
| `name` | string | 姓名 |
| `age` | number | 年龄 |
| `gender` | string | 性别 |
| `address` | string | 居住地址 |
| `community_id` | string | 所属社区 ID |
| `family_user_id` | string | 关联家属用户 ID |
| `status` | enum | 状态：`normal`（正常）/ `watch`（关注）/ `alert`（告警） |
| `created_at` | string | 创建时间（ISO 8601） |

### 3.3 Alert（告警）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 告警唯一 ID |
| `elder_id` | string | 关联老人 ID |
| `anomaly_id` | string \| null | 关联异常记录 ID |
| `voice_check_id` | string \| null | 关联语音确认 ID |
| `level` | enum | 告警等级：`1`（低）/ `2`（中）/ `3`（高） |
| `status` | enum | 状态：`pending`（待处理）/ `acked`（已确认）/ `resolved`（已解除） |
| `message` | string | 告警描述 |
| `suggested_action` | string | 建议处置动作 |
| `created_at` | string | 创建时间 |
| `acked_at` | string \| null | 确认时间 |
| `resolved_at` | string \| null | 解除时间 |
| `ack_by` | string \| null | 确认人 |
| `resolved_by` | string \| null | 解除人 |
| `resolution_note` | string \| null | 解除备注 |

### 3.4 Baseline（行为基线）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 基线唯一 ID |
| `elder_id` | string | 关联老人 ID |
| `node_key` | enum | 行为节点：`wake_up`（起床）/ `go_out`（出门）/ `come_home`（回家）/ `sleep`（入睡） |
| `mean_minutes` | number | 发生时间均值（分钟，相对当日 0 点） |
| `std_minutes` | number | 标准差（分钟） |
| `p5_minutes` | number | 5 分位数（分钟） |
| `p95_minutes` | number | 95 分位数（分钟） |
| `sample_count` | number | 样本数 |
| `updated_at` | string | 最近更新时间 |

### 3.5 Anomaly（异常记录）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 异常唯一 ID |
| `elder_id` | string | 关联老人 ID |
| `type` | enum | 类型：`long_inactive`（长时间无活动）/ `missing_node`（关键节点缺失）/ `abnormal_period`（异常时段活动） |
| `description` | string | 异常描述 |
| `detected_at` | string | 检测时间 |
| `status` | enum | 状态：`pending`（待处理）/ `resolved`（已解决）/ `false_alarm`（误报） |
| `resolved_at` | string \| null | 解决时间 |

### 3.6 VoiceCheck（语音确认）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 语音确认唯一 ID |
| `anomaly_id` | string | 关联异常 ID |
| `elder_id` | string | 关联老人 ID |
| `status` | enum | 状态：`pending`（待响应）/ `responded`（已响应）/ `timeout`（超时） |
| `question` | string | 向老人提出的问题 |
| `response` | string \| null | 老人语音回复内容 |
| `llm_judgment` | enum \| null | LLM 判定：`safe`（安全）/ `unsafe`（不安全）/ `unknown`（无法判定）/ `null` |
| `created_at` | string | 创建时间 |
| `responded_at` | string \| null | 响应时间 |
| `timeout_at` | string \| null | 超时时间 |

## 四、HTTP 接口

### 4.1 健康检查

#### `GET /api/health`

返回服务健康状态，可用于探活。

**请求参数**：无

**响应示例**：

```json
{
  "status": "ok",
  "time": "2026-06-18T08:30:00.000Z"
}
```

---

### 4.2 门磁事件

#### 4.2.1 `POST /api/events`

上报门磁事件。后端会触发事件处理流水线：更新今日活动摘要、检测异常、必要时发起语音确认与告警。

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `deviceId` | string | 是 | 设备 ID |
| `door` | enum | 是 | `bedroom` / `entrance` |
| `event` | enum | 是 | `open` / `close` |
| `timestamp` | number | 否 | 事件时间戳（毫秒），缺省取服务端当前时间 |

**请求示例**：

```json
{
  "deviceId": "dev-wang-001",
  "door": "entrance",
  "event": "open",
  "timestamp": 1718697600000
}
```

**响应示例**（返回写入后的 DoorEvent）：

```json
{
  "id": "evt_1718697600000_abc",
  "elder_id": "elder-001",
  "device_id": "dev-wang-001",
  "door": "entrance",
  "event": "open",
  "timestamp": 1718697600000,
  "created_at": "2026-06-18T08:00:00.000Z"
}
```

#### 4.2.2 `GET /api/events`

按条件查询历史事件列表。

**Query 参数**：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `elderId` | string | 否 | 老人 ID |
| `from` | number | 否 | 起始时间（毫秒） |
| `to` | number | 否 | 结束时间（毫秒） |
| `limit` | number | 否 | 返回条数上限，默认 100 |

**响应示例**：

```json
{
  "items": [
    {
      "id": "evt_001",
      "elder_id": "elder-001",
      "device_id": "dev-wang-001",
      "door": "entrance",
      "event": "open",
      "timestamp": 1718697600000,
      "created_at": "2026-06-18T08:00:00.000Z"
    }
  ],
  "total": 1
}
```

#### 4.2.3 `GET /api/events/latest`

获取某老人最近若干条事件，用于首页时间线展示。

**Query 参数**：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `elderId` | string | 是 | 老人 ID |

**响应示例**：

```json
{
  "items": [
    {
      "id": "evt_010",
      "elder_id": "elder-001",
      "device_id": "dev-wang-001",
      "door": "bedroom",
      "event": "close",
      "timestamp": 1718701200000,
      "created_at": "2026-06-18T09:00:00.000Z"
    }
  ]
}
```

---

### 4.3 老人管理

#### 4.3.1 `GET /api/elders`

查询老人列表，支持按状态、社区、关键字筛选，并返回汇总信息。

**Query 参数**：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `status` | enum | 否 | `normal` / `watch` / `alert` |
| `communityId` | string | 否 | 社区 ID |
| `q` | string | 否 | 姓名/地址模糊搜索 |

**响应示例**：

```json
{
  "items": [
    {
      "id": "elder-001",
      "name": "王阿姨",
      "age": 78,
      "gender": "female",
      "address": "幸福社区 3 栋 201",
      "community_id": "comm-001",
      "family_user_id": "user-fam-001",
      "status": "normal",
      "created_at": "2026-06-01T00:00:00.000Z"
    }
  ],
  "summary": {
    "total": 12,
    "normal": 9,
    "watch": 2,
    "alert": 1
  }
}
```

#### 4.3.2 `GET /api/elders/:id`

获取老人详情，聚合设备、家属、最近事件与今日活动摘要。

**路径参数**：

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 老人 ID |

**响应示例**：

```json
{
  "elder": {
    "id": "elder-001",
    "name": "王阿姨",
    "age": 78,
    "gender": "female",
    "address": "幸福社区 3 栋 201",
    "community_id": "comm-001",
    "family_user_id": "user-fam-001",
    "status": "normal",
    "created_at": "2026-06-01T00:00:00.000Z"
  },
  "devices": [
    { "id": "dev-wang-001", "door": "entrance" },
    { "id": "dev-wang-002", "door": "bedroom" }
  ],
  "families": [
    { "id": "user-fam-001", "name": "王小明", "phone": "138****0000" }
  ],
  "recentEvents": [
    {
      "id": "evt_010",
      "elder_id": "elder-001",
      "device_id": "dev-wang-002",
      "door": "bedroom",
      "event": "close",
      "timestamp": 1718701200000,
      "created_at": "2026-06-18T09:00:00.000Z"
    }
  ],
  "todaySummary": {
    "wake_up": "06:30",
    "go_out": null,
    "come_home": null,
    "sleep": null,
    "eventCount": 14
  }
}
```

---

### 4.4 告警管理

#### 4.4.1 `GET /api/alerts`

查询告警列表。

**Query 参数**：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `status` | enum | 否 | `pending` / `acked` / `resolved` |
| `level` | enum | 否 | `1` / `2` / `3` |
| `elderId` | string | 否 | 老人 ID |
| `limit` | number | 否 | 返回条数上限 |

**响应示例**：

```json
{
  "items": [
    {
      "id": "alert-001",
      "elder_id": "elder-001",
      "anomaly_id": "ano-001",
      "voice_check_id": "vc-001",
      "level": 2,
      "status": "pending",
      "message": "老人 2 小时未活动，且语音确认未响应",
      "suggested_action": "请家属电话联系老人确认安全",
      "created_at": "2026-06-18T10:00:00.000Z",
      "acked_at": null,
      "resolved_at": null,
      "ack_by": null,
      "resolved_by": null,
      "resolution_note": null
    }
  ],
  "total": 1
}
```

#### 4.4.2 `POST /api/alerts/:id/ack`

确认（认领）告警，状态由 `pending` → `acked`。

**路径参数**：`id` 告警 ID

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `userId` | string | 是 | 操作人用户 ID |

**请求示例**：

```json
{ "userId": "user-fam-001" }
```

**响应示例**：返回更新后的 Alert 对象（同 4.4.1 中的 item 结构）。

#### 4.4.3 `POST /api/alerts/:id/resolve`

解除告警，状态由 `acked` → `resolved`。

**路径参数**：`id` 告警 ID

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `userId` | string | 是 | 操作人用户 ID |
| `resolutionNote` | string | 是 | 解除备注（如"已电话确认老人安全"） |

**请求示例**：

```json
{
  "userId": "user-fam-001",
  "resolutionNote": "已电话确认老人安全，外出散步中"
}
```

**响应示例**：返回更新后的 Alert 对象。

---

### 4.5 行为基线

#### 4.5.1 `GET /api/baselines/:elderId`

获取某老人的全部行为基线节点。

**路径参数**：`elderId` 老人 ID

**响应示例**：

```json
{
  "items": [
    {
      "id": "bl-001",
      "elder_id": "elder-001",
      "node_key": "wake_up",
      "mean_minutes": 390,
      "std_minutes": 25,
      "p5_minutes": 360,
      "p95_minutes": 420,
      "sample_count": 14,
      "updated_at": "2026-06-18T00:00:00.000Z"
    }
  ]
}
```

#### 4.5.2 `POST /api/baselines/rebuild`

基于历史事件重新计算指定老人的行为基线。

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `elderId` | string | 是 | 老人 ID |

**请求示例**：

```json
{ "elderId": "elder-001" }
```

**响应示例**：

```json
{
  "ok": true,
  "baselines": [
    {
      "id": "bl-001",
      "elder_id": "elder-001",
      "node_key": "wake_up",
      "mean_minutes": 390,
      "std_minutes": 25,
      "p5_minutes": 360,
      "p95_minutes": 420,
      "sample_count": 14,
      "updated_at": "2026-06-18T00:00:00.000Z"
    }
  ]
}
```

---

### 4.6 异常记录

#### `GET /api/anomalies`

查询异常记录列表。

**Query 参数**：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `elderId` | string | 否 | 老人 ID |
| `status` | enum | 否 | `pending` / `resolved` / `false_alarm` |
| `limit` | number | 否 | 返回条数上限 |

**响应示例**：

```json
{
  "items": [
    {
      "id": "ano-001",
      "elder_id": "elder-001",
      "type": "long_inactive",
      "description": "入户门自 08:00 起未活动，已超过 2 小时",
      "detected_at": "2026-06-18T10:00:00.000Z",
      "status": "pending",
      "resolved_at": null
    }
  ],
  "total": 1
}
```

---

### 4.7 语音确认

#### 4.7.1 `GET /api/voice-checks`

查询语音确认记录列表。

**Query 参数**：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `elderId` | string | 否 | 老人 ID |
| `status` | enum | 否 | `pending` / `responded` / `timeout` |
| `limit` | number | 否 | 返回条数上限 |

**响应示例**：

```json
{
  "items": [
    {
      "id": "vc-001",
      "anomaly_id": "ano-001",
      "elder_id": "elder-001",
      "status": "pending",
      "question": "王阿姨您好，请问您现在身体感觉怎么样？",
      "response": null,
      "llm_judgment": null,
      "created_at": "2026-06-18T10:00:30.000Z",
      "responded_at": null,
      "timeout_at": "2026-06-18T10:05:30.000Z"
    }
  ],
  "total": 1
}
```

#### 4.7.2 `POST /api/voice-checks/:id/respond`

提交老人语音回复，由 LLM 判定安全状态。

**路径参数**：`id` 语音确认 ID

**请求体**：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `response` | string | 是 | 老人语音转写后的回复文本 |

**请求示例**：

```json
{ "response": "我没事，刚在厨房做饭呢" }
```

**响应示例**：

```json
{
  "id": "vc-001",
  "anomaly_id": "ano-001",
  "elder_id": "elder-001",
  "status": "responded",
  "question": "王阿姨您好，请问您现在身体感觉怎么样？",
  "response": "我没事，刚在厨房做饭呢",
  "llm_judgment": "safe",
  "created_at": "2026-06-18T10:00:30.000Z",
  "responded_at": "2026-06-18T10:02:10.000Z",
  "timeout_at": "2026-06-18T10:05:30.000Z"
}
```

---

## 五、WebSocket 协议

### 5.1 连接

- 本地：`ws://localhost:3001/ws`
- 生产：`wss://<backend-domain>/ws`

连接建立后，服务端会持续推送实时事件消息，客户端无需发送订阅指令。

### 5.2 消息格式

所有 WebSocket 消息均为 JSON 文本帧，统一结构如下：

```json
{
  "type": "<message-type>",
  "payload": { },
  "timestamp": "2026-06-18T10:00:00.000Z"
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `type` | string | 消息类型，见 5.3 |
| `payload` | object | 消息载荷，结构与对应数据模型一致 |
| `timestamp` | string | 服务端发送时间（ISO 8601） |

### 5.3 消息类型

| `type` | 触发时机 | `payload` 内容 |
| --- | --- | --- |
| `door_event` | 收到新的门磁事件 | DoorEvent 对象 |
| `anomaly` | 检测到行为异常 | Anomaly 对象 |
| `voice_check_start` | 发起语音确认 | VoiceCheck 对象（status=pending） |
| `voice_check_responded` | 老人完成语音回复 | VoiceCheck 对象（status=responded） |
| `voice_check_timeout` | 语音确认超时未响应 | VoiceCheck 对象（status=timeout） |
| `alert_created` | 新告警生成 | Alert 对象 |
| `alert_escalated` | 告警等级升级（如超时未确认） | Alert 对象（含升级后 level） |

### 5.4 消息示例

**门磁事件**：

```json
{
  "type": "door_event",
  "payload": {
    "id": "evt_010",
    "elder_id": "elder-001",
    "device_id": "dev-wang-001",
    "door": "entrance",
    "event": "open",
    "timestamp": 1718697600000,
    "created_at": "2026-06-18T08:00:00.000Z"
  },
  "timestamp": "2026-06-18T08:00:00.100Z"
}
```

**告警生成**：

```json
{
  "type": "alert_created",
  "payload": {
    "id": "alert-001",
    "elder_id": "elder-001",
    "anomaly_id": "ano-001",
    "voice_check_id": "vc-001",
    "level": 2,
    "status": "pending",
    "message": "老人 2 小时未活动，且语音确认未响应",
    "suggested_action": "请家属电话联系老人确认安全",
    "created_at": "2026-06-18T10:00:00.000Z"
  },
  "timestamp": "2026-06-18T10:00:00.100Z"
}
```

---

## 六、错误码说明

所有错误响应统一返回如下结构：

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "deviceId is required"
  }
}
```

| HTTP 状态码 | `code` | 触发场景 |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | 请求参数/请求体校验失败（必填字段缺失、枚举值非法等） |
| 404 | `NOT_FOUND` | 资源不存在（如 `elderId` / `alertId` 找不到） |
| 409 | `STATE_CONFLICT` | 状态冲突（如对已 `resolved` 的告警再次 `ack`、对已 `responded` 的语音确认再次回复） |
| 500 | `INTERNAL_ERROR` | 服务端内部异常（数据库、LLM 调用失败等） |

### 400 示例

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "door must be one of: bedroom, entrance"
  }
}
```

### 404 示例

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "elder elder-999 not found"
  }
}
```

### 409 示例

```json
{
  "error": {
    "code": "STATE_CONFLICT",
    "message": "alert alert-001 is already resolved, cannot ack"
  }
}
```

---

## 七、附录

### 7.1 状态机

**告警状态流转**：

```
pending ──ack──▶ acked ──resolve──▶ resolved
   │
   └──(超时未确认可触发升级)──▶ alert_escalated（level 提升）
```

**语音确认状态流转**：

```
pending ──respond──▶ responded
   │
   └──(超时)──▶ timeout
```

**异常记录状态流转**：

```
pending ──▶ resolved / false_alarm
```

### 7.2 告警等级说明

| level | 含义 | 触发条件示例 |
| --- | --- | --- |
| 1 | 低 | 行为偏离基线，但语音确认判定为安全 |
| 2 | 中 | 异常 + 语音确认未响应或判定为 unknown |
| 3 | 高 | 异常 + 语音确认判定为 unsafe，或长时间无活动且无响应 |

### 7.3 相关文档

- 部署说明：见 [DEPLOY.md](./DEPLOY.md)
- 项目总览：见根目录 [README.md](../README.md)
