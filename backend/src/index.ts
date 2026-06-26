import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import { initDb } from './db.js';
import { setupWebSocket } from './ws.js';
import eventsRouter from './routes/events.js';
import baselinesRouter from './routes/baselines.js';
import eldersRouter from './routes/elders.js';
import alertsRouter from './routes/alerts.js';
import anomaliesRouter from './routes/anomalies.js';
import voiceChecksRouter from './routes/voiceChecks.js';
import { escalateAlerts } from './services/alertManager.js';
import { checkVoiceTimeouts } from './services/voiceCheck.js';

const app = express();
app.use(cors());
app.use(express.json());

// 健康检查路由
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: Date.now() });
});

// 门磁事件路由
app.use('/api/events', eventsRouter);

// 老人管理路由
app.use('/api/elders', eldersRouter);

// 告警管理路由
app.use('/api/alerts', alertsRouter);

// 行为基线路由
app.use('/api/baselines', baselinesRouter);

// 异常检测路由
app.use('/api/anomalies', anomaliesRouter);

// 语音确认路由（Task 7）
app.use('/api/voice-checks', voiceChecksRouter);

// 创建 HTTP server 并挂载 WebSocket
const server = createServer(app);
setupWebSocket(server);

// 启动时初始化数据库
initDb();

const PORT = Number(process.env.PORT) || 3001;
server.listen(PORT, () => {
  console.log(`🚀 安康守后端服务已启动：http://localhost:${PORT}`);
  console.log('   WebSocket 已挂载，健康检查：GET /api/health');
});

// Task 7：定时任务
// - 每分钟扫描告警升级（1→2 / 2→3）
// - 每分钟扫描语音确认超时
const SCHEDULE_INTERVAL_MS = 60 * 1000;
setInterval(() => {
  try {
    escalateAlerts();
  } catch (err) {
    console.error('[scheduler] escalateAlerts 失败:', err);
  }
}, SCHEDULE_INTERVAL_MS);
setInterval(() => {
  try {
    checkVoiceTimeouts();
  } catch (err) {
    console.error('[scheduler] checkVoiceTimeouts 失败:', err);
  }
}, SCHEDULE_INTERVAL_MS);
