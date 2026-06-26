import type { ReactNode } from 'react'

interface CardProps {
  title?: string
  children: ReactNode
  className?: string
}

export default function Card({ title, children, className = '' }: CardProps) {
  return (
    <div
      className={`card p-6 ${className}`}
    >
      {title && (
        <div className="mb-4 flex items-center gap-2">
          <div className="w-1 h-5 rounded-full bg-accent"></div>
          <h3 className="text-base font-semibold text-ink">{title}</h3>
        </div>
      )}
      {children}
    </div>
  )
}
