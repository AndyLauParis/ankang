-- 安康守数据库 Schema
-- 主键统一使用 INTEGER PRIMARY KEY AUTOINCREMENT
-- 时间戳统一使用 INTEGER（Unix 毫秒）

-- 用户表（家属 / 网格员 / 管理员）
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('family', 'grid_worker', 'admin')),
  phone TEXT,
  community_id INTEGER,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
);

-- 老人表
CREATE TABLE IF NOT EXISTS elders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  age INTEGER NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female')),
  address TEXT,
  community_id INTEGER,
  family_user_id INTEGER,
  status TEXT NOT NULL DEFAULT 'normal' CHECK (status IN ('normal', 'watch', 'alert')),
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  FOREIGN KEY (family_user_id) REFERENCES users(id)
);

-- 老人-家属关联表（支持多位家属与关系标注）
CREATE TABLE IF NOT EXISTS elder_family (
  elder_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  relation TEXT,
  PRIMARY KEY (elder_id, user_id),
  FOREIGN KEY (elder_id) REFERENCES elders(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 设备表（门磁等）
CREATE TABLE IF NOT EXISTS devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  elder_id INTEGER NOT NULL,
  device_type TEXT NOT NULL DEFAULT 'door_sensor' CHECK (device_type IN ('door_sensor')),
  door_name TEXT NOT NULL CHECK (door_name IN ('bedroom', 'entrance')),
  device_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'offline')),
  battery_level INTEGER,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  FOREIGN KEY (elder_id) REFERENCES elders(id)
);

-- 门磁事件表
CREATE TABLE IF NOT EXISTS door_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  elder_id INTEGER NOT NULL,
  device_id INTEGER NOT NULL,
  door TEXT NOT NULL CHECK (door IN ('bedroom', 'entrance')),
  event TEXT NOT NULL CHECK (event IN ('open', 'close')),
  timestamp INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  FOREIGN KEY (elder_id) REFERENCES elders(id),
  FOREIGN KEY (device_id) REFERENCES devices(id)
);

-- 行为基线表（各关键节点的时间分布统计）
CREATE TABLE IF NOT EXISTS baselines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  elder_id INTEGER NOT NULL,
  node_key TEXT NOT NULL CHECK (node_key IN ('wake_up', 'go_out', 'come_home', 'sleep')),
  mean_minutes INTEGER NOT NULL,
  std_minutes INTEGER NOT NULL,
  p5_minutes INTEGER NOT NULL,
  p95_minutes INTEGER NOT NULL,
  sample_count INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  UNIQUE (elder_id, node_key),
  FOREIGN KEY (elder_id) REFERENCES elders(id)
);

-- 异常记录表
CREATE TABLE IF NOT EXISTS anomalies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  elder_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('long_inactive', 'missing_node', 'abnormal_period')),
  description TEXT,
  detected_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved', 'false_alarm')),
  resolved_at INTEGER,
  FOREIGN KEY (elder_id) REFERENCES elders(id)
);

-- 语音确认表
CREATE TABLE IF NOT EXISTS voice_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  anomaly_id INTEGER,
  elder_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'responded', 'timeout')),
  question TEXT,
  response TEXT,
  llm_judgment TEXT CHECK (llm_judgment IN ('safe', 'unsafe', 'unknown')),
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  responded_at INTEGER,
  timeout_at INTEGER,
  FOREIGN KEY (anomaly_id) REFERENCES anomalies(id),
  FOREIGN KEY (elder_id) REFERENCES elders(id)
);

-- 告警表（分级告警工单）
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  elder_id INTEGER NOT NULL,
  anomaly_id INTEGER,
  voice_check_id INTEGER,
  level INTEGER NOT NULL CHECK (level IN (1, 2, 3)),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'acked', 'resolved')),
  message TEXT,
  suggested_action TEXT,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  acked_at INTEGER,
  resolved_at INTEGER,
  acked_by INTEGER,
  resolved_by INTEGER,
  resolution_note TEXT,
  FOREIGN KEY (elder_id) REFERENCES elders(id),
  FOREIGN KEY (anomaly_id) REFERENCES anomalies(id),
  FOREIGN KEY (voice_check_id) REFERENCES voice_checks(id),
  FOREIGN KEY (acked_by) REFERENCES users(id),
  FOREIGN KEY (resolved_by) REFERENCES users(id)
);

-- 常用查询索引
CREATE INDEX IF NOT EXISTS idx_door_events_elder_time ON door_events(elder_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_door_events_device ON door_events(device_id);
CREATE INDEX IF NOT EXISTS idx_anomalies_elder ON anomalies(elder_id, status);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status, created_at);
CREATE INDEX IF NOT EXISTS idx_devices_elder ON devices(elder_id);
