// 异常检测引擎（Task 6）
// 基于门磁事件与行为基线，检测三类异常：
//   1. long_inactive  - 长时间无活动（距上一条事件超过 2 小时）
//   2. missing_node   - 关键节点缺失（已过基线最晚起床时间仍无 bedroom open）
//   3. abnormal_period - 异常时段活动（深夜 23:00-05:00 大门打开）
// 命中后写入 anomalies 表（status='pending'），并通过 WebSocket 广播。
// 同一老人同一天同一类型异常不重复创建（查重）。

import { db } from '../db.js';
import { broadcast } from '../ws.js';
import type { Anomaly, DoorEvent } from '../types.js';

// 异常类型
type AnomalyType = 'long_inactive' | 'missing_node' | 'abnormal_period';

// 规则 1 阈值：2 小时（毫秒）
const LONG_INACTIVE_THRESHOLD_MS = 2 * 60 * 60 * 1000;

// 规则 2 容忍时间：基线 p95 之后再宽限 60 分钟
const MISSING_NODE_TOLERANCE_MINUTES = 60;

// 规则 3 深夜时段：[23, 24) ∪ [0, 5)
const ABNORMAL_PERIOD_HOURS = new Set([23, 0, 1, 2, 3, 4]);

// 将时间戳格式化为 HH:MM（本地时区）
function formatHHMM(timestamp: number): string {
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

// 获取时间戳对应的"自然日 00:00"时间戳（本地时区）
function getDayStart(timestamp: number): number {
  const d = new Date(timestamp);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// 将分钟数（0-1439）转换为今日时间戳
function minutesToTodayTimestamp(minutes: number): number {
  const dayStart = getDayStart(Date.now());
  return dayStart + minutes * 60 * 1000;
}

// 将分钟数（0-1439）格式化为 HH:MM
function minutesToHHMM(minutes: number): string {
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

// 查询今日是否已存在指定类型的异常
// statusFilter 为 undefined 时表示不限状态（通用查重），否则仅匹配该状态
function hasAnomalyToday(
  elderId: number,
  type: AnomalyType,
  statusFilter?: Anomaly['status']
): boolean {
  const dayStart = getDayStart(Date.now());
  const conditions = ['elder_id = ?', 'type = ?', 'detected_at >= ?'];
  const params: (number | string)[] = [elderId, type, dayStart];
  if (statusFilter) {
    conditions.push('status = ?');
    params.push(statusFilter);
  }
  const row = db
    .prepare(
      `SELECT id FROM anomalies WHERE ${conditions.join(' AND ')} LIMIT 1`
    )
    .get(...params) as { id: number } | undefined;
  return row !== undefined;
}

// 插入异常记录并广播
function createAnomaly(
  elderId: number,
  type: AnomalyType,
  description: string
): Anomaly {
  const now = Date.now();
  const info = db
    .prepare(
      `INSERT INTO anomalies (elder_id, type, description, detected_at, status)
       VALUES (?, ?, ?, ?, 'pending')`
    )
    .run(elderId, type, description, now);
  const anomaly = db
    .prepare('SELECT * FROM anomalies WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as Anomaly;
  // 实时广播给前端
  broadcast('anomaly', anomaly);
  return anomaly;
}

// 规则 1：长时间无活动
// 检查当前事件与上一条事件的时间差是否超过 2 小时
// 仅在老人已有基线时启用（避免冷启动误报）
function checkLongInactive(event: DoorEvent): Anomaly | null {
  // 冷启动保护：老人无任何基线时跳过
  const baselineCount = (
    db
      .prepare('SELECT COUNT(*) AS count FROM baselines WHERE elder_id = ?')
      .get(event.elder_id) as { count: number }
  ).count;
  if (baselineCount === 0) return null;

  // 查询当前事件之前的上一条事件（按 timestamp 降序第 2 条，含当前事件）
  const rows = db
    .prepare(
      `SELECT * FROM door_events
       WHERE elder_id = ? AND timestamp <= ?
       ORDER BY timestamp DESC
       LIMIT 2`
    )
    .all(event.elder_id, event.timestamp) as DoorEvent[];

  // 至少要有 2 条事件（当前 + 上一条）才能计算时间差
  if (rows.length < 2) return null;

  const prevEvent = rows[1];
  const gapMs = event.timestamp - prevEvent.timestamp;
  if (gapMs <= LONG_INACTIVE_THRESHOLD_MS) return null;

  // 通用查重：同一老人今日同类型异常不重复创建
  if (hasAnomalyToday(event.elder_id, 'long_inactive')) return null;

  const hours = (gapMs / (60 * 60 * 1000)).toFixed(1);
  const description = `距上次活动 ${hours} 小时未检测到门磁活动，超过 2 小时阈值`;
  return createAnomaly(event.elder_id, 'long_inactive', description);
}

// 规则 2：关键节点缺失（wake_up）
// 当前时间已过基线 wake_up 的 p95_minutes + 60 分钟，且今日尚无 bedroom open
function checkMissingNode(event: DoorEvent): Anomaly | null {
  // 获取 wake_up 基线
  const baseline = db
    .prepare(
      `SELECT * FROM baselines WHERE elder_id = ? AND node_key = 'wake_up'`
    )
    .get(event.elder_id) as
    | { p95_minutes: number; sample_count: number }
    | undefined;
  if (!baseline || baseline.sample_count === 0) return null;

  // 今日预期最晚起床时间 = 今日 00:00 + p95_minutes + 60 分钟
  const latestWakeTs = minutesToTodayTimestamp(
    baseline.p95_minutes + MISSING_NODE_TOLERANCE_MINUTES
  );
  const now = Date.now();
  if (now <= latestWakeTs) return null;

  // 今日是否已有 bedroom open 事件
  const dayStart = getDayStart(now);
  const bedroomOpenToday = (
    db
      .prepare(
        `SELECT id FROM door_events
         WHERE elder_id = ? AND door = 'bedroom' AND event = 'open'
           AND timestamp >= ?
         LIMIT 1`
      )
      .get(event.elder_id, dayStart) as { id: number } | undefined
  ) !== undefined;
  if (bedroomOpenToday) return null;

  // 查重：今日已有 pending 状态的同类型异常则跳过
  if (hasAnomalyToday(event.elder_id, 'missing_node', 'pending')) return null;

  const description = `今日已过 ${formatHHMM(now)} 仍未检测到起床活动（基线最晚 ${minutesToHHMM(
    baseline.p95_minutes + MISSING_NODE_TOLERANCE_MINUTES
  )}）`;
  return createAnomaly(event.elder_id, 'missing_node', description);
}

// 规则 3：异常时段活动
// 深夜（23:00-05:00）出现 entrance open 事件
function checkAbnormalPeriod(event: DoorEvent): Anomaly | null {
  if (event.door !== 'entrance' || event.event !== 'open') return null;

  const hour = new Date(event.timestamp).getHours();
  if (!ABNORMAL_PERIOD_HOURS.has(hour)) return null;

  // 通用查重：同一老人今日同类型异常不重复创建
  if (hasAnomalyToday(event.elder_id, 'abnormal_period')) return null;

  const description = `深夜 ${formatHHMM(event.timestamp)} 检测到大门打开活动`;
  return createAnomaly(event.elder_id, 'abnormal_period', description);
}

// 异常检测主入口：对单条门磁事件依次执行三条规则
// 返回本次新创建的异常数组（已命中并入库的）
export async function detectAnomalies(event: DoorEvent): Promise<Anomaly[]> {
  const created: Anomaly[] = [];

  const checks = [checkLongInactive, checkMissingNode, checkAbnormalPeriod];
  for (const check of checks) {
    try {
      const anomaly = check(event);
      if (anomaly) created.push(anomaly);
    } catch (err) {
      // 单条规则失败不影响其他规则
      console.error(`[anomaly] 规则 ${check.name} 执行失败:`, err);
    }
  }

  return created;
}
