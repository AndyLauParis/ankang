// 语音确认服务（Task 7）
// 职责：
//   1. startVoiceCheck(anomaly) - 异常触发后创建 voice_check 记录并广播
//   2. respondVoiceCheck(id, response) - 处理老人回复：更新状态、调用 LLM 判断、按结果触发告警或恢复
//   3. checkVoiceTimeouts() - 定时扫描超时未回复的 voice_check，自动创建一级告警
// LLM 调用走 OpenAI 兼容接口；未配置 KEY 或调用失败时用关键词规则兜底。

import { db } from '../db.js';
import { broadcast } from '../ws.js';
import type { Anomaly, VoiceCheck } from '../types.js';
import { createAlert } from './alertManager.js';

// 语音确认超时时间：5 分钟
const VOICE_CHECK_TIMEOUT_MS = 5 * 60 * 1000;

// LLM 调用超时：10 秒
const LLM_TIMEOUT_MS = 10_000;

// 根据 anomaly.type 生成询问话术
function getQuestion(anomalyType: Anomaly['type']): string {
  switch (anomalyType) {
    case 'long_inactive':
      return '您好，已经有一段时间没有检测到您的活动了，您今天还好吗？';
    case 'missing_node':
      return '您好，今天还没检测到您起床，身体感觉怎么样？';
    case 'abnormal_period':
      return '您好，检测到您深夜外出，是否需要帮助？';
    default:
      return '您好，系统检测到异常，请确认您是否安全。';
  }
}

