import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface CardProps {
  title?: string
  icon?: LucideIcon
  children: ReactNode
  className?: string
}

export default function Card({ title, icon: Icon, children, className = '' }: CardProps) {
  return (
    <div
      className={`card p-6 ${className}`}
    >
      {title && (
        <div className="mb-4 flex items-center gap-2">
          {Icon ? (
            <div className="w-8 h-8 rounded-xl bg-accentBg flex items-center justify-center">
              <Icon className="w-4 h-4 text-accent" aria-hidden="true" />
            </div>
          ) : (
            <div className="w-1 h-5 rounded-full bg-accent"></div>
          )}
          <h3 className="text-base font-semibold text-ink">{title}</h3>
        </div>
      )}
      {children}
    </div>
  )
}
