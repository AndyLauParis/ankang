// 语音确认路由（Task 7）
//   GET  /api/voice-checks            - 列表查询（支持 elderId / status / limit）
//   POST /api/voice-checks/:id/respond - 提交老人语音回复

import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import type { VoiceCheck } from '../types.js';
import { respondVoiceCheck } from '../services/voiceCheck.js';

const router = Router();

// GET /api/voice-checks
// 查询语音确认列表，支持按 elderId / status 过滤，limit 默认 50、最大 200
const listVoiceChecksSchema = z.object({
  elderId: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : Number(v)))
    .refine((n) => n === undefined || (Number.isInteger(n) && n > 0), {
      message: 'elderId 必须为正整数',
    }),
  status: z.enum(['pending', 'responded', 'timeout']).optional(),
  limit: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? 50 : Number(v)))
    .refine((n) => Number.isInteger(n) && n > 0, {
      message: 'limit 必须为正整数',
    }),
});

router.get('/', (req: Request, res: Response) => {
  const parsed = listVoiceChecksSchema.safeParse(req.query);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    return res.status(400).json({ error: message });
  }
  const { elderId, status } = parsed.data;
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
  const whereClause = conditions.length
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  const total = (
    db
      .prepare(`SELECT COUNT(*) AS count FROM voice_checks ${whereClause}`)
      .get(...params) as { count: number }
  ).count;

  const items = db
    .prepare(
      `SELECT * FROM voice_checks ${whereClause} ORDER BY created_at DESC LIMIT ?`
    )
    .all(...params, limit) as VoiceCheck[];

  return res.json({ items, total });
});

// POST /api/voice-checks/:id/respond
// 提交老人语音回复，触发 LLM 判断与告警链路
const respondSchema = z.object({
  response: z.string().min(1, { message: 'response 不能为空' }),
});

router.post('/:id/respond', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'id 必须为正整数' });
  }

  const parsed = respondSchema.safeParse(req.body);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    return res.status(400).json({ error: message });
  }

  // 校验 voice_check 存在且 status='pending'
  const existing = db
    .prepare('SELECT * FROM voice_checks WHERE id = ?')
    .get(id) as VoiceCheck | undefined;

  if (!existing) {
    return res.status(404).json({ error: `语音确认不存在：${id}` });
  }
  if (existing.status !== 'pending') {
    return res.status(409).json({
      error: `语音确认当前状态为 ${existing.status}，无法回复（仅 pending 可回复）`,
    });
  }

  try {
    const voiceCheck = await respondVoiceCheck(id, parsed.data.response);
    return res.json(voiceCheck);
  } catch (err) {
    console.error('[voiceCheck] 回复处理失败:', err);
    return res.status(500).json({ error: '回复处理失败' });
  }
});

export default router;
