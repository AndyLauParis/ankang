import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import type { Alert, AlertWithElder } from '../types.js';

const router = Router();

// GET /api/alerts
// 告警列表，支持按 status / level / elderId 过滤，limit 默认 50、最大 200
const listAlertsSchema = z.object({
  status: z.enum(['pending', 'acked', 'resolved']).optional(),
  level: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : Number(v)))
    .refine((n) => n === undefined || [1, 2, 3].includes(n), {
      message: 'level 必须为 1/2/3',
    }),
  elderId: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : Number(v)))
    .refine((n) => n === undefined || (Number.isInteger(n) && n > 0), {
      message: 'elderId 必须为正整数',
    }),
  limit: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? 50 : Number(v)))
    .refine((n) => Number.isInteger(n) && n > 0, { message: 'limit 必须为正整数' }),
});

router.get('/', (req: Request, res: Response) => {
  const parsed = listAlertsSchema.safeParse(req.query);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    return res.status(400).json({ error: message });
  }
  const { status, level, elderId } = parsed.data;
  // 限制 limit 在 1~200 之间
  const limit = Math.min(Math.max(parsed.data.limit, 1), 200);

  // 动态拼装 WHERE 条件
  const conditions: string[] = [];
  const params: (number | string)[] = [];
  if (status) {
    conditions.push('a.status = ?');
    params.push(status);
  }
  if (level !== undefined) {
    conditions.push('a.level = ?');
    params.push(level);
  }
  if (elderId !== undefined) {
    conditions.push('a.elder_id = ?');
    params.push(elderId);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const total = (
    db
      .prepare(
        `SELECT COUNT(*) AS count FROM alerts a ${whereClause}`
      )
      .get(...params) as { count: number }
  ).count;

  const items = db
    .prepare(
      `SELECT a.*, e.name AS elder_name
       FROM alerts a
       JOIN elders e ON e.id = a.elder_id
       ${whereClause}
       ORDER BY a.created_at DESC
       LIMIT ?`
    )
    .all(...params, limit) as AlertWithElder[];

  return res.json({ items, total });
});

// POST /api/alerts/:id/ack
// 网格员认领告警：仅 status='pending' 可认领
const ackSchema = z.object({
  userId: z.number().int().positive({ message: 'userId 必须为正整数' }),
});

router.post('/:id/ack', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'id 必须为正整数' });
  }

  const parsed = ackSchema.safeParse(req.body);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    return res.status(400).json({ error: message });
  }
  const { userId } = parsed.data;

  const existing = db
    .prepare('SELECT * FROM alerts WHERE id = ?')
    .get(id) as Alert | undefined;

  if (!existing) {
    return res.status(404).json({ error: `告警不存在：${id}` });
  }
  if (existing.status !== 'pending') {
    return res.status(409).json({
      error: `告警当前状态为 ${existing.status}，无法认领（仅 pending 可认领）`,
    });
  }

  const now = Date.now();
  db.prepare(
    `UPDATE alerts
     SET status = 'acked', acked_at = ?, acked_by = ?
     WHERE id = ?`
  ).run(now, userId, id);

  const updated = db
    .prepare('SELECT * FROM alerts WHERE id = ?')
    .get(id) as Alert;

  return res.json(updated);
});

// POST /api/alerts/:id/resolve
// 网格员处置关闭：仅 status='acked' 可处置
const resolveSchema = z.object({
  userId: z.number().int().positive({ message: 'userId 必须为正整数' }),
  resolutionNote: z.string().min(1, { message: 'resolutionNote 不能为空' }),
});

router.post('/:id/resolve', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'id 必须为正整数' });
  }

  const parsed = resolveSchema.safeParse(req.body);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    return res.status(400).json({ error: message });
  }
  const { userId, resolutionNote } = parsed.data;

  const existing = db
    .prepare('SELECT * FROM alerts WHERE id = ?')
    .get(id) as Alert | undefined;

  if (!existing) {
    return res.status(404).json({ error: `告警不存在：${id}` });
  }
  if (existing.status !== 'acked') {
    return res.status(409).json({
      error: `告警当前状态为 ${existing.status}，无法处置（仅 acked 可处置）`,
    });
  }

  const now = Date.now();
  // 使用事务保证告警更新与老人状态重置的原子性
  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE alerts
       SET status = 'resolved', resolved_at = ?, resolved_by = ?, resolution_note = ?
       WHERE id = ?`
    ).run(now, userId, resolutionNote, id);

    // 若该老人无其他 pending/acked 告警，则将老人状态重置为 normal
    const remaining = (
      db
        .prepare(
          `SELECT COUNT(*) AS count FROM alerts
           WHERE elder_id = ? AND status IN ('pending', 'acked')`
        )
        .get(existing.elder_id) as { count: number }
    ).count;

    if (remaining === 0) {
      db.prepare(
        `UPDATE elders SET status = 'normal' WHERE id = ?`
      ).run(existing.elder_id);
    }
  });
  tx();

  const updated = db
    .prepare('SELECT * FROM alerts WHERE id = ?')
    .get(id) as Alert;

  return res.json(updated);
});

export default router;
