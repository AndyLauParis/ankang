import { useCallback, useEffect, useState } from 'react'
import { Heart, Clock, DoorOpen, Activity, TrendingUp } from 'lucide-react'
import { http } from '../lib/api'
import { useWebSocket } from '../lib/useWebSocket'
import {
  elderStatusColor,
  eventLabel,
  formatTime,
  doorLabel,
  statusLabel
} from '../lib/format'
import type {
  DoorEvent,
  ElderDetailResponse,
  WSMessage
} from '../types'
import Card from '../components/ui/Card'
import StatCard from '../components/ui/StatCard'
import Tag from '../components/ui/Tag'
import EmptyState from '../components/ui/EmptyState'

const ELDER_ID = 1

export default function Home() {
  const [detail, setDetail] = useState<ElderDetailResponse | null>(null)
  const [recentEvents, setRecentEvents] = useState<DoorEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { message } = useWebSocket()

  const fetchDetail = useCallback(async () => {
    try {
      const data = await http.get<ElderDetailResponse>(`/elders/${ELDER_ID}`)
      setDetail(data)
    } catch (err) {
      console.error('[Home] 拉取老人详情失败:', err)
      setError('加载老人信息失败')
    }
  }, [])

  const fetchRecentEvents = useCallback(async () => {
    try {
      const data = await http.get<{ items: DoorEvent[] }>('/events', {
        elderId: ELDER_ID,
        limit: 10
      })
      setRecentEvents(data.items)
    } catch (err) {
      console.error('[Home] 拉取最近事件失败:', err)
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      await Promise.all([fetchDetail(), fetchRecentEvents()])
      if (active) {
        setLoading(false)
        setError(null)
      }
    })()
    return () => {
      active = false
    }
  }, [fetchDetail, fetchRecentEvents])

  useEffect(() => {
    if (!message) return
    const msg = message as WSMessage<DoorEvent>
    if (msg.type !== 'door_event') return
    const ev = msg.payload
    if (!ev || ev.elder_id !== ELDER_ID) return
    setRecentEvents((prev) => {
      if (prev.some((e) => e.id === ev.id)) return prev
      const next = [ev, ...prev]
      return next.slice(0, 10)
    })
    fetchDetail()
  }, [message, fetchDetail])

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="flex items-center gap-3 text-muted">
          <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
          <span>加载中…</span>
        </div>
      </div>
    )
  }

  if (error || !detail) {
    return (
      <div className="p-8">
        <EmptyState text={error ?? '暂无数据'} />
      </div>
    )
  }

  const { elder, todaySummary } = detail

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 老人状态卡片 */}
      <Card>
        <div className="flex items-center justify-between flex-wrap gap-6">
          <div className="flex items-center gap-5">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-accentBg text-accent text-3xl font-bold">
              {elder.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="text-2xl font-bold text-ink">{elder.name}</span>
                <Tag color={elderStatusColor(elder.status)}>
                  {statusLabel(elder.status)}
                </Tag>
              </div>
              <div className="text-sm text-muted">
                {elder.age} 岁 · {elder.gender === 'female' ? '女' : '男'}
              </div>
              <div className="mt-1 text-xs text-muted">
                {elder.address ?? '地址未填写'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted">
            <Heart className="w-4 h-4 text-accent" />
            <span>守护中</span>
          </div>
        </div>
      </Card>

      {/* 今日活动统计 */}
      <div>
        <div className="mb-4 flex items-center gap-2">
          <div className="w-1 h-5 rounded-full bg-accent"></div>
          <h3 className="text-base font-semibold text-ink">今日活动</h3>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            label="起床时间"
            value={
              todaySummary.wakeUpTime
                ? formatTime(todaySummary.wakeUpTime)
                : '未起床'
            }
            icon={Clock}
            iconColor="text-accent"
          />
          <StatCard
            label="出门次数"
            value={todaySummary.goOutCount}
            hint="次"
            icon={DoorOpen}
            iconColor="text-accent2"
          />
          <StatCard
            label="最近活动"
            value={
              todaySummary.lastActivityTime
                ? formatTime(todaySummary.lastActivityTime)
                : '暂无'
            }
            icon={Activity}
            iconColor="text-safe"
          />
          <StatCard
            label="今日事件数"
            value={todaySummary.eventCount}
            hint="条"
            icon={TrendingUp}
            iconColor="text-warn"
          />
        </div>
      </div>

      {/* 最近活动时间线 */}
      <Card title="最近活动">
        {recentEvents.length === 0 ? (
          <EmptyState text="今日暂无活动记录" />
        ) : (
          <ul className="space-y-2">
            {recentEvents.map((ev) => (
              <li
                key={ev.id}
                className="group flex items-center justify-between rounded-xl bg-bg3/30 hover:bg-bg3/60 border border-transparent hover:border-rule/50 px-5 py-4 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <span
                    className={`inline-block h-3 w-3 rounded-full ${
                      ev.event === 'open' ? 'bg-accent' : 'bg-muted'
                    }`}
                  />
                  <span className="text-sm">
                    <span className="text-muted">
                      {doorLabel(ev.door)}
                    </span>
                    <span className="mx-2 text-rule">·</span>
                    <span
                      className={
                        ev.event === 'open'
                          ? 'text-accent font-semibold'
                          : 'text-muted'
                      }
                    >
                      {eventLabel(ev.event)}
                    </span>
                  </span>
                </div>
                <span className="text-xs text-muted tabular-nums">
                  {formatTime(ev.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
