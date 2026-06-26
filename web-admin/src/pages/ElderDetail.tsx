import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, User, Phone, Cpu, Bell, AlertTriangle, Activity, MapPin } from 'lucide-react'
import Card from '../components/ui/Card'
import Tag from '../components/ui/Tag'
import EmptyState from '../components/ui/EmptyState'
import ActivityHeatmap from '../components/charts/ActivityHeatmap'
import BaselineChart from '../components/charts/BaselineChart'
import EventTimeline from '../components/charts/EventTimeline'
import AnomalyBadge from '../components/charts/AnomalyBadge'
import { http } from '../lib/api'
import { useWebSocket } from '../lib/useWebSocket'
import {
  formatTime,
  formatDateTime,
  statusColor,
  statusLabel,
  alertLevelColor,
  alertLevelLabel
} from '../lib/format'
import type {
  ElderDetailResponse,
  EventsResponse,
  BaselinesResponse,
  AlertsResponse,
  AnomaliesResponse,
  DoorEvent,
  AlertWithElder,
  Anomaly,
  Baseline,
  WSMessage
} from '../types'

export default function ElderDetail() {
  const { id } = useParams<{ id: string }>()
  const elderId = Number(id)

  const [detail, setDetail] = useState<ElderDetailResponse | null>(null)
  const [events, setEvents] = useState<DoorEvent[]>([])
  const [baselines, setBaselines] = useState<Baseline[]>([])
  const [alerts, setAlerts] = useState<AlertWithElder[]>([])
  const [anomalies, setAnomalies] = useState<Anomaly[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { message } = useWebSocket()

  const loadDetail = useCallback(async () => {
    if (!elderId) return
    try {
      setError(null)
      const res = await http.get<ElderDetailResponse>(`/elders/${elderId}`)
      setDetail(res)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    }
  }, [elderId])

  const loadEvents = useCallback(async () => {
    if (!elderId) return
    try {
      const now = Date.now()
      const from = now - 7 * 24 * 3600 * 1000
      const res = await http.get<EventsResponse>('/events', { elderId, from, to: now, limit: 500 })
      setEvents(res.items)
    } catch {
      // 静默
    }
  }, [elderId])

  const loadBaselines = useCallback(async () => {
    if (!elderId) return
    try {
      const res = await http.get<BaselinesResponse>(`/baselines/${elderId}`)
      setBaselines(res.items)
    } catch {
      // 静默
    }
  }, [elderId])

  const loadAlerts = useCallback(async () => {
    if (!elderId) return
    try {
      const res = await http.get<AlertsResponse>('/alerts', { elderId, limit: 20 })
      setAlerts(res.items)
    } catch {
      // 静默
    }
  }, [elderId])

  const loadAnomalies = useCallback(async () => {
    if (!elderId) return
    try {
      const res = await http.get<AnomaliesResponse>('/anomalies', { elderId, limit: 20 })
      setAnomalies(res.items)
    } catch {
      // 静默
    }
  }, [elderId])

  useEffect(() => {
    Promise.all([loadDetail(), loadEvents(), loadBaselines(), loadAlerts(), loadAnomalies()]).finally(
      () => setLoading(false)
    )
  }, [loadDetail, loadEvents, loadBaselines, loadAlerts, loadAnomalies])

  useEffect(() => {
    if (!message) return
    const msg = message as WSMessage
    if (msg.type === 'door_event') {
      const ev = msg.payload as DoorEvent
      if (ev.elder_id === elderId) {
        setEvents((prev) => [...prev, ev])
        void loadDetail()
      }
    } else if (msg.type === 'alert_created' || msg.type === 'alert_escalated') {
      const a = msg.payload as AlertWithElder
      if (a.elder_id === elderId) {
        void loadAlerts()
        void loadDetail()
      }
    } else if (msg.type === 'anomaly') {
      const an = msg.payload as Anomaly
      if (an.elder_id === elderId) {
        void loadAnomalies()
      }
    }
  }, [message, elderId, loadDetail, loadAlerts, loadAnomalies])

  const anomalyHours = useMemo(() => {
    const set = new Set<number>()
    anomalies.forEach((a) => {
      const d = new Date(a.detected_at)
      set.add(d.getHours())
    })
    return Array.from(set)
  }, [anomalies])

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

  if (!detail) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-danger/20 bg-dangerBg px-4 py-3 text-sm text-danger">
          {error || '老人不存在'}
        </div>
        <Link to="/elders" className="flex items-center gap-2 text-accent text-sm hover:underline">
          <ArrowLeft className="w-4 h-4" />
          返回列表
        </Link>
      </div>
    )
  }

  const { elder, devices, families, todaySummary } = detail

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 返回 + 标题 */}
      <div className="flex items-center gap-4">
        <Link
          to="/elders"
          className="flex items-center gap-2 text-muted text-sm hover:text-accent transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          返回列表
        </Link>
        <div className="flex items-center gap-2">
          <div className="w-1 h-5 rounded-full bg-accent"></div>
          <h2 className="text-base font-semibold text-ink">老人详情</h2>
        </div>
      </div>

      {/* 基本信息 */}
      <Card title="基本信息" icon={User}>
        <div className="flex items-start gap-6 flex-wrap">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-accentBg text-accent text-3xl font-bold shrink-0">
            {elder.name.charAt(0)}
          </div>
          <div className="flex-1 min-w-[300px]">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-2xl font-bold text-ink">{elder.name}</span>
              <Tag color={statusColor(elder.status)}>{statusLabel(elder.status)}</Tag>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="text-xs text-muted mb-1">年龄</div>
                <div className="text-ink font-medium">{elder.age} 岁</div>
              </div>
              <div>
                <div className="text-xs text-muted mb-1">性别</div>
                <div className="text-ink font-medium">{elder.gender === 'male' ? '男' : '女'}</div>
              </div>
              <div className="col-span-2 md:col-span-1">
                <div className="text-xs text-muted mb-1">地址</div>
                <div className="text-ink font-medium">{elder.address || '--'}</div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* 今日活动统计 */}
      <Card title="今日活动统计" icon={Activity}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-bg3/50 border border-rule">
            <div className="text-xs text-muted mb-2">起床时间</div>
            <div className="text-xl font-bold text-ink tabular-nums">{formatTime(todaySummary.wakeUpTime)}</div>
          </div>
          <div className="p-4 rounded-xl bg-bg3/50 border border-rule">
            <div className="text-xs text-muted mb-2">出门次数</div>
            <div className="text-xl font-bold text-ink tabular-nums">{todaySummary.goOutCount}</div>
          </div>
          <div className="p-4 rounded-xl bg-bg3/50 border border-rule">
            <div className="text-xs text-muted mb-2">最近活动</div>
            <div className="text-xl font-bold text-ink tabular-nums">{formatTime(todaySummary.lastActivityTime)}</div>
          </div>
          <div className="p-4 rounded-xl bg-bg3/50 border border-rule">
            <div className="text-xs text-muted mb-2">今日事件数</div>
            <div className="text-xl font-bold text-ink tabular-nums">{todaySummary.eventCount}</div>
          </div>
        </div>
      </Card>

      {/* 设备列表 */}
      <Card title="设备列表" icon={Cpu}>
        {devices.length === 0 ? (
          <EmptyState text="暂无设备" />
        ) : (
          <ul className="space-y-2">
            {devices.map((d) => (
              <li
                key={d.id}
                className="flex items-center gap-4 px-4 py-3 rounded-xl bg-bg3/30 hover:bg-bg3/60 border border-transparent hover:border-rule/50 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-bg3 flex items-center justify-center">
                  <Cpu className="w-4 h-4 text-accent" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-ink">
                    {d.door_name === 'bedroom' ? '卧室门磁' : '大门门磁'}
                  </div>
                  <div className="text-xs text-muted">设备号：{d.device_id}</div>
                </div>
                <div className="text-xs text-muted">
                  电量：{d.battery_level != null ? `${d.battery_level}%` : '--'}
                </div>
                <Tag color={statusColor(d.status)}>{statusLabel(d.status)}</Tag>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* 家属列表 */}
      <Card title="家属列表" icon={Phone}>
        {families.length === 0 ? (
          <EmptyState text="暂无家属" />
        ) : (
          <ul className="space-y-2">
            {families.map((f) => (
              <li
                key={f.user_id}
                className="flex items-center gap-4 px-4 py-3 rounded-xl bg-bg3/30 hover:bg-bg3/60 border border-transparent hover:border-rule/50 transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-accentBg flex items-center justify-center text-accent font-medium">
                  {f.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-ink">{f.name}</div>
                  <div className="text-xs text-muted">{f.relation || '--'} · {f.phone || '--'}</div>
                </div>
                <Tag color="accent2">{f.role}</Tag>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* 活动热力图 */}
      <Card title="活动热力图（最近 7 天）">
        <ActivityHeatmap events={events} days={7} anomalyHours={anomalyHours} />
      </Card>

      {/* 基线对比图 */}
      <Card title="基线对比图">
        <BaselineChart baselines={baselines} />
      </Card>

      {/* 事件时间线 */}
      <Card title="事件时间线（最近 7 天）">
        <EventTimeline events={events} />
      </Card>

      {/* 异常记录 */}
      <Card title="异常记录" icon={AlertTriangle}>
        {anomalies.length === 0 ? (
          <EmptyState text="暂无异常" />
        ) : (
          <ul className="space-y-2">
            {anomalies.map((a) => (
              <li
                key={a.id}
                className="flex items-center gap-4 px-4 py-3 rounded-xl bg-bg3/30 hover:bg-bg3/60 border border-transparent hover:border-rule/50 transition-colors"
              >
                <AnomalyBadge type={a.type} />
                <span className="text-muted flex-1 truncate text-sm">
                  {a.description || '--'}
                </span>
                <Tag color={statusColor(a.status)}>{statusLabel(a.status)}</Tag>
                <span className="text-xs text-muted w-36 text-right tabular-nums">
                  {formatDateTime(a.detected_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* 历史告警 */}
      <Card title="历史告警" icon={Bell}>
        {alerts.length === 0 ? (
          <EmptyState text="暂无告警" />
        ) : (
          <ul className="space-y-2">
            {alerts.map((a) => (
              <li
                key={a.id}
                className="flex items-center gap-4 px-4 py-3 rounded-xl bg-bg3/30 hover:bg-bg3/60 border border-transparent hover:border-rule/50 transition-colors"
              >
                <Tag color={alertLevelColor(a.level)}>
                  {alertLevelLabel(a.level)}
                </Tag>
                <span className="text-muted flex-1 truncate text-sm">
                  {a.message || '无消息'}
                </span>
                <Tag color={statusColor(a.status)}>{statusLabel(a.status)}</Tag>
                <span className="text-xs text-muted w-36 text-right tabular-nums">
                  {formatDateTime(a.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
