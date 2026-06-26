type TagColor = 'accent' | 'accent2' | 'muted' | 'green' | 'red' | 'yellow'

interface TagProps {
  color?: TagColor
  children: React.ReactNode
}

const colorMap: Record<TagColor, string> = {
  accent: 'bg-accentBg text-accent border-accent/20',
  accent2: 'bg-cyan-50 text-accent2 border-accent2/20',
  muted: 'bg-bg3 text-muted border-rule',
  green: 'bg-safeBg text-safe border-safe/20',
  red: 'bg-dangerBg text-danger border-danger/20',
  yellow: 'bg-warnBg text-warn border-warn/20',
}

export default function Tag({ color = 'muted', children }: TagProps) {
  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium ${colorMap[color]}`}
    >
      {children}
    </span>
  )
}
