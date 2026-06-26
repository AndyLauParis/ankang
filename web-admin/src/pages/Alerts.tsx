import { useCallback, useEffect, useState } from 'react'
import { Bell, Filter, AlertTriangle, CheckCircle, Clock, X } from 'lucide-react'
import Card from '../components/ui/Card'
import Tag from '../components/ui/Tag'
import EmptyState from '../components/ui/EmptyState'
import AnomalyBadge from '../components/charts/AnomalyBadge'
import { http } from '../lib/api'
import { useWebSocket } from '../lib/useWebSocket'
import {
  formatDateTime,
  alertLevelColor,
  alertLevelLabel,
  statusColor,
  statusLabel
} from '../lib/format'
import type {
  AlertsResponse,
  AlertWithElder,
  AnomaliesResponse,
  Anomaly,
  VoiceChecksResponse,
  VoiceCheck,
  WSMessage
} from '../types'

type StatusFilter = 'all' | AlertWithElder['status']
type LevelFilter = 'all' | 1 | 2 | 3

// 当前用户 ID（模拟）
const CURRENT_USER_ID = 1

export default function Alerts() {
  const [alerts, setAlerts] = useState<AlertWithElder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // 筛选
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all')

  // 详情抽屉
  const [selected, setSelected] = useState<AlertWithElder | null>(null)
  const [relatedAnomalies, setRelatedAnomalies] = useState<Anomaly[]>([])
  const [relatedVoiceChecks, setRelatedVoiceChecks] = useState<VoiceCheck[]>([])

  // 处置表单
  const [resolutionNote, setResolutionNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { message } = useWebSocket()

  // 加载告警列表
  const loadAlerts = useCallback(async () => {
    try {
      setError(null)
      const params: Record<string, unknown> = { limit: 100 }
      if (statusFilter !== 'all') params.status = statusFilter
      if (levelFilter !== 'all') params.level = levelFilter
      const res = await http.get<AlertsResponse>('/alerts', params)
      setAlerts(res.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, levelFilter])

  useEffect(() => {
    void loadAlerts()
  }, [loadAlerts])

  // 监听 WS 新告警与升级
  useEffect(() => {
    if (!message) return
    const msg = message as WSMessage
    if (msg.type === 'alert_created' || msg.type === 'alert_escalated') {
      void loadAlerts()
    }
  }, [message, loadAlerts])

  // 打开详情抽屉时加载关联数据
  const openDetail = async (alert: AlertWithElder) => {
    setSelected(alert)
    setResolutionNote('')
    setRelatedAnomalies([])
    setRelatedVoiceChecks([])
    if (alert.elder_id) {
      try {
        const anomRes = await http.get<AnomaliesResponse>('/anomalies', {
          elderId: alert.elder_id,
          limit: 10
        })
        setRelatedAnomalies(anomRes.items)
      } catch {
        // 静默
      }
      try {
        const vcRes = await http.get<VoiceChecksResponse>('/voice-checks', {
          elderId: alert.elder_id,
          limit: 10
        })
        setRelatedVoiceChecks(vcRes.items)
      } catch {
        // 静默
      }
    }
  }

  // 认领
  const handleAck = async () => {
    if (!selected) return
    try {
      setSubmitting(true)
      await http.post(`/alerts/${selected.id}/ack`, { userId: CURRENT_USER_ID })
      await loadAlerts()
      setSelected((prev) =>
        prev ? { ...prev, status: 'acked', acked_at: Date.now(), acked_by: CURRENT_USER_ID } : prev
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : '认领失败')
    } finally {
      setSubmitting(false)
    }
  }

  // 处置关闭
  const handleResolve = async () => {
    if (!selected) return
    if (!resolutionNote.trim()) {
      setError('请填写处置说明')
      return
    }
    try {
      setSubmitting(true)
      await http.post(`/alerts/${selected.id}/resolve`, {
        userId: CURRENT_USER_ID,
        resolutionNote: resolutionNote.trim()
      })
      await loadAlerts()
      setSelected((prev) =>
        prev
          ? {
              ...prev,
              status: 'resolved',
              resolved_at: Date.now(),
              resolved_by: CURRENT_USER_ID,
              resolution_note: resolutionNote.trim()
            }
          : prev
      )
      setResolutionNote('')
    } catch (e) {
      setError(e instanceof Error ? e.message : '处置失败')
    } finally {
      setSubmitting(false)
    }
  }

  // 根据告警级别返回对应的图标和颜色
  const getLevelInfo = (level: 1 | 2 | 3) => {
    if (level === 3) {
      return {
        icon: AlertTriangle,
        iconColor: 'text-danger',
        bgColor: 'bg-dangerBg',
        borderColor: 'border-danger/20'
      }
    }
    if (level === 2) {
      return {
        icon: Bell,
        iconColor: 'text-warn',
        bgColor: 'bg-warnBg',
        borderColor: 'border-warn/20'
      }
    }
    return {
      icon: Bell,
      iconColor: 'text-accent',
      bgColor: 'bg-accentBg',
      borderColor: 'border-accent/20'
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-5 rounded-full bg-accent"></div>
            <h2 className="text-base font-semibold text-ink">告警工单</h2>
          </div>
          <p className="text-xs text-muted ml-3">实时告警处理与跟踪</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accentBg border border-accent/20">
          <Bell className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
          <span className="text-xs text-accent font-medium">共 {alerts.length} 条告警</span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/20 bg-dangerBg px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {/* 筛选区 */}
      <Card title="筛选条件" icon={Filter}>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="bg-bg2 border border-rule rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-accent transition-colors cursor-pointer"
          >
            <option value="all">全部状态</option>
            <option value="pending">待处理</option>
            <option value="acked">已认领</option>
            <option value="resolved">已关闭</option>
          </select>
          <select
            value={levelFilter === 'all' ? 'all' : String(levelFilter)}
            onChange={(e) => {
              const v = e.target.value
              setLevelFilter(v === 'all' ? 'all' : (Number(v) as 1 | 2 | 3))
            }}
            className="bg-bg2 border border-rule rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-accent transition-colors cursor-pointer"
          >
            <option value="all">全部级别</option>
            <option value="1">L1 提醒</option>
            <option value="2">L2 警告</option>
            <option value="3">L3 紧急</option>
          </select>
          <button
            onClick={() => void loadAlerts()}
            className="px-5 py-2.5 rounded-xl text-sm font-medium bg-accent text-bg2 hover:bg-accentLight transition-colors"
          >
            刷新
          </button>
        </div>
      </Card>

      {/* 告警列表 */}
      <Card title="告警列表" icon={Bell}>
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="flex items-center gap-3 text-muted">
              <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
              <span>加载中…</span>
            </div>
          </div>
        ) : alerts.length === 0 ? (
          <EmptyState text="暂无告警" />
        ) : (
          <ul className="space-y-2">
            {alerts.map((a) => {
              const levelInfo = getLevelInfo(a.level)
              const LevelIcon = levelInfo.icon
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => void openDetail(a)}
                    className={`group w-full flex items-center gap-4 px-5 py-4 rounded-xl border text-left transition-all duration-200 ${
                      a.status === 'pending'
                        ? `${levelInfo.borderColor} ${levelInfo.bgColor} hover:shadow-card`
                        : 'border-rule bg-bg2 hover:border-accent/30 hover:shadow-card'
                    }`}
                  >
                    <div className={`p-2 rounded-xl ${levelInfo.bgColor}`}>
                      <LevelIcon className={`w-4 h-4 ${levelInfo.iconColor}`} aria-hidden="true" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-ink font-medium">{a.elder_name}</span>
                        <Tag color={alertLevelColor(a.level)}>
                          {alertLevelLabel(a.level)}
                        </Tag>
                        <Tag color={statusColor(a.status)}>
                          {statusLabel(a.status)}
                        </Tag>
                      </div>
                      <div className="text-sm text-muted truncate">
                        {a.message || '无消息'}
                      </div>
                    </div>
                    <span className="text-xs text-muted flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {formatDateTime(a.created_at)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {/* 详情抽屉（右侧滑出） */}
      {selected && (
        <>
          {/* 遮罩 */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 animate-fade-in"
            onClick={() => setSelected(null)}
          />
          {/* 抽屉 */}
          <div className="fixed right-0 top-0 bottom-0 w-[480px] bg-bg2 border-l border-rule z-50 overflow-y-auto shadow-card-hover">
            {/* 标题栏 */}
            <div className="sticky top-0 bg-bg2 flex items-center justify-between px-6 py-4 border-b border-rule">
              <h3 className="text-base font-semibold text-ink">告警详情</h3>
              <button
                onClick={() => setSelected(null)}
                className="text-muted hover:text-ink p-1 rounded-lg hover:bg-bg3 transition-colors"
                aria-label="关闭"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* 基本信息 */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <Tag color={alertLevelColor(selected.level)}>
                    {alertLevelLabel(selected.level)}
                  </Tag>
                  <Tag color={statusColor(selected.status)}>
                    {statusLabel(selected.status)}
                  </Tag>
                </div>
                <div className="text-sm text-ink leading-relaxed">
                  {selected.message || '无消息内容'}
                </div>
              </div>

              {/* 详情信息 */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-bg3 border border-rule">
                  <div className="text-xs text-muted mb-1">老人</div>
                  <div className="text-ink font-medium">{selected.elder_name}</div>
                </div>
                <div className="p-3 rounded-xl bg-bg3 border border-rule">
                  <div className="text-xs text-muted mb-1">创建时间</div>
                  <div className="text-ink font-medium text-xs">{formatDateTime(selected.created_at)}</div>
                </div>
                {selected.acked_at && (
                  <div className="p-3 rounded-xl bg-bg3 border border-rule">
                    <div className="text-xs text-muted mb-1">认领时间</div>
                    <div className="text-ink font-medium text-xs">{formatDateTime(selected.acked_at)}</div>
                  </div>
                )}
                {selected.resolved_at && (
                  <div className="p-3 rounded-xl bg-bg3 border border-rule">
                    <div className="text-xs text-muted mb-1">关闭时间</div>
                    <div className="text-ink font-medium text-xs">{formatDateTime(selected.resolved_at)}</div>
                  </div>
                )}
              </div>

              {/* 建议处置 */}
              {selected.suggested_action && (
                <div className="p-4 rounded-xl bg-accentBg border border-accent/20">
                  <div className="text-xs text-accent mb-2 font-medium">建议处置</div>
                  <div className="text-sm text-ink leading-relaxed">
                    {selected.suggested_action}
                  </div>
                </div>
              )}

              {/* 关联异常 */}
              <div>
                <div className="text-sm font-semibold text-ink mb-3">关联异常</div>
                {relatedAnomalies.length === 0 ? (
                  <div className="text-xs text-muted p-3 rounded-xl bg-bg3 border border-rule">暂无</div>
                ) : (
                  <div className="space-y-2">
                    {relatedAnomalies.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center gap-2 text-xs px-3 py-2.5 bg-bg3 border border-rule rounded-xl"
                      >
                        <AnomalyBadge type={a.type} />
                        <span className="text-muted flex-1 truncate">
                          {a.description || '--'}
                        </span>
                        <span className="text-muted shrink-0">
                          {formatDateTime(a.detected_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 语音确认记录 */}
              <div>
                <div className="text-sm font-semibold text-ink mb-3">语音确认记录</div>
                {relatedVoiceChecks.length === 0 ? (
                  <div className="text-xs text-muted p-3 rounded-xl bg-bg3 border border-rule">暂无</div>
                ) : (
                  <div className="space-y-2">
                    {relatedVoiceChecks.map((v) => (
                      <div
                        key={v.id}
                        className="text-xs px-3 py-2.5 bg-bg3 border border-rule rounded-xl"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <Tag color={statusColor(v.status)}>
                            {statusLabel(v.status)}
                          </Tag>
                          {v.llm_judgment && (
                            <Tag
                              color={
                                v.llm_judgment === 'safe'
                                  ? 'green'
                                  : v.llm_judgment === 'unsafe'
                                  ? 'red'
                                  : 'muted'
                              }
                            >
                              判定：{v.llm_judgment === 'safe' ? '安全' : v.llm_judgment === 'unsafe' ? '不安全' : '未知'}
                            </Tag>
                          )}
                          <span className="text-muted ml-auto">
                            {formatDateTime(v.created_at)}
                          </span>
                        </div>
                        {v.question && (
                          <div className="mt-2 text-muted">问：{v.question}</div>
                        )}
                        {v.response && (
                          <div className="mt-1 text-ink">答：{v.response}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 操作区 */}
              <div className="border-t border-rule pt-5 space-y-3">
                {selected.status === 'pending' && (
                  <button
                    onClick={() => void handleAck()}
                    disabled={submitting}
                    className="w-full px-4 py-2.5 rounded-xl text-sm font-medium bg-accent2/10 text-accent2 hover:bg-accent2/20 border border-accent2/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {submitting ? '处理中…' : '认领此告警'}
                  </button>
                )}

                {selected.status !== 'resolved' && (
                  <div>
                    <div className="text-sm text-muted mb-2">处置关闭</div>
                    <textarea
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      placeholder="请填写处置说明..."
                      rows={3}
                      className="w-full bg-bg2 border border-rule rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 resize-none transition-all"
                    />
                    <button
                      onClick={() => void handleResolve()}
                      disabled={submitting}
                      className="mt-2 w-full px-4 py-2.5 rounded-xl text-sm font-medium bg-accent text-bg2 hover:bg-accentLight disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {submitting ? '处理中…' : '提交并关闭'}
                    </button>
                  </div>
                )}

                {selected.status === 'resolved' && (
                  <div className="flex items-center justify-center gap-2 text-sm text-safe py-3">
                    <CheckCircle className="w-4 h-4" aria-hidden="true" />
                    <span>此告警已关闭</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
