// 共享类型定义

// 门磁事件
export interface DoorEvent {
  id: number;
  elder_id: number;
  device_id: number;
  door: 'bedroom' | 'entrance';
  event: 'open' | 'close';
  timestamp: number;
  created_at: number;
}

// 设备
export interface Device {
  id: number;
  elder_id: number;
  device_type: string;
  door_name: 'bedroom' | 'entrance';
  device_id: string;
  status: 'active' | 'offline';
  battery_level: number | null;
  created_at: number;
}

// 行为基线（单个关键节点的时间分布统计）
export interface Baseline {
  id: number;
  elder_id: number;
  node_key: 'wake_up' | 'go_out' | 'come_home' | 'sleep';
  mean_minutes: number;
  std_minutes: number;
  p5_minutes: number;
  p95_minutes: number;
  sample_count: number;
  updated_at: number;
}

// 老人
export interface Elder {
  id: number;
  name: string;
  age: number;
  gender: 'male' | 'female';
  address: string | null;
  community_id: number | null;
  family_user_id: number | null;
  status: 'normal' | 'watch' | 'alert';
  created_at: number;
}

// 家属成员（join elder_family + users）
export interface FamilyMember {
  user_id: number;
  name: string;
  phone: string | null;
  relation: string | null;
  role: string;
}

// 今日活动统计
export interface TodaySummary {
  wakeUpTime: number | null;       // 今日起床时间戳
  goOutCount: number;              // 今日出门次数
  lastActivityTime: number | null; // 最近活动时间戳
  eventCount: number;              // 今日事件总数
}

// 告警
export interface Alert {
  id: number;
  elder_id: number;
  anomaly_id: number | null;
  voice_check_id: number | null;
  level: 1 | 2 | 3;
  status: 'pending' | 'acked' | 'resolved';
  message: string | null;
  suggested_action: string | null;
  created_at: number;
  acked_at: number | null;
  resolved_at: number | null;
  acked_by: number | null;
  resolved_by: number | null;
  resolution_note: string | null;
}

// 告警（含老人姓名）
export interface AlertWithElder extends Alert {
  elder_name: string;
}

// 异常记录（Task 6 异常检测引擎产生）
export interface Anomaly {
  id: number;
  elder_id: number;
  type: 'long_inactive' | 'missing_node' | 'abnormal_period';
  description: string | null;
  detected_at: number;
  status: 'pending' | 'resolved' | 'false_alarm';
  resolved_at: number | null;
}

// 语音确认（Task 7 异常触发后对老人的语音问询）
export interface VoiceCheck {
  id: number;
  anomaly_id: number | null;
  elder_id: number;
  status: 'pending' | 'responded' | 'timeout';
  question: string | null;
  response: string | null;
  llm_judgment: 'safe' | 'unsafe' | 'unknown' | null;
  created_at: number;
  responded_at: number | null;
  timeout_at: number | null;
}
