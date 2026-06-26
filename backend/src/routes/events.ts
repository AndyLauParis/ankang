import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { broadcast } from '../ws.js';
import { onDoorEvent } from '../services/eventProcessor.js';
import type { DoorEvent, Device } from '../types.js';

const router = Router();

// POST /api/events 入参校验
const createEventSchema = z.object({
  deviceId: z.string().min(1),
  door: z.enum(['bedroom', 'entrance']),
  event: z.enum(['open', 'close']),
  timestamp: z.number().int().nonnegative().optional(),
});

// POST /api/events
// 接收门磁事件，写入数据库并广播给 WebSocket 客户端
router.post('/', (req: Request, res: Response) => {
  const parsed = createEventSchema.safeParse(req.body);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    return res.status(400).json({ error: message });
  }
  const { deviceId, door, event } = parsed.data;
  const timestamp = parsed.data.timestamp ?? Date.now();

  // 通过硬件设备 ID 字符串查询数据库行 ID 与 elder_id
  const device = db
    .prepare('SELECT * FROM devices WHERE device_id = ?')
    .get(deviceId) as Device | undefined;

  if (!device) {
    return res.status(404).json({ error: `设备不存在：${deviceId}` });
  }

  // 插入门磁事件
  const createdAt = Date.now();
  const insertStmt = db.prepare(
    `INSERT INTO door_events (elder_id, device_id, door, event, timestamp, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const info = insertStmt.run(device.elder_id, device.id, door, event, timestamp, createdAt);

  const eventRecord: DoorEvent = {
    id: Number(info.lastInsertRowid),
    elder_id: device.elder_id,
    device_id: device.id,
    door,
    event,
    timestamp,
    created_at: createdAt,
  };

  // 广播给所有 WebSocket 客户端
  broadcast('door_event', eventRecord);

  // 异步触发后续处理（基线更新 / 异常检测 / 告警），不阻塞响应
  onDoorEvent(eventRecord).catch((err) => {
    console.error('[eventProcessor] onDoorEvent 失败：', err);
  });

  return res.status(201).json(eventRecord);
});

// GET /api/events
// 查询事件列表，按 timestamp 降序
const listEventsSchema = z.object({
  elderId: z
    .string()
    .transform((v) => Number(v))
    .refine((n) => Number.isInteger(n) && n > 0, { message: 'elderId 必须为正整数' }),
  from: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : Number(v)))
    .refine((n) => n === undefined || (Number.isInteger(n) && n >= 0), { message: 'from 必须为非负整数' }),
  to: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : Number(v)))
    .refine((n) => n === undefined || (Number.isInteger(n) && n >= 0), { message: 'to 必须为非负整数' }),
  limit: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? 100 : Number(v)))
    .refine((n) => Number.isInteger(n) && n > 0, { message: 'limit 必须为正整数' }),
});

router.get('/', (req: Request, res: Response) => {
  const parsed = listEventsSchema.safeParse(req.query);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    return res.status(400).json({ error: message });
  }
  const { elderId, from, to } = parsed.data;
  // 限制 limit 在 1~1000 之间
  const limit = Math.min(Math.max(parsed.data.limit, 1), 1000);

  // 动态拼装 WHERE 条件
  const conditions: string[] = ['elder_id = ?'];
  const params: (number | undefined)[] = [elderId];
  if (from !== undefined) {
    conditions.push('timestamp >= ?');
    params.push(from);
  }
  if (to !== undefined) {
    conditions.push('timestamp <= ?');
    params.push(to);
  }
  const whereClause = conditions.join(' AND ');

  const total = (
    db
      .prepare(`SELECT COUNT(*) as count FROM door_events WHERE ${whereClause}`)
      .get(...params) as { count: number }
  ).count;

  const items = db
    .prepare(
      `SELECT * FROM door_events WHERE ${whereClause} ORDER BY timestamp DESC LIMIT ?`
    )
    .all(...params, limit) as DoorEvent[];

  return res.json({ items, total });
});

// GET /api/events/latest
// 查询某位老人最近 20 条事件（用于看板）
const latestEventsSchema = z.object({
  elderId: z
    .string()
    .transform((v) => Number(v))
    .refine((n) => Number.isInteger(n) && n > 0, { message: 'elderId 必须为正整数' }),
});

router.get('/latest', (req: Request, res: Response) => {
  const parsed = latestEventsSchema.safeParse(req.query);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    return res.status(400).json({ error: message });
  }
  const { elderId } = parsed.data;

  const items = db
    .prepare(
      `SELECT * FROM door_events WHERE elder_id = ? ORDER BY timestamp DESC LIMIT 20`
    )
    .all(elderId) as DoorEvent[];

  return res.json({ items });
});

export default router;
