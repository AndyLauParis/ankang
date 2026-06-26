// 告警管理（Task 7 分级告警系统）
// 提供：
//   1. createAlert      - 创建一级告警（语音确认异常 / 超时）
//   2. escalateAlerts   - 定时扫描：1 级超 30 分钟升 2 级；2 级且近 24h 有 ≥2 条未结语音确认则升 3 级
// 所有告警状态变更通过 WebSocket 广播给前端。

import { db } from '../db.js';
import { broadcast } from '../ws.js';
import type { Alert } from '../types.js';

// 二级升级阈值：一级告警创建后 30 分钟未处置则升级
const LEVEL1_TO_LEVEL2_MS = 30 * 60 * 1000;

// 三级升级阈值：最近 24 小时内未结语音确认数量
const LEVEL3_VOICE_CHECK_THRESHOLD = 2;
const LEVEL3_LOOKBACK_MS = 24 * 60 * 60 * 1000;

// 创建告警的入参
export interface CreateAlertParams {
  elderId: number;
  anomalyId: number | null;
  voiceCheckId: number | null;
  level: 1 | 2 | 3;
  message: string;
  suggestedAction: string;
}

// 创建告警：插入 alerts 表（status='pending'），更新老人状态为 'alert'，广播 alert_created
export function createAlert(params: CreateAlertParams): Alert {
  const now = Date.now();
  const info = db
    .prepare(
      `INSERT INTO alerts
         (elder_id, anomaly_id, voice_check_id, level, status, message, suggested_action, created_at)
       VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)`
    )
    .run(
      params.elderId,
      params.anomalyId,
      params.voiceCheckId,
      params.level,
      params.message,
      params.suggestedAction,
      now
    );

  const alert = db
    .prepare('SELECT * FROM alerts WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as Alert;

  // 老人状态升级为 alert
  db.prepare('UPDATE elders SET status = ? WHERE id = ?').run(
    'alert',
    params.elderId
  );

  broadcast('alert_created', alert);
  return alert;
}

// 定时升级扫描：每分钟由 index.ts 调用一次
//  - level=1 且 pending，创建超过 30 分钟 → 升 level=2，广播 alert_escalated
//  - level=2 且 pending，近 24h 未结语音确认 ≥2 条 → 升 level=3，message 追加 120 提示
export function escalateAlerts(): void {
  const now = Date.now();

  // ===== 1 级 → 2 级 =====
  const level1Alerts = db
    .prepare(
      `SELECT * FROM alerts WHERE status = 'pending' AND level = 1`
    )
    .all() as Alert[];

  for (const alert of level1Alerts) {
    if (now - alert.created_at <= LEVEL1_TO_LEVEL2_MS) continue;

    // 查找该老人所属社区的网格员（用于后续通知扩展，当前先记录日志）
    const gridWorkers = lookupGridWorkers(alert.elder_id);
    if (gridWorkers.length > 0) {
      console.info(
        `[alert] 告警 ${alert.id} 升级至 2 级，需通知网格员：`,
        gridWorkers.map((u) => `${u.name}(${u.id})`).join(', ')
      );
    }

    db.prepare('UPDATE alerts SET level = 2 WHERE id = ?').run(alert.id);
    const updated = db
      .prepare('SELECT * FROM alerts WHERE id = ?')
      .get(alert.id) as Alert;

    broadcast('alert_escalated', updated);
  }

  // ===== 2 级 → 3 级 =====
  const level2Alerts = db
    .prepare(
      `SELECT * FROM alerts WHERE status = 'pending' AND level = 2`
    )
    .all() as Alert[];

  const since = now - LEVEL3_LOOKBACK_MS;
  for (const alert of level2Alerts) {
    // 统计该老人最近 24 小时内 status='pending' 或 'timeout' 的语音确认数量
    const { count } = db
      .prepare(
        `SELECT COUNT(*) AS count FROM voice_checks
         WHERE elder_id = ?
           AND created_at >= ?
           AND status IN ('pending', 'timeout')`
      )
      .get(alert.elder_id, since) as { count: number };

    if (count < LEVEL3_VOICE_CHECK_THRESHOLD) continue;

    // message 追加 120 提示
    const newMessage = `${alert.message || ''}（建议立即拨打 120）`;
    db.prepare('UPDATE alerts SET level = 3, message = ? WHERE id = ?').run(
      newMessage,
      alert.id
    );

    const updated = db
      .prepare('SELECT * FROM alerts WHERE id = ?')
      .get(alert.id) as Alert;

    broadcast('alert_escalated', updated);
  }
}

// 查询老人所属社区的网格员用户列表
function lookupGridWorkers(
  elderId: number
): { id: number; name: string }[] {
  const elder = db
    .prepare('SELECT community_id FROM elders WHERE id = ?')
    .get(elderId) as { community_id: number | null } | undefined;

  if (!elder || elder.community_id == null) return [];

  return db
    .prepare(
      `SELECT id, name FROM users
       WHERE role = 'grid_worker' AND community_id = ?`
    )
    .all(elder.community_id) as { id: number; name: string }[];
}
