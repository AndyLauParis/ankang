import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Users, UserCheck, UserX, AlertTriangle, ArrowRight, Activity } from 'lucide-react'
import Card from '../components/ui/Card'
import StatCard from '../components/ui/StatCard'
import Tag from '../components/ui/Tag'
import EmptyState from '../components/ui/EmptyState'
import { http } from '../lib/api'
import { useWebSocket } from '../lib/useWebSocket'
import { formatDateTime, alertLevelColor, alertLevelLabel, statusColor, statusLabel } from '../lib/format'
import type { EldersResponse, AlertsResponse, AlertWithElder, WSMessage } from '../types'

export default function Dashboard() {
  const [summary, setSummary] = useState<{ total: number; normal: number; watch: number; alert: number } | null>(null)
  const [alerts, setAlerts] = useState<AlertWithElder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { message } = useWebSocket()

  const loadSummary = useCallback(async () => {
    try {
      const res = await http.get<EldersResponse>('/elders')
      setSummary(res.summary)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    }
  }, [])

  const loadAlerts = useCallback(async () => {
    try {
      const res = await http.get<AlertsResponse>('/alerts', { limit: 10 })
      setAlerts(res.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    }
  }, [])

  useEffect(() => {
    Promise.all([loadSummary(), loadAlerts()]).finally(() => setLoading(false))
  }, [loadSummary, loadAlerts])

  useEffect(() => {
    if (!message) return
    const msg = message as WSMessage
    if (msg.type === 'alert_created' || msg.type === 'alert_escalated') {
      void loadAlerts()
      void loadSummary()
    }
  }, [message, loadAlerts, loadSummary])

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

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-5 rounded-full bg-accent"></div>
            <h2 className="text-base font-semibold text-ink">辖区概览</h2>
          </div>
          <p className="text-xs text-muted ml-3">实时监控辖区老人安全状态</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-safeBg border border-safe/20">
          <Activity className="w-3.5 h-3.5 text-safe" aria-hidden="true" />
          <span className="text-xs text-safe font-medium">系统运行中</span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/20 bg-dangerBg px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {/* 统计卡片 */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="辖区老人"
          value={summary?.total ?? 0}
          hint="已接入守护"
          icon={Users}
          iconColor="text-accent"
        />
        <StatCard
          label="状态正常"
          value={summary?.normal ?? 0}
          hint="一切安好"
          icon={UserCheck}
          iconColor="text-safe"
        />
        <StatCard
          label="需关注"
          value={summary?.watch ?? 0}
          hint="持续观察中"
          icon={UserX}
          iconColor="text-warn"
          trend={summary?.watch && summary.watch > 0 ? 'up' : 'neutral'}
        />
        <StatCard
          label="告警中"
          value={summary?.alert ?? 0}
          hint="需立即处理"
          icon={AlertTriangle}
          iconColor="text-danger"
          trend={summary?.alert && summary.alert > 0 ? 'down' : 'neutral'}
        />
      </div>

      {/* 今日告警 */}
      <Card title="今日告警" icon={AlertTriangle}>
        {alerts.length === 0 ? (
          <EmptyState text="今日暂无告警，一切安好" />
        ) : (
          <ul className="space-y-2">
            {alerts.map((a) => (
              <li key={a.id}>
                <Link
                  to="/alerts"
                  className="group flex items-center gap-4 px-5 py-4 rounded-xl bg-bg3/30 hover:bg-bg3/60 border border-transparent hover:border-rule/50 transition-colors duration-200"
                >
                  <Tag color={alertLevelColor(a.level)}>
                    {alertLevelLabel(a.level)}
                  </Tag>
                  <span className="text-ink font-semibold w-24 truncate">{a.elder_name}</span>
                  <span className="text-muted flex-1 truncate text-sm">
                    {a.message || '无消息'}
                  </span>
                  <Tag color={statusColor(a.status)}>
                    {statusLabel(a.status)}
                  </Tag>
                  <span className="text-xs text-muted w-36 text-right tabular-nums">
                    {formatDateTime(a.created_at)}
                  </span>
                  <ArrowRight className="w-4 h-4 text-accent opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-transform duration-200" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
