import { useEffect, useMemo, useState } from 'react'
import { Activity, Brain, Clock, TrendingUp, Sparkles } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ErrorBar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { http } from '../lib/api'
import { nodeKeyLabel } from '../lib/format'
import type {
  Baseline,
  DoorEvent,
  EventsResponse,
  BaselinesResponse
} from '../types'
import Card from '../components/ui/Card'
import EmptyState from '../components/ui/EmptyState'

// 预设老人 ID
const ELDER_ID = 1

// 将分钟数转为 HH:MM 文本
function minutesToHHMM(min: number): string {
  const m = Math.max(0, Math.min(1440, Math.round(min)))
  const hh = String(Math.floor(m / 60)).padStart(2, '0')
  const mm = String(m % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

// 热力图单元格数据
interface HeatmapCell {
  day: string // MM-DD
  weekday: string // 周X
  hour: number
  count: number
}

// 基线图表数据点
interface BaselineDatum {
  name: string
  mean: number
  // 误差范围（绝对值，用于 ErrorBar）
  errorLow: number
  errorHigh: number
  p5: number
  p95: number
}

export default function Rhythm() {
  const [events, setEvents] = useState<DoorEvent[]>([])
  const [baselines, setBaselines] = useState<Baseline[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      try {
        const [evRes, baseRes] = await Promise.all([
          http.get<EventsResponse>('/events', {
            elderId: ELDER_ID,
            limit: 500
          }),
          http.get<BaselinesResponse>(`/baselines/${ELDER_ID}`)
        ])
        if (!active) return
        setEvents(evRes.items)
        setBaselines(baseRes.items)
        setError(null)
      } catch (err) {
        console.error('[Rhythm] 加载失败:', err)
        if (active) setError('加载节律数据失败')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  // 计算最近 7 天的日期范围（本地时区）
  const days = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const arr: { date: Date; label: string; weekday: string }[] = []
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
    // 从 6 天前到今天，今天在最后
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const mo = String(d.getMonth() + 1).padStart(2, '0')
      const da = String(d.getDate()).padStart(2, '0')
      arr.push({
        date: d,
        label: `${mo}-${da}`,
        weekday: weekdays[d.getDay()]
      })
    }
    return arr
  }, [])

  // 构建 7×24 热力图数据
  const heatmap = useMemo<HeatmapCell[][]>(() => {
    // 初始化 7×24 全 0
    const grid: HeatmapCell[][] = days.map((d) =>
      Array.from({ length: 24 }, (_, h) => ({
        day: d.label,
        weekday: d.weekday,
        hour: h,
        count: 0
      }))
    )
    // 累计事件到对应格子
    const todayStart = days[0].date.getTime()
    const dayEnd = days[6].date.getTime() + 24 * 60 * 60 * 1000
    for (const ev of events) {
      if (ev.timestamp < todayStart || ev.timestamp >= dayEnd) continue
      const dayIdx = Math.floor(
        (ev.timestamp - todayStart) / (24 * 60 * 60 * 1000)
      )
      if (dayIdx < 0 || dayIdx >= 7) continue
      const hour = new Date(ev.timestamp).getHours()
      grid[dayIdx][hour].count++
    }
    return grid
  }, [events, days])

  // 热力图最大值（用于颜色归一化）
  const maxCount = useMemo(() => {
    let m = 0
    for (const row of heatmap) for (const cell of row) if (cell.count > m) m = cell.count
    return m
  }, [heatmap])

  // 基线图表数据
  const baselineData = useMemo<BaselineDatum[]>(() => {
    const order: Baseline['node_key'][] = ['wake_up', 'go_out', 'come_home', 'sleep']
    return order
      .map((key) => {
        const b = baselines.find((x) => x.node_key === key)
        if (!b) return null
        const mean = b.mean_minutes
        return {
          name: nodeKeyLabel(key),
          mean,
          errorLow: Math.max(0, mean - b.p5_minutes),
          errorHigh: Math.max(0, b.p95_minutes - mean),
          p5: b.p5_minutes,
          p95: b.p95_minutes
        }
      })
      .filter((x): x is BaselineDatum => x !== null)
  }, [baselines])

  // 学习天数（取最大 sample_count 作为近似）
  const learnedDays = useMemo(() => {
    let m = 0
    for (const b of baselines) if (b.sample_count > m) m = b.sample_count
    return m
  }, [baselines])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-3 text-muted">
          <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
          <span>加载中…</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <EmptyState text={error} />
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 页面标题 */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-1 h-5 rounded-full bg-accent"></div>
          <h2 className="text-base font-semibold text-ink">行为节律分析</h2>
        </div>
        <p className="text-xs text-muted">学习老人日常活动规律，智能识别异常</p>
      </div>

      {/* 活动热力图 */}
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-accent" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-ink">活动热力图</h3>
            <p className="text-xs text-muted">最近 7 天 × 24 小时活动分布</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
            {/* 顶部小时刻度 */}
            <div className="grid grid-cols-[64px_repeat(24,minmax(0,1fr))] gap-px mb-2">
              <div />
              {Array.from({ length: 24 }, (_, h) => (
                <div
                  key={h}
                  className="text-center text-[10px] text-muted"
                >
                  {h}
                </div>
              ))}
            </div>
            {/* 7 天网格 */}
            <div className="space-y-1">
              {heatmap.map((row, di) => (
                <div
                  key={di}
                  className="grid grid-cols-[64px_repeat(24,minmax(0,1fr))] gap-1"
                >
                  <div className="text-[11px] text-muted flex flex-col justify-center pr-2">
                    <span className="font-medium">{days[di].label}</span>
                    <span className="text-[10px] opacity-60">{days[di].weekday}</span>
                  </div>
                  {row.map((cell) => {
                    const opacity =
                      cell.count === 0 || maxCount === 0
                        ? 0
                        : 0.15 + 0.85 * (cell.count / maxCount)
                    return (
                      <div
                        key={cell.hour}
                        title={`${cell.day} ${String(cell.hour).padStart(2, '0')}:00 · ${cell.count} 次`}
                        className="aspect-square rounded-md transition-opacity duration-200 hover:opacity-80 cursor-pointer"
                        style={{
                          backgroundColor:
                            cell.count === 0
                              ? 'rgba(217, 119, 6, 0.05)'
                              : `rgba(217, 119, 6, ${opacity.toFixed(3)})`,
                          border: '1px solid rgba(232, 224, 216, 0.5)'
                        }}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
            {/* 图例 */}
            <div className="mt-4 flex items-center gap-2 text-[11px] text-muted">
              <span className="opacity-60">少</span>
              {[0.2, 0.4, 0.6, 0.8, 1].map((o) => (
                <span
                  key={o}
                  className="inline-block h-3 w-4 rounded-md"
                  style={{
                    backgroundColor: `rgba(217, 119, 6, ${o})`,
                    border: '1px solid rgba(232, 224, 216, 0.5)'
                  }}
                />
              ))}
              <span className="opacity-60">多</span>
            </div>
          </div>
        </div>
      </Card>

      {/* 基线展示 */}
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <Brain className="w-4 h-4 text-accent" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-ink">行为基线</h3>
            <p className="text-xs text-muted">关键节点时间分布（P5-P95 范围）</p>
          </div>
        </div>
        {baselineData.length === 0 ? (
          <EmptyState text="暂无基线数据" />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={baselineData}
                margin={{ top: 16, right: 16, bottom: 8, left: 8 }}
              >
                <CartesianGrid stroke="rgba(232, 224, 216, 0.5)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  stroke="#8a7e74"
                  tick={{ fontSize: 12, fill: '#8a7e74' }}
                />
                <YAxis
                  domain={[0, 1440]}
                  ticks={[0, 360, 720, 1080, 1440]}
                  tickFormatter={(v) => minutesToHHMM(Number(v))}
                  stroke="#8a7e74"
                  tick={{ fontSize: 11, fill: '#8a7e74' }}
                  width={56}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e8e0d8',
                    borderRadius: 12,
                    color: '#2c2520',
                    boxShadow: '0 2px 8px 0 rgba(0, 0, 0, 0.04)'
                  }}
                  labelStyle={{ color: '#8a7e74', fontWeight: 600 }}
                  formatter={(value: number, name: string) => {
                    if (name === '平均时间') {
                      return [minutesToHHMM(value), name]
                    }
                    return [value, name]
                  }}
                />
                <Bar
                  dataKey="mean"
                  name="平均时间"
                  fill="#d97706"
                  radius={[8, 8, 0, 0]}
                >
                  {baselineData.map((_, i) => (
                    <Cell key={i} fill="#d97706" />
                  ))}
                  <ErrorBar
                    dataKey={['errorLow', 'errorHigh'] as unknown as string}
                    width={4}
                    strokeWidth={2}
                    stroke="#f59e0b"
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        {/* 基线明细 */}
        {baselineData.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {baselineData.map((b) => (
              <div
                key={b.name}
                className="rounded-xl border border-rule bg-bg2 p-4 hover:shadow-card transition-all duration-200"
              >
                <div className="text-xs text-muted mb-2">{b.name}</div>
                <div className="text-lg font-bold text-ink">
                  {minutesToHHMM(b.mean)}
                </div>
                <div className="mt-2 text-[11px] text-muted flex items-center gap-1">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  {minutesToHHMM(b.p5)} - {minutesToHHMM(b.p95)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 节律说明 */}
      <Card>
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-accentBg flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-accent" aria-hidden="true" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-semibold text-ink mb-2">学习状态</h4>
            <div className="text-sm leading-relaxed text-muted">
              {learnedDays > 0 ? (
                <>
                  已学习 <span className="text-accent font-semibold">{learnedDays}</span> 天行为数据，
                  已为老人建立个性化节律基线。系统将持续监测每日活动，
                  一旦偏离基线范围（P5-P95）将自动触发异常检测与语音确认。
                </>
              ) : (
                <>
                  系统正在收集行为数据，需积累约 7 天数据后建立个性化节律基线。
                  建立后将自动监测每日活动是否偏离基线范围。
                </>
              )}
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
