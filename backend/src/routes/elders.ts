import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import type {
  Elder,
  Device,
  FamilyMember,
  DoorEvent,
  TodaySummary,
} from '../types.js';

const router = Router();

// GET /api/elders
// 老人列表，支持按 status / communityId / q(姓名模糊) 过滤
// 返回 { items, summary }，按状态优先级 + 姓名排序
const listEldersSchema = z.object({
  status: z.enum(['normal', 'watch', 'alert']).optional(),
  communityId: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : Number(v)))
    .refine((n) => n === undefined || (Number.isInteger(n) && n > 0), {
      message: 'communityId 必须为正整数',
    }),
  q: z.string().optional(),
});

router.get('/', (req: Request, res: Response) => {
  const parsed = listEldersSchema.safeParse(req.query);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    return res.status(400).json({ error: message });
  }
  const { status, communityId, q } = parsed.data;

  // 动态拼装 WHERE 条件
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (communityId !== undefined) {
    conditions.push('community_id = ?');
    params.push(communityId);
  }
  if (q) {
    conditions.push('name LIKE ?');
    params.push(`%${q}%`);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const items = db
    .prepare(
      `SELECT id, name, age, gender, address, status, community_id
       FROM elders
       ${whereClause}
       ORDER BY CASE status WHEN 'alert' THEN 0 WHEN 'watch' THEN 1 ELSE 2 END, name`
    )
    .all(...params) as Elder[];

  // 状态汇总（基于全量数据，不受过滤影响）
  const summaryRow = db
    .prepare(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status='normal' THEN 1 ELSE 0 END) AS normal,
         SUM(CASE WHEN status='watch' THEN 1 ELSE 0 END) AS watch,
         SUM(CASE WHEN status='alert' THEN 1 ELSE 0 END) AS alert
       FROM elders`
    )
    .get() as { total: number; normal: number; watch: number; alert: number };

  return res.json({
    items,
    summary: {
      total: summaryRow.total,
      normal: summaryRow.normal,
      watch: summaryRow.watch,
      alert: summaryRow.alert,
    },
  });
});

// GET /api/elders/:id
// 老人详情：基本信息 + 设备 + 家属 + 最近 5 条事件 + 今日活动统计
router.get('/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'id 必须为正整数' });
  }

  const elder = db
    .prepare(
      `SELECT id, name, age, gender, address, status, community_id
       FROM elders WHERE id = ?`
    )
    .get(id) as Pick<
      Elder,
      'id' | 'name' | 'age' | 'gender' | 'address' | 'status' | 'community_id'
    > | undefined;

  if (!elder) {
    return res.status(404).json({ error: `老人不存在：${id}` });
  }

  const devices = db
    .prepare('SELECT * FROM devices WHERE elder_id = ? ORDER BY created_at')
    .all(id) as Device[];

  const families = db
    .prepare(
      `SELECT u.id AS user_id, u.name, u.phone, ef.relation, u.role
       FROM elder_family ef
       JOIN users u ON u.id = ef.user_id
       WHERE ef.elder_id = ?
       ORDER BY u.id`
    )
    .all(id) as FamilyMember[];

  const recentEvents = db
    .prepare(
      `SELECT * FROM door_events WHERE elder_id = ? ORDER BY timestamp DESC LIMIT 5`
    )
    .all(id) as DoorEvent[];

  // 计算今日 00:00（本地时区）的时间戳
  const now = new Date();
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();

  const todayEvents = db
    .prepare(
      `SELECT * FROM door_events WHERE elder_id = ? AND timestamp >= ? ORDER BY timestamp`
    )
    .all(id, todayStart) as DoorEvent[];

  // 起床时间：今日第一条 bedroom open 事件
  const wakeUpEvent = todayEvents.find((e) => e.door === 'bedroom' && e.event === 'open');
  const wakeUpTime = wakeUpEvent ? wakeUpEvent.timestamp : null;

  // 出门次数：今日 entrance open 事件次数
  const goOutCount = todayEvents.filter(
    (e) => e.door === 'entrance' && e.event === 'open'
  ).length;

  // 最近活动时间
  const lastActivityTime =
    todayEvents.length > 0
      ? todayEvents[todayEvents.length - 1].timestamp
      : null;

  const todaySummary: TodaySummary = {
    wakeUpTime,
    goOutCount,
    lastActivityTime,
    eventCount: todayEvents.length,
  };

  return res.json({
    elder,
    devices,
    families,
    recentEvents,
    todaySummary,
  });
});

export default router;