// SubTask 7.1：异常触发后创建 voice_check
// - 写入 voice_checks 表（status='pending'，5 分钟超时）
// - 老人状态置为 'watch'
// - 广播 voice_check_start
export function startVoiceCheck(anomaly: Anomaly): VoiceCheck {
  const now = Date.now();
  const question = getQuestion(anomaly.type);
  const timeoutAt = now + VOICE_CHECK_TIMEOUT_MS;

  const info = db
    .prepare(
      `INSERT INTO voice_checks
         (anomaly_id, elder_id, status, question, created_at, timeout_at)
       VALUES (?, ?, 'pending', ?, ?, ?)`
    )
    .run(anomaly.id, anomaly.elder_id, question, now, timeoutAt);

  const voiceCheck = db
    .prepare('SELECT * FROM voice_checks WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as VoiceCheck;

  // 老人状态升级为 watch（关注中）
  db.prepare('UPDATE elders SET status = ? WHERE id = ?').run(
    'watch',
    anomaly.elder_id
  );

  broadcast('voice_check_start', voiceCheck);
  return voiceCheck;
}

// SubTask 7.2：处理老人语音回复
// - 更新 status='responded'、response、responded_at
// - 调用 LLM 判断语义安全性，写入 llm_judgment
// - safe：关联 anomaly 标记 false_alarm，老人状态恢复 normal
// - unsafe/unknown：创建一级告警
// - 广播 voice_check_responded
// 返回更新后的 voice_check（含 llm_judgment）
export async function respondVoiceCheck(
  id: number,
  response: string
): Promise<VoiceCheck> {
  const now = Date.now();

  // 更新回复内容与状态
  db.prepare(
    `UPDATE voice_checks
     SET status = 'responded', response = ?, responded_at = ?
     WHERE id = ?`
  ).run(response, now, id);

  // 调用 LLM 判断语义
  const judgment = await judgeResponseWithLLM(response);
  db.prepare('UPDATE voice_checks SET llm_judgment = ? WHERE id = ?').run(
    judgment,
    id
  );

  const voiceCheck = db
    .prepare('SELECT * FROM voice_checks WHERE id = ?')
    .get(id) as VoiceCheck;

  // 根据判断结果分支处理
  if (judgment === 'safe') {
    // 关联异常标记为误报
    if (voiceCheck.anomaly_id != null) {
      db.prepare(
        `UPDATE anomalies SET status = 'false_alarm', resolved_at = ? WHERE id = ?`
      ).run(now, voiceCheck.anomaly_id);
    }
    // 老人状态恢复 normal
    db.prepare('UPDATE elders SET status = ? WHERE id = ?').run(
      'normal',
      voiceCheck.elder_id
    );
  } else {
    // unsafe 或 unknown：触发一级告警
    const anomaly = fetchAnomaly(voiceCheck.anomaly_id);
    createAlert({
      elderId: voiceCheck.elder_id,
      anomalyId: voiceCheck.anomaly_id,
      voiceCheckId: voiceCheck.id,
      level: 1,
      message: `老人语音回复异常（${anomaly?.description || '未知异常'}），回复内容："${response}"`,
      suggestedAction: '请尽快联系老人确认情况',
    });
  }

  broadcast('voice_check_responded', voiceCheck);
  return voiceCheck;
}

// SubTask 7.7：语音超时处理
// - 查询 status='pending' 且 timeout_at < now 的 voice_check
// - 更新 status='timeout'
// - 为关联 anomaly 创建一级告警
// - 广播 voice_check_timeout
export function checkVoiceTimeouts(): void {
  const now = Date.now();
  const timeouts = db
    .prepare(
      `SELECT * FROM voice_checks
       WHERE status = 'pending' AND timeout_at < ?`
    )
    .all(now) as VoiceCheck[];

  for (const vc of timeouts) {
    db.prepare('UPDATE voice_checks SET status = ? WHERE id = ?').run(
      'timeout',
      vc.id
    );

    // 为关联 anomaly 创建一级告警
    const anomaly = fetchAnomaly(vc.anomaly_id);
    createAlert({
      elderId: vc.elder_id,
      anomalyId: vc.anomaly_id,
      voiceCheckId: vc.id,
      level: 1,
      message: `语音确认超时未响应（${anomaly?.description || '未知异常'}）`,
      suggestedAction: '请尽快联系老人或上门查看',
    });

    const updated = db
      .prepare('SELECT * FROM voice_checks WHERE id = ?')
      .get(vc.id) as VoiceCheck;
    broadcast('voice_check_timeout', updated);
  }
}

// 调用 LLM 判断老人回复是否安全
// - 走 OpenAI 兼容 /chat/completions 接口
// - 未配置 LLM_API_KEY 或调用失败时用关键词规则兜底
async function judgeResponseWithLLM(
  response: string
): Promise<'safe' | 'unsafe' | 'unknown'> {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    return judgeByRule(response);
  }

  const apiBase = process.env.LLM_API_BASE || 'https://api.openai.com/v1';
  const model = process.env.LLM_MODEL || 'gpt-4o-mini';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

    const res = await fetch(`${apiBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          {
            role: 'system',
            content:
              "你是一个老人安全守护助手。请判断老人的回复是否表示他/她目前安全。只回复 'safe'、'unsafe' 或 'unknown'。",
          },
          {
            role: 'user',
            content: `老人回复："${response}"。请判断老人是否安全。`,
          },
        ],
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.error(`[llm] HTTP ${res.status}: ${text}`);
      return judgeByRule(response);
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = (
      data.choices?.[0]?.message?.content || ''
    )
      .trim()
      .toLowerCase();

    // 注意：'unsafe' 包含 'safe'，必须先判断 unsafe
    if (content.includes('unsafe')) return 'unsafe';
    if (content.includes('safe')) return 'safe';
    if (content.includes('unknown')) return 'unknown';
    return 'unknown';
  } catch (err) {
    console.error('[llm] 调用失败，使用规则兜底:', err);
    return judgeByRule(response);
  }
}

// 关键词规则兜底判断（LLM 不可用时使用）
function judgeByRule(response: string): 'safe' | 'unsafe' | 'unknown' {
  const safeKeywords = [
    '没事',
    '好的',
    '挺好的',
    '正常',
    '很好',
    '不错',
    '安全',
    '没事儿',
    '没问题的',
  ];
  const unsafeKeywords = [
    '不舒服',
    '头晕',
    '摔',
    '痛',
    '救命',
    '疼',
    '难受',
    '不行了',
    '帮帮我',
    '摔倒了',
  ];

  // 优先匹配危险关键词
  for (const kw of unsafeKeywords) {
    if (response.includes(kw)) return 'unsafe';
  }
  for (const kw of safeKeywords) {
    if (response.includes(kw)) return 'safe';
  }
  return 'unknown';
}

// 查询 anomaly 详情（用于告警 message 拼装）
function fetchAnomaly(
  anomalyId: number | null
): Anomaly | undefined {
  if (anomalyId == null) return undefined;
  return db
    .prepare('SELECT * FROM anomalies WHERE id = ?')
    .get(anomalyId) as Anomaly | undefined;
}
