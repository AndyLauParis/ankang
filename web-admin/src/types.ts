// 与后端 types.ts 一致的数据类型定义

export interface DoorEvent {
  id: number
  elder_id: number
  device_id: number
  door: 'bedroom' | 'entrance'
  event: 'open' | 'close'
  timestamp: number
  created_at: number
}

export interface Elder {
  id: number
  name: string
  age: number
  gender: 'male' | 'female'
  address: string | null
  community_id: number | null
  family_user_id: number | null
  status: 'normal' | 'watch' | 'alert'
  created_at: number
}

export interface Alert {
  id: number
  elder_id: number
  anomaly_id: number | null
  voice_check_id: number | null
  level: 1 | 2 | 3
  status: 'pending' | 'acked' | 'resolved'
  message: string | null
  suggested_action: string | null
  created_at: number
  acked_at: number | null
  resolved_at: number | null
  acked_by: number | null
  resolved_by: number | null
  resolution_note: string | null
}

export interface AlertWithElder extends Alert {
  elder_name: string
}

export interface Baseline {
  id: number
  elder_id: number
  node_key: 'wake_up' | 'go_out' | 'come_home' | 'sleep'
  mean_minutes: number
  std_minutes: number
  p5_minutes: number
  p95_minutes: number
  sample_count: number
  updated_at: number
}

export interface Anomaly {
  id: number
  elder_id: number
  type: 'long_inactive' | 'missing_node' | 'abnormal_period'
  description: string | null
  detected_at: number
  status: 'pending' | 'resolved' | 'false_alarm'
  resolved_at: number | null
}

export interface VoiceCheck {
  id: number
  anomaly_id: number | null
  elder_id: number
  status: 'pending' | 'responded' | 'timeout'
  question: string | null
  response: string | null
  llm_judgment: 'safe' | 'unsafe' | 'unknown' | null
  created_at: number
  responded_at: number | null
  timeout_at: number | null
}

export interface TodaySummary {
  wakeUpTime: number | null
  goOutCount: number
  lastActivityTime: number | null
  eventCount: number
}

export interface Device {
  id: number
  elder_id: number
  device_type: string
  door_name: 'bedroom' | 'entrance'
  device_id: string
  status: 'active' | 'offline'
  battery_level: number | null
  created_at: number
}

export interface FamilyMember {
  user_id: number
  name: string
  phone: string | null
  relation: string | null
  role: string
}

// API 响应类型
export interface EldersResponse {
  items: Elder[]
  summary: { total: number; normal: number; watch: number; alert: number }
}

export interface ElderDetailResponse {
  elder: Elder
  devices: Device[]
  families: FamilyMember[]
  recentEvents: DoorEvent[]
  todaySummary: TodaySummary
}

export interface AlertsResponse {
  items: AlertWithElder[]
  total: number
}

export interface EventsResponse {
  items: DoorEvent[]
  total: number
}

export interface BaselinesResponse {
  items: Baseline[]
}

export interface AnomaliesResponse {
  items: Anomaly[]
  total: number
}

export interface VoiceChecksResponse {
  items: VoiceCheck[]
  total: number
}

// WebSocket 消息类型
export type WSMessageType =
  | 'door_event'
  | 'anomaly'
  | 'voice_check_start'
  | 'voice_check_responded'
  | 'voice_check_timeout'
  | 'alert_created'
  | 'alert_escalated'

// 后端 ws.ts 广播的消息结构：{ type, payload, timestamp }
export interface WSMessage<T = unknown> {
  type: WSMessageType
  payload: T
  timestamp: number
}
