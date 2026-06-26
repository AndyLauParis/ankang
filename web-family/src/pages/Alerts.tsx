import { useCallback, useEffect, useState } from 'react'
import { Bell, AlertTriangle, ChevronDown, ChevronUp, ShieldCheck, CheckCircle, Clock, Info } from 'lucide-react'
import { http } from '../lib/api'
import { useWebSocket } from '../lib/useWebSocket'
import {
  alertLevelColor,
  alertLevelLabel,
  alertStatusColor,
  formatDateTime,
  statusLabel
} from '../lib/format'
import type {
  AlertWithElder,
  AlertsResponse,
  Alert,
  WSMessage
} from '../types'
import Card from '../components/ui/Card'
import Tag from '../components/ui/Tag'
import EmptyState from '../components/ui/EmptyState'

// 预设老人 ID 与家属 userId
const ELDER_ID = 1
const USER_ID = 1

export default function Alerts() {
  const [alerts, setAlerts] = useState<AlertWithElder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [ackingId, setAckingId] = useState<number | null>(null)

  const { message } = useWebSocket()

  // 拉取告警列表
  const fetchAlerts = useCallback(async () => {
    try {
      const data = await http.get<AlertsResponse>('/alerts', {
        elderId: ELDER_ID,
        limit: 50
      })
      setAlerts(data.items)
      setError(null)
    } catch (err) {
      console.error('[Alerts] 拉取告警失败:', err)
      setError('加载告警失败')
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      await fetchAlerts()
      if (active) setLoading(false)
    })()
    return () => {
      active = false
    }
  }, [fetchAlerts])

  // 监听 WebSocket 告警消息，实时刷新
  useEffect(() => {
    if (!message) return
    const msg = message as WSMessage<Alert>
    if (msg.type !== 'alert_created' && msg.type !== 'alert_escalated') return
    fetchAlerts()
  }, [message, fetchAlerts])

  // 一键认领
  const handleAck = useCallback(async (id: number) => {
    setAckingId(id)
    try {
      const updated = await http.post<Alert>(`/alerts/${id}/ack`, {
        userId: USER_ID
      })
      setAlerts((prev) =>
        prev.map((a) => (a.id === id ? { ...a, ...updated } : a))
      )
    } catch (err) {
      console.error('[Alerts] 认领失败:', err)
      alert('认领失败，请稍后重试')
    } finally {
      setAckingId(null)
    }
  }, [])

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

  // 统计告警状态
  const pendingCount = alerts.filter(a => a.status === 'pending').length

  // 根据告警级别返回对应的图标和颜色
  const getLevelInfo = (level: 1 | 2 | 3) => {
    if (level === 3) {
      return {
        icon: AlertTriangle,
        iconColor: 'text-danger',
        bgColor: 'bg-dangerBg',
        borderColor: 'border-danger/20',
        badgeColor: 'bg-dangerBg text-danger border-danger/20'
      }
    }
    if (level === 2) {
      return {
        icon: Bell,
        iconColor: 'text-warn',
        bgColor: 'bg-warnBg',
        borderColor: 'border-warn/20',
        badgeColor: 'bg-warnBg text-warn border-warn/20'
      }
    }
    return {
      icon: Info,
      iconColor: 'text-accent',
      bgColor: 'bg-accentBg',
      borderColor: 'border-accent/20',
      badgeColor: 'bg-accentBg text-accent border-accent/20'
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 页面标题 + 统计 */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-5 rounded-full bg-accent"></div>
            <h2 className="text-base font-semibold text-ink">告警通知</h2>
          </div>
          <p className="text-xs text-muted">实时守护告警，共 {alerts.length} 条记录</p>
        </div>
        {pendingCount > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-dangerBg border border-danger/20">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-danger opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-danger"></span>
            </span>
            <span className="text-xs font-medium text-danger">{pendingCount} 条待处理</span>
          </div>
        )}
      </div>

      {alerts.length === 0 ? (
        <Card>
          <EmptyState text="暂无告警，老人状态良好" />
        </Card>
      ) : (
        <ul className="space-y-3">
          {alerts.map((a) => {
            const expanded = expandedId === a.id
            const levelInfo = getLevelInfo(a.level)
            const LevelIcon = levelInfo.icon
            return (
              <li
                key={a.id}
                className={`group relative rounded-2xl border overflow-hidden transition-all duration-200 ${
                  a.status === 'pending'
                    ? `${levelInfo.borderColor} ${levelInfo.bgColor} hover:shadow-card`
                    : 'border-rule bg-bg2 hover:border-accent/30 hover:shadow-card'
                }`}
              >
                {/* 左侧状态指示条 */}
                <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                  a.level === 3 ? 'bg-danger' :
                  a.level === 2 ? 'bg-warn' :
                  'bg-accent'
                }`} />

                {/* 头部：可点击展开 */}
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : a.id)}
                  className="w-full flex items-start gap-4 pl-5 pr-4 py-4 text-left hover:bg-white/40 transition-colors"
                >
                  <div className={`mt-0.5 p-2.5 rounded-xl ${levelInfo.bgColor}`}>
                    <LevelIcon className={`w-5 h-5 ${levelInfo.iconColor}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <span className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium ${levelInfo.badgeColor}`}>
                        {alertLevelLabel(a.level)}
                      </span>
                      <Tag color={alertStatusColor(a.status)}>
                        {statusLabel(a.status)}
                      </Tag>
                      <span className="text-xs text-muted flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {formatDateTime(a.created_at)}
                      </span>
                    </div>
                    <div className="text-sm text-ink break-words leading-relaxed">
                      {a.message ?? '无消息内容'}
                    </div>
                  </div>
                  <div className="text-muted mt-1 transition-transform duration-200">
                    {expanded ? <ChevronUp className="w-4 h-4" aria-hidden="true" /> : <ChevronDown className="w-4 h-4" aria-hidden="true" />}
                  </div>
                </button>

                {/* 展开详情 */}
                {expanded && (
                  <div className="border-t border-rule px-5 py-4 space-y-4">
                    {a.suggested_action && (
                      <div className="p-3 rounded-xl bg-accentBg border border-accent/20">
                        <div className="text-xs text-accent mb-1.5 flex items-center gap-1 font-medium">
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          建议处置
                        </div>
                        <div className="text-sm text-ink leading-relaxed">
                          {a.suggested_action}
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-2.5 rounded-xl bg-bg3 border border-rule">
                        <span className="text-muted">告警 ID</span>
                        <div className="text-ink font-medium mt-0.5">#{a.id}</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-bg3 border border-rule">
                        <span className="text-muted">关联老人</span>
                        <div className="text-ink font-medium mt-0.5">{a.elder_name}</div>
                      </div>
                      {a.acked_at && (
                        <div className="p-2.5 rounded-xl bg-bg3 border border-rule">
                          <span className="text-muted">认领时间</span>
                          <div className="text-ink font-medium mt-0.5">{formatDateTime(a.acked_at)}</div>
                        </div>
                      )}
                      {a.resolved_at && (
                        <div className="p-2.5 rounded-xl bg-bg3 border border-rule">
                          <span className="text-muted">关闭时间</span>
                          <div className="text-ink font-medium mt-0.5">{formatDateTime(a.resolved_at)}</div>
                        </div>
                      )}
                      {a.resolution_note && (
                        <div className="col-span-2 p-2.5 rounded-xl bg-bg3 border border-rule">
                          <span className="text-muted">处置备注</span>
                          <div className="text-ink font-medium mt-0.5">{a.resolution_note}</div>
                        </div>
                      )}
                    </div>

                    {/* 认领按钮 */}
                    {a.status === 'pending' && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={ackingId === a.id}
                          onClick={() => handleAck(a.id)}
                          className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-bg2 hover:bg-accentLight disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                        >
                          <CheckCircle className="w-4 h-4" aria-hidden="true" />
                          {ackingId === a.id ? '认领中…' : '一键认领'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
