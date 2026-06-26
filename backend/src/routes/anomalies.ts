import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import type { Anomaly } from '../types.js';

const router = Router();

// GET /api/anomalies
// 异常列表查询，支持按 elderId / status 过滤，limit 默认 50、最大 200
const listAnomaliesSchema = z.object({
  elderId: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : Number(v)))
    .refine((n) => n === undefined || (Number.isInteger(n) && n > 0), {
      message: 'elderId 必须为正整数',
    }),
  status: z.enum(['pending', 'resolved', 'false_alarm']).optional(),
  limit: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? 50 : Number(v)))
    .refine((n) => Number.isInteger(n) && n > 0, { message: 'limit 必须为正整数' }),
});

router.get('/', (req: Request, res: Response) => {
  const parsed = listAnomaliesSchema.safeParse(req.query);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    return res.status(400).json({ error: message });
  }
  const { elderId, status } = parsed.data;
  // 限制 limit 在 1~200 之间
  const limit = Math.min(Math.max(parsed.data.limit, 1), 200);

  // 动态拼装 WHERE 条件
  const conditions: string[] = [];
  const params: (number | string)[] = [];
  if (elderId !== undefined) {
    conditions.push('elder_id = ?');
    params.push(elderId);
  }
  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const total = (
    db
      .prepare(`SELECT COUNT(*) AS count FROM anomalies ${whereClause}`)
      .get(...params) as { count: number }
  ).count;

  const items = db
    .prepare(
      `SELECT * FROM anomalies ${whereClause} ORDER BY detected_at DESC LIMIT ?`
    )
    .all(...params, limit) as Anomaly[];

  return res.json({ items, total });
});

export default router;
