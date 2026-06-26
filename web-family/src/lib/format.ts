// 时间戳与状态格式化工具函数

// 将时间戳格式化为 HH:MM（本地时区）
export function formatTime(ts: number | null | undefined): string {
  if (ts === null || ts === undefined) return '--:--'
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

// 将时间戳格式化为 MM-DD HH:MM
export function formatDate(ts: number | null | undefined): string {
  if (ts === null || ts === undefined) return '--'
  const d = new Date(ts)
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${mo}-${da} ${hh}:${mm}`
}

// 将时间戳格式化为 YYYY-MM-DD HH:MM
export function formatDateTime(ts: number | null | undefined): string {
  if (ts === null || ts === undefined) return '--'
  const d = new Date(ts)
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${mo}-${da} ${hh}:${mm}`
}

// 节点 key 转中文标签
export function nodeKeyLabel(
  key: 'wake_up' | 'go_out' | 'come_home' | 'sleep'
): string {
  const map: Record<string, string> = {
    wake_up: '起床',
    go_out: '出门',
    come_home: '回家',
    sleep: '就寝'
  }
  return map[key] ?? key
}

// 告警级别对应的 Tailwind 文字颜色类
export function alertLevelColor(level: 1 | 2 | 3): string {
  if (level === 1) return 'text-yellow-400'
  if (level === 2) return 'text-orange-400'
  return 'text-red-400'
}

// 告警级别对应的图标
export function alertLevelIcon(level: 1 | 2 | 3): string {
  if (level === 1) return '⚠️'
  if (level === 2) return '🟠'
  return '🔴'
}

// 告警级别中文标签
export function alertLevelLabel(level: 1 | 2 | 3): string {
  if (level === 1) return '提醒'
  if (level === 2) return '警告'
  return '紧急'
}

// 状态文案：老人状态 / 告警状态等
export function statusLabel(
  status: 'normal' | 'watch' | 'alert' | 'pending' | 'acked' | 'resolved'
): string {
  const map: Record<string, string> = {
    normal: '正常',
    watch: '关注',
    alert: '告警',
    pending: '待处理',
    acked: '已认领',
    resolved: '已关闭'
  }
  return map[status] ?? status
}

// 老人状态对应的 Tag 颜色
export function elderStatusColor(
  status: 'normal' | 'watch' | 'alert'
): 'green' | 'yellow' | 'red' {
  if (status === 'normal') return 'green'
  if (status === 'watch') return 'yellow'
  return 'red'
}

// 告警状态对应的 Tag 颜色
export function alertStatusColor(
  status: 'pending' | 'acked' | 'resolved'
): 'red' | 'yellow' | 'green' {
  if (status === 'pending') return 'red'
  if (status === 'acked') return 'yellow'
  return 'green'
}

// 门名称中文
export function doorLabel(door: 'bedroom' | 'entrance'): string {
  return door === 'bedroom' ? '卧室门' : '入户门'
}

// 开关事件中文
export function eventLabel(event: 'open' | 'close'): string {
  return event === 'open' ? '打开' : '关闭'
}
