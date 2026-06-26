import { useMemo } from 'react'
import type { DoorEvent } from '../../types'

interface ActivityHeatmapProps {
  events: DoorEvent[]
  days?: number
  // 异常时段（小时数组，例如 [23, 0, 1] 表示这些小时有异常）
  anomalyHours?: number[]
}

/**
 * 活动热力图
 * 24 小时 × N 天的网格，颜色深浅表示该时段活动强度
 */
export default function ActivityHeatmap({ events, days = 7, anomalyHours = [] }: ActivityHeatmapProps) {
  // 构建日期与小时的事件计数矩阵
  const { matrix, dateLabels, maxCount } = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const dates: Date[] = []
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      dates.push(d)
    }

    // matrix[dayIndex][hour] = count
    const m: number[][] = dates.map(() => new Array(24).fill(0))

    let max = 0
    for (const ev of events) {
      const d = new Date(ev.timestamp)
      const dayIdx = dates.findIndex((date) => {
        return d.getFullYear() === date.getFullYear() &&
          d.getMonth() === date.getMonth() &&
          d.getDate() === date.getDate()
      })
      if (dayIdx >= 0) {
        const h = d.getHours()
        m[dayIdx][h]++
        if (m[dayIdx][h] > max) max = m[dayIdx][h]
      }
    }

    const labels = dates.map((d) => {
      const mo = String(d.getMonth() + 1).padStart(2, '0')
      const da = String(d.getDate()).padStart(2, '0')
      return `${mo}-${da}`
    })

    return { matrix: m, dateLabels: labels, maxCount: max }
  }, [events, days])

  const anomalySet = new Set(anomalyHours)

  // 根据计数返回背景色（透明到 accent 渐变）
  const cellColor = (count: number): string => {
    if (count === 0) return 'bg-bg3/40'
    const ratio = maxCount > 0 ? count / maxCount : 0
    if (ratio < 0.25) return 'bg-accent/20'
    if (ratio < 0.5) return 'bg-accent/40'
    if (ratio < 0.75) return 'bg-accent/70'
    return 'bg-accent'
  }

  return (
    <div className="overflow-x-auto">
      <div className="inline-block min-w-full">
        {/* 顶部小时刻度 */}
        <div className="flex">
          <div className="w-12 shrink-0" />
          <div className="flex flex-1">
            {Array.from({ length: 24 }).map((_, h) => (
              <div
                key={h}
                className="flex-1 text-center text-[10px] text-muted"
                style={{ minWidth: '18px' }}
              >
                {h % 3 === 0 ? h : ''}
              </div>
            ))}
          </div>
        </div>

        {/* 每天的行 */}
        {matrix.map((row, dayIdx) => (
          <div key={dayIdx} className="flex items-center mt-0.5">
            <div className="w-12 shrink-0 text-[10px] text-muted pr-1 text-right">
              {dateLabels[dayIdx]}
            </div>
            <div className="flex flex-1 gap-0.5">
              {row.map((count, h) => {
                const isAnomaly = anomalySet.has(h)
                return (
                  <div
                    key={h}
                    title={`${dateLabels[dayIdx]} ${String(h).padStart(2, '0')}:00 — ${count} 次`}
                    className={`h-5 flex-1 rounded-md ${cellColor(count)} ${
                      isAnomaly ? 'ring-1 ring-danger' : ''
                    }`}
                    style={{ minWidth: '18px' }}
                  />
                )
              })}
            </div>
          </div>
        ))}

        {/* 图例 */}
        <div className="flex items-center mt-3 text-[10px] text-muted">
          <span className="mr-2">少</span>
          <div className="h-3 w-4 bg-bg3/40 rounded-md" />
          <div className="h-3 w-4 bg-accent/20 rounded-md" />
          <div className="h-3 w-4 bg-accent/40 rounded-md" />
          <div className="h-3 w-4 bg-accent/70 rounded-md" />
          <div className="h-3 w-4 bg-accent rounded-md" />
          <span className="ml-2">多</span>
          {anomalyHours.length > 0 && (
            <span className="ml-4 flex items-center">
              <span className="inline-block h-3 w-4 ring-1 ring-danger rounded-md mr-1" />
              异常时段
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
