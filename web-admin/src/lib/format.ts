// 时间与标签格式化工具函数
// 注意：后端时间戳统一为毫秒（Date.now()）

/** 格式化为 HH:MM */
export function formatTime(ts: number | null | undefined): string {
  if (!ts) return '--'
  const d = new Date(ts)
  const h = String(d.getHours()).padStart(2, '0')
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

/** 格式化为 MM-DD HH:MM */
export function formatDate(ts: number | null | undefined): string {
  if (!ts) return '--'
  const d = new Date(ts)
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  const h = String(d.getHours()).padStart(2, '0')
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${mo}-${da} ${h}:${m}`
}

/** 格式化为 YYYY-MM-DD HH:MM */
export function formatDateTime(ts: number | null | undefined): string {
  if (!ts) return '--'
  const d = new Date(ts)
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  const h = String(d.getHours()).padStart(2, '0')
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${mo}-${da} ${h}:${m}`
}

/** 基线节点 key 转中文 */
export function nodeKeyLabel(key: string): string {
  const map: Record<string, string> = {
    wake_up: '起床',
    go_out: '出门',
    come_home: '回家',
    sleep: '就寝'
  }
  return map[key] || key
}

/** 异常类型转中文 */
export function anomalyTypeLabel(type: string): string {
  const map: Record<string, string> = {
    long_inactive: '长时间无活动',
    missing_node: '关键节点缺失',
    abnormal_period: '异常时段活动'
  }
  return map[type] || type
}

/** 告警级别对应颜色（Tailwind 类名片段） */
export function alertLevelColor(level: number): 'yellow' | 'accent' | 'red' {
  if (level === 1) return 'yellow'
  if (level === 2) return 'accent'
  return 'red'
}

/** 告警级别中文 */
export function alertLevelLabel(level: number): string {
  if (level === 1) return 'L1 提醒'
  if (level === 2) return 'L2 警告'
  return 'L3 紧急'
}

/** 状态中文标签 */
export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    normal: '正常',
    watch: '关注',
    alert: '告警',
    pending: '待处理',
    acked: '已认领',
    resolved: '已关闭',
    active: '在线',
    offline: '离线',
    responded: '已回复',
    timeout: '超时',
    false_alarm: '误报'
  }
  return map[status] || status
}

/** 状态对应 Tag 颜色 */
export function statusColor(status: string): 'green' | 'yellow' | 'red' | 'muted' | 'accent2' {
  const map: Record<string, 'green' | 'yellow' | 'red' | 'muted' | 'accent2'> = {
    normal: 'green',
    watch: 'yellow',
    alert: 'red',
    pending: 'yellow',
    acked: 'accent2',
    resolved: 'green',
    active: 'green',
    offline: 'red',
    responded: 'green',
    timeout: 'red',
    false_alarm: 'muted'
  }
  return map[status] || 'muted'
}
