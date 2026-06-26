import { useEffect, useMemo, useState } from 'react'
import {
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts'
import { BarChart3, TrendingUp, PieChart as PieIcon, Clock } from 'lucide-react'
import Card from '../components/ui/Card'
import EmptyState from '../components/ui/EmptyState'
import { http } from '../lib/api'
import type { AlertsResponse, AlertWithElder } from '../types'

// 告警级别对应颜色（温暖主题）
const LEVEL_COLORS: Record<number, string> = {
  1: '#d97706', // 暖橙
  2: '#f59e0b', // 琥珀
  3: '#dc2626'  // 红
}

export default function Stats() {
  const [alerts, setAlerts] = useState<AlertWithElder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      try {
        const res = await http.get<AlertsResponse>('/alerts', { limit: 200 })
        setAlerts(res.items)
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  // 最近 7 天每日告警数
  const trendData = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const days: { date: string; count: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const start = d.getTime()
      const end = start + 24 * 3600 * 1000
      const count = alerts.filter((a) => a.created_at >= start && a.created_at < end).length
      const mo = String(d.getMonth() + 1).padStart(2, '0')
      const da = String(d.getDate()).padStart(2, '0')
      days.push({ date: `${mo}-${da}`, count })
    }
    return days
  }, [alerts])

  // 告警级别分布
  const levelData = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0 }
    alerts.forEach((a) => {
      counts[a.level] = (counts[a.level] || 0) + 1
    })
    return [
      { name: 'L1 提醒', value: counts[1], level: 1 },
      { name: 'L2 警告', value: counts[2], level: 2 },
      { name: 'L3 紧急', value: counts[3], level: 3 }
    ].filter((d) => d.value > 0)
  }, [alerts])

  // 响应时长分布
  const responseTimeData = useMemo(() => {
    const buckets = [
      { name: '<1分钟', min: 0, max: 60, count: 0 },
      { name: '1-5分钟', min: 60, max: 300, count: 0 },
      { name: '5-15分钟', min: 300, max: 900, count: 0 },
      { name: '15-30分钟', min: 900, max: 1800, count: 0 },
      { name: '>30分钟', min: 1800, max: Infinity, count: 0 }
    ]
    alerts.forEach((a) => {
      if (a.acked_at && a.created_at) {
        const diff = a.acked_at - a.created_at
        for (const b of buckets) {
          if (diff >= b.min && diff < b.max) {
            b.count++
            break
          }
        }
      }
    })
    return buckets.map((b) => ({ name: b.name, count: b.count }))
  }, [alerts])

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

  // 统一温暖主题 Tooltip 样式
  const tooltipStyle = {
    backgroundColor: '#ffffff',
    border: '1px solid #e8e0d8',
    borderRadius: '12px',
    fontSize: '12px',
    boxShadow: '0 2px 8px 0 rgba(0, 0, 0, 0.04)'
  }
  const tooltipLabelStyle = { color: '#8a7e74', fontWeight: 600 }
  const tooltipItemStyle = { color: '#2c2520' }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-5 rounded-full bg-accent"></div>
            <h2 className="text-base font-semibold text-ink">数据统计</h2>
          </div>
          <p className="text-xs text-muted ml-3">告警趋势与响应分析</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accentBg border border-accent/20">
          <BarChart3 className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
          <span className="text-xs text-accent font-medium">数据分析</span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/20 bg-dangerBg px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {/* 告警数趋势图 */}
      <Card title="告警数趋势（最近 7 天）" icon={TrendingUp}>
        {alerts.length === 0 ? (
          <EmptyState text="暂无数据" />
        ) : (
          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(232, 224, 216, 0.5)" />
                <XAxis dataKey="date" stroke="#8a7e74" tick={{ fontSize: 12, fill: '#8a7e74' }} />
                <YAxis stroke="#8a7e74" tick={{ fontSize: 12, fill: '#8a7e74' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={tooltipLabelStyle}
                  itemStyle={tooltipItemStyle}
                />
                <Line
                  type="monotone"
                  dataKey="count"
                  name="告警数"
                  stroke="#d97706"
                  strokeWidth={2}
                  dot={{ fill: '#d97706', r: 4 }}
                  activeDot={{ r: 6, fill: '#d97706' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 告警级别分布 */}
        <Card title="告警级别分布" icon={PieIcon}>
          {levelData.length === 0 ? (
            <EmptyState text="暂无数据" />
          ) : (
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={levelData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, value }) => `${name}: ${value}`}
                    labelLine={false}
                  >
                    {levelData.map((entry) => (
                      <Cell key={entry.level} fill={LEVEL_COLORS[entry.level]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelStyle={tooltipLabelStyle}
                    itemStyle={tooltipItemStyle}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#8a7e74' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* 响应时长分布 */}
        <Card title="响应时长分布（认领耗时）" icon={Clock}>
          {responseTimeData.every((d) => d.count === 0) ? (
            <EmptyState text="暂无认领数据" />
          ) : (
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={responseTimeData} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(232, 224, 216, 0.5)" />
                  <XAxis dataKey="name" stroke="#8a7e74" tick={{ fontSize: 11, fill: '#8a7e74' }} />
                  <YAxis stroke="#8a7e74" tick={{ fontSize: 12, fill: '#8a7e74' }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelStyle={tooltipLabelStyle}
                    itemStyle={tooltipItemStyle}
                  />
                  <Bar dataKey="count" name="告警数" fill="#0891b2" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* 数据汇总 */}
      <Card title="数据汇总" icon={BarChart3}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="p-4 rounded-xl bg-bg3/50 border border-rule">
            <div className="text-xs text-muted mb-2">告警总数</div>
            <div className="text-2xl font-bold text-ink tabular-nums">{alerts.length}</div>
          </div>
          <div className="p-4 rounded-xl bg-warnBg/50 border border-warn/20">
            <div className="text-xs text-muted mb-2">待处理</div>
            <div className="text-2xl font-bold text-warn tabular-nums">
              {alerts.filter((a) => a.status === 'pending').length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-cyan-50/50 border border-accent2/20">
            <div className="text-xs text-muted mb-2">已认领</div>
            <div className="text-2xl font-bold text-accent2 tabular-nums">
              {alerts.filter((a) => a.status === 'acked').length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-safeBg/50 border border-safe/20">
            <div className="text-xs text-muted mb-2">已关闭</div>
            <div className="text-2xl font-bold text-safe tabular-nums">
              {alerts.filter((a) => a.status === 'resolved').length}
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
