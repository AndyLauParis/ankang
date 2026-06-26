import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  label: string
  value: ReactNode
  hint?: string
  className?: string
  icon?: LucideIcon
  iconColor?: string
  trend?: 'up' | 'down' | 'neutral'
}

export default function StatCard({
  label,
  value,
  hint,
  className = '',
  icon: Icon,
  iconColor = 'text-accent',
  trend = 'neutral'
}: StatCardProps) {
  const trendColor = trend === 'up' ? 'text-safe' : trend === 'down' ? 'text-danger' : 'text-muted'

  return (
    <div
      className={`stat-card ${className}`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="text-sm font-medium text-muted">{label}</div>
        {Icon && (
          <div className="w-10 h-10 rounded-xl bg-bg3 flex items-center justify-center">
            <Icon className={`w-5 h-5 ${iconColor}`} aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="flex items-baseline gap-2">
        <div className="text-3xl font-bold text-ink tabular-nums">{value}</div>
        {trend !== 'neutral' && (
          <span className={`text-sm font-semibold ${trendColor}`}>
            {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '—'}
          </span>
        )}
      </div>
      {hint && <div className="mt-2 text-sm text-muted">{hint}</div>}
    </div>
  )
}
