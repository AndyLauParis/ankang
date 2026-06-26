import { useEffect, useRef, useState } from 'react'
import { Zap, DoorOpen, Activity, Radio, Play } from 'lucide-react'
import Card from '../components/ui/Card'
import { http } from '../lib/api'
import { useWebSocket } from '../lib/useWebSocket'
import { formatDateTime } from '../lib/format'
import type { DoorEvent, WSMessage } from '../types'

// 门磁设备配置
interface DoorConfig {
  deviceId: string
  door: 'bedroom' | 'entrance'
  label: string
}

const doors: DoorConfig[] = [
  { deviceId: 'DS-BEDROOM-001', door: 'bedroom', label: '卧室门' },
  { deviceId: 'DS-ENTRANCE-001', door: 'entrance', label: '大门' }
]

// 时间线事件条目
interface TimelineItem {
  id: string
  door: 'bedroom' | 'entrance'
  event: 'open' | 'close'
  timestamp: number
  source: 'manual' | 'script' | 'ws'
}

export default function Simulator() {
  const [doorStates, setDoorStates] = useState<Record<string, 'open' | 'closed'>>({
    bedroom: 'closed',
    entrance: 'closed'
  })
  const [timeline, setTimeline] = useState<TimelineItem[]>([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const seqRef = useRef(0)

  const { message, connected } = useWebSocket()

  useEffect(() => {
    if (!message) return
    const msg = message as WSMessage
    if (msg.type === 'door_event') {
      const ev = msg.payload as DoorEvent
      setTimeline((prev) => {
        const next: TimelineItem = {
          id: `ws-${ev.id}-${seqRef.current++}`,
          door: ev.door,
          event: ev.event,
          timestamp: ev.timestamp,
          source: 'ws'
        }
        return [next, ...prev].slice(0, 20)
      })
      setDoorStates((prev) => ({
        ...prev,
        [ev.door]: ev.event === 'open' ? 'open' : 'closed'
      }))
    }
  }, [message])

  const sendEvent = async (
    deviceId: string,
    door: 'bedroom' | 'entrance',
    event: 'open' | 'close',
    timestamp?: number,
    source: 'manual' | 'script' = 'manual'
  ): Promise<boolean> => {
    try {
      setError(null)
      await http.post('/events', { deviceId, door, event, timestamp })
      setTimeline((prev) => {
        const next: TimelineItem = {
          id: `local-${seqRef.current++}`,
          door,
          event,
          timestamp: timestamp || Date.now(),
          source
        }
        return [next, ...prev].slice(0, 20)
      })
      setDoorStates((prev) => ({
        ...prev,
        [door]: event === 'open' ? 'open' : 'closed'
      }))
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : '发送失败')
      return false
    }
  }

  const toggleDoor = (config: DoorConfig) => {
    const current = doorStates[config.door]
    const next: 'open' | 'close' = current === 'open' ? 'close' : 'open'
    void sendEvent(config.deviceId, config.door, next)
  }

  const runNormalDay = async () => {
    setSending(true)
    setError(null)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const ts = (h: number, m: number) => today.getTime() + h * 3600 * 1000 + m * 60 * 1000

    const seq: Array<[string, 'bedroom' | 'entrance', 'open' | 'close', number]> = [
      ['DS-BEDROOM-001', 'bedroom', 'open', ts(7, 0)],
      ['DS-ENTRANCE-001', 'entrance', 'open', ts(7, 30)],
      ['DS-ENTRANCE-001', 'entrance', 'close', ts(7, 31)],
      ['DS-ENTRANCE-001', 'entrance', 'open', ts(9, 30)],
      ['DS-ENTRANCE-001', 'entrance', 'close', ts(9, 32)],
      ['DS-BEDROOM-001', 'bedroom', 'close', ts(22, 0)]
    ]

    for (const [deviceId, door, event, t] of seq) {
      await sendEvent(deviceId, door, event, t, 'script')
      await new Promise((r) => setTimeout(r, 500))
    }
    setSending(false)
  }

  const runAnomalyMissing = async () => {
    setSending(true)
    setError(null)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const ts = today.getTime() + 11 * 3600 * 1000
    await sendEvent('DS-ENTRANCE-001', 'entrance', 'open', ts, 'script')
    setSending(false)
  }

  const runAnomalyLateNight = async () => {
    setSending(true)
    setError(null)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const lastNight = today.getTime() - 30 * 60 * 1000
    await sendEvent('DS-ENTRANCE-001', 'entrance', 'open', lastNight, 'script')
    setSending(false)
  }

  const clearTimeline = () => setTimeline([])

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-5 rounded-full bg-accent"></div>
            <h2 className="text-base font-semibold text-ink">门磁事件模拟器</h2>
          </div>
          <p className="text-xs text-muted ml-3">模拟门磁事件，测试系统响应</p>
        </div>
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${
          connected
            ? 'bg-safeBg border-safe/20'
            : 'bg-bg3 border-rule'
        }`}>
          <Radio className={`w-3.5 h-3.5 ${connected ? 'text-safe' : 'text-muted'}`} aria-hidden="true" />
          <span className={`text-xs font-medium ${connected ? 'text-safe' : 'text-muted'}`}>
            {connected ? 'WS 已连接' : 'WS 未连接'}
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/20 bg-dangerBg px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {/* 门磁卡片 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {doors.map((config) => {
          const state = doorStates[config.door]
          const isOpen = state === 'open'
          return (
            <Card key={config.door} title={config.label} icon={DoorOpen}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <span
                      className={`inline-block w-3 h-3 rounded-full ${
                        isOpen ? 'bg-safe' : 'bg-muted'
                      }`}
                    />
                    <span className="text-xl font-bold text-ink">
                      {isOpen ? '已打开' : '已关闭'}
                    </span>
                  </div>
                  <div className="text-xs text-muted">
                    设备 ID：{config.deviceId}
                  </div>
                </div>
                <button
                  onClick={() => toggleDoor(config)}
                  disabled={sending}
                  className={`px-5 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    isOpen
                      ? 'bg-bg3 text-muted hover:bg-bg4'
                      : 'bg-accent text-bg2 hover:bg-accentLight'
                  }`}
                >
                  模拟{isOpen ? '关门' : '开门'}
                </button>
              </div>
            </Card>
          )
        })}
      </div>

      {/* 快捷脚本 */}
      <Card title="快捷脚本" icon={Play}>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={runNormalDay}
            disabled={sending}
            className="px-5 py-2.5 rounded-xl text-sm font-medium bg-accent2/10 text-accent2 border border-accent2/20 hover:bg-accent2/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            模拟正常一天
          </button>
          <button
            onClick={runAnomalyMissing}
            disabled={sending}
            className="px-5 py-2.5 rounded-xl text-sm font-medium bg-warnBg text-warn border border-warn/20 hover:bg-warn/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            模拟异常（11点未起床）
          </button>
          <button
            onClick={runAnomalyLateNight}
            disabled={sending}
            className="px-5 py-2.5 rounded-xl text-sm font-medium bg-dangerBg text-danger border border-danger/20 hover:bg-danger/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            模拟深夜活动
          </button>
        </div>
        <div className="mt-3 text-xs text-muted">
          脚本通过 POST /api/events 发送，事件会经后端分析后回推 WS 消息。
        </div>
      </Card>

      {/* 事件时间线 */}
      <Card
        title={`事件时间线（最近 ${timeline.length} 条）`}
        icon={Activity}
      >
        <div className="flex justify-end mb-3">
          <button
            onClick={clearTimeline}
            className="text-xs text-muted hover:text-ink transition-colors"
          >
            清空
          </button>
        </div>
        {timeline.length === 0 ? (
          <div className="text-sm text-muted py-12 text-center">暂无事件</div>
        ) : (
          <div className="space-y-1.5 max-h-96 overflow-y-auto">
            {timeline.map((item) => {
              const isOpen = item.event === 'open'
              const doorLabel = item.door === 'bedroom' ? '卧室门' : '大门'
              const sourceLabel =
                item.source === 'ws'
                  ? 'WS 推送'
                  : item.source === 'script'
                  ? '脚本'
                  : '手动'
              return (
                <div
                  key={item.id}
                  className="flex items-center text-sm px-4 py-2.5 hover:bg-bg3/30 rounded-xl transition-colors"
                >
                  <span className="text-muted w-36 tabular-nums">
                    {formatDateTime(item.timestamp)}
                  </span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full mx-3 ${
                      isOpen ? 'bg-safe' : 'bg-muted'
                    }`}
                  />
                  <span className="text-ink font-medium w-20">{doorLabel}</span>
                  <span className="text-muted ml-2 w-14">
                    {isOpen ? '开门' : '关门'}
                  </span>
                  <span className="ml-auto text-xs text-muted">
                    {sourceLabel}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
