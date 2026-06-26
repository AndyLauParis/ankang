// 行为节律基线计算引擎（Task 5）
// 基于老人最近 30 天的门磁事件，统计 4 个关键节点的日常时间分布：
//   wake_up（起床）、go_out（出门）、come_home（回家）、sleep（就寝）
// 计算结果以 upsert 方式写入 baselines 表，供异常检测（Task 6）使用。

import { db } from '../db.js';
import type { Baseline, DoorEvent } from '../types.js';

// 关键节点类型
type NodeKey = 'wake_up' | 'go_out' | 'come_home' | 'sleep';

// 单日提取出的节点分钟数（未参与统计的节点为 undefined）
interface DayNodes {
  wake_up?: number;
  go_out?: number;
  come_home?: number;
  sleep?: number;
}

// 30 天毫秒数
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// 将时间戳转换为当天分钟数（0-1439），使用本地时区
function toMinutes(timestamp: number): number {
  const d = new Date(timestamp);
  return d.getHours() * 60 + d.getMinutes();
}

// 获取时间戳对应的"自然日 00:00"时间戳，作为按天分组的 key
function getDayStart(timestamp: number): number {
  const d = new Date(timestamp);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// 计算均值（四舍五入到整数）
function mean(samples: number[]): number {
  const sum = samples.reduce((acc, v) => acc + v, 0);
  return Math.round(sum / samples.length);
}

// 计算总体标准差（四舍五入到整数）
// 使用总体方差（除以 n），因为基线描述的是观测到的样本分布本身
function std(samples: number[]): number {
  if (samples.length < 2) return 0;
  const m = samples.reduce((acc, v) => acc + v, 0) / samples.length;
  const variance = samples.reduce((acc, v) => acc + (v - m) ** 2, 0) / samples.length;
  return Math.round(Math.sqrt(variance));
}

// 线性插值法计算分位数
// rank = (p / 100) * (n - 1)，若 rank 非整数则在相邻样本间线性插值
function percentile(sortedSamples: number[], p: number): number {
  const n = sortedSamples.length;
  if (n === 1) return sortedSamples[0];
  const rank = (p / 100) * (n - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  if (lo === hi) return sortedSamples[lo];
  const frac = rank - lo;
  return Math.round(
    sortedSamples[lo] + frac * (sortedSamples[hi] - sortedSamples[lo])
  );
}

// 从单日事件中识别 4 个关键节点的分钟数
function extractDayNodes(dayEvents: DoorEvent[]): DayNodes {
  // 按时间戳升序排列
  const sorted = [...dayEvents].sort((a, b) => a.timestamp - b.timestamp);

  const bedroomOpen = sorted.filter((e) => e.door === 'bedroom' && e.event === 'open');
  const bedroomClose = sorted.filter((e) => e.door === 'bedroom' && e.event === 'close');
  const entranceOpen = sorted.filter((e) => e.door === 'entrance' && e.event === 'open');
  const entranceClose = sorted.filter((e) => e.door === 'entrance' && e.event === 'close');

  const nodes: DayNodes = {};

  // wake_up：当天第一次 bedroom open
  if (bedroomOpen.length > 0) {
    nodes.wake_up = toMinutes(bedroomOpen[0].timestamp);
  }

  // go_out：当天第一次 entrance open
  if (entranceOpen.length > 0) {
    nodes.go_out = toMinutes(entranceOpen[0].timestamp);
  }

  // come_home：当天最后一次 entrance open，前提是当天有 2 次及以上 entrance open
  // 且最后一次 open 之前存在 entrance close（表示老人先出门后回家）
  // 若当天只有 1 次 entrance open，则无法区分是出门还是回家，不参与统计
  if (entranceOpen.length >= 2) {
    const lastOpen = entranceOpen[entranceOpen.length - 1];
    const hasCloseBefore = entranceClose.some((e) => e.timestamp < lastOpen.timestamp);
    if (hasCloseBefore) {
      nodes.come_home = toMinutes(lastOpen.timestamp);
    }
  }

  // sleep：当天最后一次 bedroom close
  if (bedroomClose.length > 0) {
    nodes.sleep = toMinutes(bedroomClose[bedroomClose.length - 1].timestamp);
  }

  return nodes;
}

// 计算并写入指定老人的行为基线
// 查询最近 30 天 door_events，按天聚合后统计 4 个节点的时间分布
export function computeBaseline(elderId: number): Baseline[] {
  const cutoff = Date.now() - THIRTY_DAYS_MS;

  // 查询最近 30 天的所有事件，按 timestamp 升序
  const events = db
    .prepare(
      `SELECT * FROM door_events
       WHERE elder_id = ? AND timestamp >= ?
       ORDER BY timestamp ASC`
    )
    .all(elderId, cutoff) as DoorEvent[];

  // 按自然日分组
  const dayMap = new Map<number, DoorEvent[]>();
  for (const ev of events) {
    const dayKey = getDayStart(ev.timestamp);
    const arr = dayMap.get(dayKey);
    if (arr) {
      arr.push(ev);
    } else {
      dayMap.set(dayKey, [ev]);
    }
  }

  // 逐天提取节点分钟数
  const samplesByNode: Record<NodeKey, number[]> = {
    wake_up: [],
    go_out: [],
    come_home: [],
    sleep: [],
  };

  for (const dayEvents of dayMap.values()) {
    const nodes = extractDayNodes(dayEvents);
    for (const key of Object.keys(nodes) as NodeKey[]) {
      const val = nodes[key];
      if (val !== undefined) {
        samplesByNode[key].push(val);
      }
    }
  }

  // upsert 写入 baselines 表
  const upsertStmt = db.prepare(
    `INSERT INTO baselines (elder_id, node_key, mean_minutes, std_minutes, p5_minutes, p95_minutes, sample_count, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(elder_id, node_key) DO UPDATE SET
       mean_minutes = excluded.mean_minutes,
       std_minutes = excluded.std_minutes,
       p5_minutes = excluded.p5_minutes,
       p95_minutes = excluded.p95_minutes,
       sample_count = excluded.sample_count,
       updated_at = excluded.updated_at`
  );

  const now = Date.now();
  const nodeKeys: NodeKey[] = ['wake_up', 'go_out', 'come_home', 'sleep'];

  const insertAll = db.transaction((keys: NodeKey[]) => {
    for (const key of keys) {
      const samples = samplesByNode[key];
      if (samples.length === 0) {
        // 该节点无样本数据，跳过（不写入/不覆盖）
        continue;
      }
      const sorted = [...samples].sort((a, b) => a - b);
      const m = mean(samples);
      const s = std(samples);
      const p5 = percentile(sorted, 5);
      const p95 = percentile(sorted, 95);
      upsertStmt.run(elderId, key, m, s, p5, p95, samples.length, now);
    }
  });
  insertAll(nodeKeys);

  // 返回该老人当前所有基线
  return getBaseline(elderId);
}

// 查询指定老人当前的行为基线
// 若无基线返回空数组
export function getBaseline(elderId: number): Baseline[] {
  return db
    .prepare(
      `SELECT * FROM baselines WHERE elder_id = ? ORDER BY node_key ASC`
    )
    .all(elderId) as Baseline[];
}

// 增量更新基线（Demo 阶段简化实现：直接全量重建）
// 失败仅打日志，不抛异常，避免阻塞事件处理流程
// 返回 Promise 以便调用方用 .catch() 兜底
export async function updateBaselineIncremental(event: DoorEvent): Promise<void> {
  try {
    computeBaseline(event.elder_id);
  } catch (err) {
    console.error('[baseline] computeBaseline 失败:', err);
  }
}
