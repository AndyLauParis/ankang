import type { Anomaly } from '../../types'
import { anomalyTypeLabel } from '../../lib/format'

interface AnomalyBadgeProps {
  type: Anomaly['type']
}

// 不同异常类型对应不同颜色（温暖主题）
const typeColorMap: Record<Anomaly['type'], string> = {
  long_inactive: 'bg-warnBg text-warn border-warn/20',
  missing_node: 'bg-dangerBg text-danger border-danger/20',
  abnormal_period: 'bg-accentBg text-accent border-accent/20'
}

/**
 * 异常高亮标记
 * 小标签组件，不同类型不同颜色
 */
export default function AnomalyBadge({ type }: AnomalyBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium ${typeColorMap[type]}`}
    >
      {anomalyTypeLabel(type)}
    </span>
  )
}
