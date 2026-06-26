// 种子数据脚本：pnpm db:seed
// 重置数据库并插入多老人、多用户、设备、事件、基线、异常、语音确认及告警
import { db, initDb, resetDb } from './db.js';

// 重置并重建数据库
resetDb();
initDb();

// 工具：生成某天指定时刻的时间戳（毫秒），带 ±jitter 分钟抖动
function tsAt(dayOffset: number, hour: number, minute: number, jitterMin = 15): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  const jitter = Math.floor((Math.random() - 0.5) * jitterMin * 2) * 60 * 1000;
  return d.getTime() + jitter;
}

// 工具：在 base 之上加 [min, max] 分钟
function plusMinutes(base: number, min: number, max: number): number {
  const delta = (min + Math.floor(Math.random() * (max - min + 1))) * 60 * 1000;
  return base + delta;
}

// 工具：分钟转 HH:MM 显示
function minutesToHHMM(m: number): string {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

const seed = db.transaction(() => {
  // ========== 用户 ==========
  // 家属用户
  const family1Id = db
    .prepare(`INSERT INTO users (name, role, phone, community_id) VALUES (?, 'family', ?, ?)`)
    .run('王丽', '13800000001', 1).lastInsertRowid as number;
  const family2Id = db
    .prepare(`INSERT INTO users (name, role, phone, community_id) VALUES (?, 'family', ?, ?)`)
    .run('李强', '13800000003', 1).lastInsertRowid as number;
  const family3Id = db
    .prepare(`INSERT INTO users (name, role, phone, community_id) VALUES (?, 'family', ?, ?)`)
    .run('赵敏', '13800000004', 2).lastInsertRowid as number;
  const family4Id = db
    .prepare(`INSERT INTO users (name, role, phone, community_id) VALUES (?, 'family', ?, ?)`)
    .run('陈伟', '13800000005', 1).lastInsertRowid as number;

  // 网格员用户
  const grid1Id = db
    .prepare(`INSERT INTO users (name, role, phone, community_id) VALUES (?, 'grid_worker', ?, ?)`)
    .run('张网格员', '13800000002', 1).lastInsertRowid as number;
  db.prepare(
    `INSERT INTO users (name, role, phone, community_id) VALUES (?, 'grid_worker', ?, ?)`
  ).run('刘网格员', '13800000006', 2);

  // 管理员
  db.prepare(
    `INSERT INTO users (name, role, phone, community_id) VALUES (?, 'admin', ?, ?)`
  ).run('系统管理员', '13800000099', null);

  // ========== 老人 ==========
  // 老人 1：王阿姨，72 岁，女，正常状态
  const elder1Id = db
    .prepare(
      `INSERT INTO elders (name, age, gender, address, community_id, family_user_id, status)
       VALUES (?, ?, 'female', ?, ?, ?, 'normal')`
    )
    .run('王阿姨', 72, '幸福小区 3 栋 201', 1, family1Id).lastInsertRowid as number;

  // 老人 2：李大爷，78 岁，男，观察状态（近期活动异常）
  const elder2Id = db
    .prepare(
      `INSERT INTO elders (name, age, gender, address, community_id, family_user_id, status)
       VALUES (?, ?, 'male', ?, ?, ?, 'watch')`
    )
    .run('李大爷', 78, '幸福小区 5 栋 102', 1, family2Id).lastInsertRowid as number;

  // 老人 3：张奶奶，81 岁，女，告警状态（长时间无活动）
  const elder3Id = db
    .prepare(
      `INSERT INTO elders (name, age, gender, address, community_id, family_user_id, status)
       VALUES (?, ?, 'female', ?, ?, ?, 'alert')`
    )
    .run('张奶奶', 81, '和平里 2 栋 305', 2, family3Id).lastInsertRowid as number;

  // 老人 4：陈爷爷，69 岁，男，正常状态
  const elder4Id = db
    .prepare(
      `INSERT INTO elders (name, age, gender, address, community_id, family_user_id, status)
       VALUES (?, ?, 'male', ?, ?, ?, 'normal')`
    )
    .run('陈爷爷', 69, '幸福小区 1 栋 103', 1, family4Id).lastInsertRowid as number;

  // 老人-家属关联
  db.prepare(`INSERT INTO elder_family (elder_id, user_id, relation) VALUES (?, ?, ?)`).run(elder1Id, family1Id, '女儿');
  db.prepare(`INSERT INTO elder_family (elder_id, user_id, relation) VALUES (?, ?, ?)`).run(elder2Id, family2Id, '儿子');
  db.prepare(`INSERT INTO elder_family (elder_id, user_id, relation) VALUES (?, ?, ?)`).run(elder3Id, family3Id, '女儿');
  db.prepare(`INSERT INTO elder_family (elder_id, user_id, relation) VALUES (?, ?, ?)`).run(elder4Id, family4Id, '儿子');

  // ========== 设备 ==========
  const devices: Record<string, { bedroomId: number; entranceId: number }> = {};

  function createDevices(elderId: number, idx: number) {
    const bedId = db
      .prepare(`INSERT INTO devices (elder_id, device_type, door_name, device_id, status, battery_level) VALUES (?, 'door_sensor', 'bedroom', ?, 'active', ?)`)
      .run(elderId, `DS-BED-${String(idx).padStart(3, '0')}`, 85 + Math.floor(Math.random() * 15)).lastInsertRowid as number;
    const entId = db
      .prepare(`INSERT INTO devices (elder_id, device_type, door_name, device_id, status, battery_level) VALUES (?, 'door_sensor', 'entrance', ?, 'active', ?)`)
      .run(elderId, `DS-ENT-${String(idx).padStart(3, '0')}`, 80 + Math.floor(Math.random() * 18)).lastInsertRowid as number;
    return { bedroomId: bedId, entranceId: entId };
  }

  devices['e1'] = createDevices(elder1Id, 1);
  devices['e2'] = createDevices(elder2Id, 2);
  devices['e3'] = createDevices(elder3Id, 3);
  devices['e4'] = createDevices(elder4Id, 4);

  // 张奶奶的卧室门磁设为离线
  db.prepare(`UPDATE devices SET status = 'offline' WHERE id = ?`).run(devices['e3'].bedroomId);

  // ========== 门磁事件 ==========
  const insertEvent = db.prepare(
    `INSERT INTO door_events (elder_id, device_id, door, event, timestamp) VALUES (?, ?, ?, ?, ?)`
  );

  // 王阿姨：正常作息，7 天历史 + 今天
  function generateNormalRoutine(elderId: number, dev: { bedroomId: number; entranceId: number }, dayOffset: number) {
    const wakeUp = tsAt(dayOffset, 6, 45, 10);
    insertEvent.run(elderId, dev.bedroomId, 'bedroom', 'open', wakeUp);

    const goOut = tsAt(dayOffset, 7, 30, 10);
    insertEvent.run(elderId, dev.entranceId, 'entrance', 'open', goOut);
    insertEvent.run(elderId, dev.entranceId, 'entrance', 'close', plusMinutes(goOut, 2, 8));

    const comeHome = tsAt(dayOffset, 9, 30, 15);
    insertEvent.run(elderId, dev.entranceId, 'entrance', 'open', comeHome);
    insertEvent.run(elderId, dev.entranceId, 'entrance', 'close', plusMinutes(comeHome, 2, 5));

    const napStart = tsAt(dayOffset, 12, 30, 10);
    insertEvent.run(elderId, dev.bedroomId, 'bedroom', 'open', napStart);
    const napEnd = tsAt(dayOffset, 14, 0, 10);
    insertEvent.run(elderId, dev.bedroomId, 'bedroom', 'close', napEnd);

    const walk = tsAt(dayOffset, 17, 30, 15);
    insertEvent.run(elderId, dev.entranceId, 'entrance', 'open', walk);
    insertEvent.run(elderId, dev.entranceId, 'entrance', 'close', plusMinutes(walk, 2, 5));

    const walkEnd = tsAt(dayOffset, 18, 30, 15);
    insertEvent.run(elderId, dev.entranceId, 'entrance', 'open', walkEnd);
    insertEvent.run(elderId, dev.entranceId, 'entrance', 'close', plusMinutes(walkEnd, 2, 5));

    insertEvent.run(elderId, dev.bedroomId, 'bedroom', 'close', tsAt(dayOffset, 21, 30, 10));
  }

  // 王阿姨：7 天 + 今天
  for (let d = -7; d <= 0; d++) generateNormalRoutine(elder1Id, devices['e1'], d);

  // 李大爷：前几天正常，最近 3 天起床越来越晚、活动减少（观察状态）
  for (let d = -7; d <= -3; d++) generateNormalRoutine(elder2Id, devices['e2'], d);
  for (let d = -2; d <= 0; d++) {
    const wakeUp = tsAt(d, 9, 30, 20); // 起床晚了
    insertEvent.run(elder2Id, devices['e2'].bedroomId, 'bedroom', 'open', wakeUp);
    // 只出门一次，很快回来
    const goOut = tsAt(d, 10, 30, 15);
    insertEvent.run(elder2Id, devices['e2'].entranceId, 'entrance', 'open', goOut);
    insertEvent.run(elder2Id, devices['e2'].entranceId, 'entrance', 'close', plusMinutes(goOut, 5, 15));
    const comeHome = tsAt(d, 11, 0, 10);
    insertEvent.run(elder2Id, devices['e2'].entranceId, 'entrance', 'open', comeHome);
    insertEvent.run(elder2Id, devices['e2'].entranceId, 'entrance', 'close', plusMinutes(comeHome, 2, 5));
    insertEvent.run(elder2Id, devices['e2'].bedroomId, 'bedroom', 'close', tsAt(d, 20, 0, 15));
  }

  // 张奶奶：正常作息到前天，昨天和今天完全没有活动（告警）
  for (let d = -7; d <= -2; d++) generateNormalRoutine(elder3Id, devices['e3'], d);
  // 昨天和今天无事件

  // 陈爷爷：正常作息，有两次晚间散步
  for (let d = -7; d <= 0; d++) {
    generateNormalRoutine(elder4Id, devices['e4'], d);
    // 额外晚间散步
    if (Math.random() > 0.4) {
      const nightWalk = tsAt(d, 20, 0, 15);
      insertEvent.run(elder4Id, devices['e4'].entranceId, 'entrance', 'open', nightWalk);
      insertEvent.run(elder4Id, devices['e4'].entranceId, 'entrance', 'close', plusMinutes(nightWalk, 2, 5));
      const nightWalkEnd = tsAt(d, 20, 45, 10);
      insertEvent.run(elder4Id, devices['e4'].entranceId, 'entrance', 'open', nightWalkEnd);
      insertEvent.run(elder4Id, devices['e4'].entranceId, 'entrance', 'close', plusMinutes(nightWalkEnd, 2, 5));
    }
  }

  // ========== 行为基线 ==========
  const insertBaseline = db.prepare(
    `INSERT INTO baselines (elder_id, node_key, mean_minutes, std_minutes, p5_minutes, p95_minutes, sample_count)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  // 王阿姨基线
  insertBaseline.run(elder1Id, 'wake_up', 405, 10, 390, 420, 14);   // 6:45
  insertBaseline.run(elder1Id, 'go_out', 450, 10, 435, 465, 14);    // 7:30
  insertBaseline.run(elder1Id, 'come_home', 570, 15, 545, 590, 14); // 9:30
  insertBaseline.run(elder1Id, 'sleep', 1290, 10, 1275, 1310, 14);  // 21:30

  // 李大爷基线
  insertBaseline.run(elder2Id, 'wake_up', 420, 15, 400, 445, 10);   // 7:00
  insertBaseline.run(elder2Id, 'go_out', 465, 15, 440, 485, 10);    // 7:45
  insertBaseline.run(elder2Id, 'come_home', 585, 20, 555, 610, 10); // 9:45
  insertBaseline.run(elder2Id, 'sleep', 1305, 15, 1280, 1325, 10);  // 21:45

  // 张奶奶基线
  insertBaseline.run(elder3Id, 'wake_up', 390, 12, 375, 410, 12);   // 6:30
  insertBaseline.run(elder3Id, 'go_out', 440, 12, 425, 460, 12);    // 7:20
  insertBaseline.run(elder3Id, 'come_home', 560, 15, 535, 580, 12); // 9:20
  insertBaseline.run(elder3Id, 'sleep', 1260, 10, 1245, 1280, 12);  // 21:00

  // 陈爷爷基线
  insertBaseline.run(elder4Id, 'wake_up', 380, 8, 368, 395, 14);    // 6:20
  insertBaseline.run(elder4Id, 'go_out', 430, 10, 415, 450, 14);    // 7:10
  insertBaseline.run(elder4Id, 'come_home', 550, 12, 530, 570, 14); // 9:10
  insertBaseline.run(elder4Id, 'sleep', 1290, 12, 1270, 1310, 14);  // 21:30

  // ========== 异常记录 ==========
  const now = Date.now();

  // 李大爷：起床时间异常（最近 3 天持续晚起）
  const anomaly1Id = db
    .prepare(`INSERT INTO anomalies (elder_id, type, description, detected_at, status) VALUES (?, ?, ?, ?, ?)`)
    .run(elder2Id, 'abnormal_period', '近 3 天起床时间持续延后至 9:30，偏离基线 2.5 小时', tsAt(-1, 10, 0, 0), 'pending')
    .lastInsertRowid as number;

  // 张奶奶：长时间无活动（超过 24 小时无门磁事件）
  const anomaly2Id = db
    .prepare(`INSERT INTO anomalies (elder_id, type, description, detected_at, status) VALUES (?, ?, ?, ?, ?)`)
    .run(elder3Id, 'long_inactive', '已超过 24 小时无任何门磁活动', tsAt(0, 8, 0, 0), 'pending')
    .lastInsertRowid as number;

  // 张奶奶：缺少起床节点
  const anomaly3Id = db
    .prepare(`INSERT INTO anomalies (elder_id, type, description, detected_at, status) VALUES (?, ?, ?, ?, ?)`)
    .run(elder3Id, 'missing_node', '今日未检测到起床事件（卧室门 open）', tsAt(0, 10, 0, 0), 'pending')
    .lastInsertRowid as number;

  // 已解决的异常（王阿姨前一天出门晚了，但已确认安全）
  db.prepare(`INSERT INTO anomalies (elder_id, type, description, detected_at, status, resolved_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(elder1Id, 'abnormal_period', '出门时间比基线晚 40 分钟', tsAt(-3, 9, 0, 0), 'resolved', tsAt(-3, 10, 30, 0));

  // ========== 语音确认 ==========
  // 李大爷的语音确认（待响应）
  const vc1Id = db
    .prepare(`INSERT INTO voice_checks (anomaly_id, elder_id, status, question, created_at, timeout_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(anomaly1Id, elder2Id, 'pending', '李大爷您好，系统注意到您最近几天起床比较晚，请问您身体还好吗？有什么需要帮助的吗？', tsAt(-1, 10, 5, 0), tsAt(-1, 10, 35, 0))
    .lastInsertRowid as number;

  // 张奶奶的语音确认（已超时）
  db.prepare(`INSERT INTO voice_checks (anomaly_id, elder_id, status, question, created_at, timeout_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(anomaly2Id, elder3Id, 'timeout', '张奶奶您好，系统已经超过一天没有检测到您的活动，请问您还好吗？', tsAt(0, 8, 5, 0), tsAt(0, 8, 35, 0));

  // 张奶奶第二条语音确认（待响应）
  db.prepare(`INSERT INTO voice_checks (anomaly_id, elder_id, status, question, created_at, timeout_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(anomaly3Id, elder3Id, 'pending', '张奶奶，您今天还没起床吗？需要我们联系家人来看看您吗？', tsAt(0, 10, 5, 0), tsAt(0, 10, 35, 0));

  // 已确认安全的语音确认（王阿姨之前那次）
  db.prepare(`INSERT INTO voice_checks (anomaly_id, elder_id, status, question, response, llm_judgment, created_at, responded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(null, elder1Id, 'responded', '王阿姨您好，今天出门比平时晚一些，一切还好吗？', '嗯，挺好的，今天早上多睡了一会儿', 'safe', tsAt(-3, 9, 5, 0), tsAt(-3, 9, 8, 0));

  // ========== 告警 ==========
  // 张奶奶 - 3 级告警（语音确认超时，升级为紧急）
  db.prepare(`INSERT INTO alerts (elder_id, anomaly_id, voice_check_id, level, status, message, suggested_action, created_at, acked_at, acked_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(elder3Id, anomaly2Id, null, 3, 'acked', '张奶奶超过 24 小时无活动，语音确认超时，建议立即上门查看', '立即联系社区网格员上门查看，同时通知家属', tsAt(0, 8, 35, 0), tsAt(0, 8, 45, 0), grid1Id);

  // 张奶奶 - 2 级告警（持续未响应）
  db.prepare(`INSERT INTO alerts (elder_id, anomaly_id, voice_check_id, level, status, message, suggested_action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(elder3Id, anomaly3Id, null, 2, 'pending', '张奶奶今日仍未检测到起床活动，第二次语音确认进行中', '等待语音确认结果，若再次超时则升级为 3 级', tsAt(0, 10, 10, 0));

  // 李大爷 - 1 级告警（行为偏离）
  db.prepare(`INSERT INTO alerts (elder_id, anomaly_id, voice_check_id, level, status, message, suggested_action, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(elder2Id, anomaly1Id, vc1Id, 1, 'pending', '李大爷近 3 天起床时间持续延后，语音确认等待中', '等待语音确认，关注后续活动是否恢复正常', tsAt(-1, 10, 10, 0));

  // 已解决的告警（王阿姨之前的 1 级告警）
  db.prepare(`INSERT INTO alerts (elder_id, anomaly_id, level, status, message, suggested_action, created_at, acked_at, acked_by, resolved_at, resolved_by, resolution_note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(elder1Id, null, 1, 'resolved', '王阿姨出门时间偏晚，语音确认已确认安全', '无需行动，已确认安全', tsAt(-3, 9, 10, 0), tsAt(-3, 9, 15, 0), grid1Id, tsAt(-3, 10, 30, 0), grid1Id, '王阿姨确认只是多睡了一会儿，已恢复正常');
});

seed();

const counts = {
  users: (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c,
  elders: (db.prepare('SELECT COUNT(*) as c FROM elders').get() as { c: number }).c,
  devices: (db.prepare('SELECT COUNT(*) as c FROM devices').get() as { c: number }).c,
  events: (db.prepare('SELECT COUNT(*) as c FROM door_events').get() as { c: number }).c,
  baselines: (db.prepare('SELECT COUNT(*) as c FROM baselines').get() as { c: number }).c,
  anomalies: (db.prepare('SELECT COUNT(*) as c FROM anomalies').get() as { c: number }).c,
  voiceChecks: (db.prepare('SELECT COUNT(*) as c FROM voice_checks').get() as { c: number }).c,
  alerts: (db.prepare('SELECT COUNT(*) as c FROM alerts').get() as { c: number }).c,
};

console.log('✅ 种子数据插入完成');
console.log(`   - 用户：${counts.users} 位（家属 4、网格员 2、管理员 1）`);
console.log(`   - 老人：${counts.elders} 位（王阿姨-正常、李大爷-观察、张奶奶-告警、陈爷爷-正常）`);
console.log(`   - 设备：${counts.devices} 个（每人卧室+大门门磁）`);
console.log(`   - 门磁事件：${counts.events} 条（8 天）`);
console.log(`   - 行为基线：${counts.baselines} 条`);
console.log(`   - 异常记录：${counts.anomalies} 条`);
console.log(`   - 语音确认：${counts.voiceChecks} 条`);
console.log(`   - 告警工单：${counts.alerts} 条`);
