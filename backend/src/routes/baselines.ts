// 行为基线 API 路由（Task 5.2 & 5.3）
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { computeBaseline, getBaseline } from '../services/baseline.js';

const router = Router();

// POST /api/baselines/rebuild
// 请求体：{ elderId: number }
// 重新计算指定老人的行为基线并返回
const rebuildSchema = z.object({
  elderId: z.number().int().positive({ message: 'elderId 必须为正整数' }),
});

router.post('/rebuild', (req: Request, res: Response) => {
  const parsed = rebuildSchema.safeParse(req.body);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    return res.status(400).json({ error: message });
  }

  const { elderId } = parsed.data;
  const baselines = computeBaseline(elderId);
  return res.json({ ok: true, baselines });
});

// GET /api/baselines/:elderId
// 查询指定老人当前的行为基线
router.get('/:elderId', (req: Request, res: Response) => {
  const elderId = Number(req.params.elderId);
  if (!Number.isInteger(elderId) || elderId <= 0) {
    return res.status(400).json({ error: 'elderId 必须为正整数' });
  }

  const items = getBaseline(elderId);
  return res.json({ items });
});

export default router;
