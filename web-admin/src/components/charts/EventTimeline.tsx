import { useMemo } from 'react'
import type { DoorEvent } from '../../types'
import { formatTime } from '../../lib/format'

interface EventTimelineProps {
  events: DoorEvent[]
}

/**
 * 事件时间线
 * 横向时间轴，每个事件用圆点标记（open=绿色，close=灰色）
 */
export default function EventTimeline({ events }: EventTimelineProps) {
  const { sorted, minTs, maxTs, span } = useMemo(() => {
    const s = [...events].sort((a, b) => a.timestamp - b.timestamp)
    if (s.length === 0) {
      return { sorted: s, minTs: 0, maxTs: 0, span: 1 }
    }
    const min = s[0].timestamp
    const max = s[s.length - 1].timestamp
    return { sorted: s, minTs: min, maxTs: max, span: Math.max(max - min, 1) }
  }, [events])

  if (sorted.length === 0) {
    return <div className="text-sm text-muted py-6 text-center">暂无事件</div>
  }

  // 计算事件在时间轴上的位置（百分比）
  const position = (ts: number): number => {
    return ((ts - minTs) / span) * 100
  }

  // 门名称中文
  const doorLabel = (door: string) => (door === 'bedroom' ? '卧室' : '大门')

  return (
    <div className="py-2">
      {/* 时间轴 */}
      <div className="relative h-12 mx-2">
        {/* 主轴线 */}
        <div className="absolute left-0 right-0 top-1/2 h-px bg-rule" />

        {/* 事件圆点 */}
        {sorted.map((ev) => {
          const left = position(ev.timestamp)
          const isOpen = ev.event === 'open'
          return (
            <div
              key={ev.id}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 group"
              style={{ left: `${left}%` }}
            >
              <div
                className={`w-3 h-3 rounded-full border-2 border-bg2 ${
                  isOpen ? 'bg-safe' : 'bg-muted'
                }`}
                title={`${formatTime(ev.timestamp)} ${doorLabel(ev.door)} ${isOpen ? '开' : '关'}`}
              />
              {/* 悬浮提示 */}
              <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 hidden group-hover:block whitespace-nowrap rounded-lg bg-bg2 px-2.5 py-1 text-[10px] text-ink border border-rule shadow-soft z-10">
                {formatTime(ev.timestamp)} · {doorLabel(ev.door)} · {isOpen ? '开' : '关'}
              </div>
            </div>
          )
        })}

        {/* 起止时间标签 */}
        <div className="absolute -bottom-1 left-0 text-[10px] text-muted">
          {formatTime(minTs)}
        </div>
        <div className="absolute -bottom-1 right-0 text-[10px] text-muted">
          {formatTime(maxTs)}
        </div>
      </div>

      {/* 事件列表 */}
      <div className="mt-6 space-y-1 max-h-48 overflow-y-auto">
        {sorted.slice(-20).reverse().map((ev) => {
          const isOpen = ev.event === 'open'
          return (
            <div
              key={ev.id}
              className="flex items-center text-xs px-3 py-1.5 hover:bg-bg3/40 rounded-lg transition-colors"
            >
              <span className="text-muted w-14 tabular-nums">{formatTime(ev.timestamp)}</span>
              <span
                className={`w-2 h-2 rounded-full mr-2 ${
                  isOpen ? 'bg-safe' : 'bg-muted'
                }`}
              />
              <span className="text-ink">{doorLabel(ev.door)}</span>
              <span className="ml-2 text-muted">{isOpen ? '开门' : '关门'}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
