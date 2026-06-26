import type { DoorEvent } from '../types.js';
import { updateBaselineIncremental } from './baseline.js';
import { detectAnomalies } from './anomalyDetector.js';
import { startVoiceCheck } from './voiceCheck.js';

// 门磁事件处理钩子（Task 5/6/7 会实现具体逻辑）
export async function onDoorEvent(event: DoorEvent): Promise<void> {
  // Task 5: 更新行为基线（异步，不阻塞）
  updateBaselineIncremental(event).catch((err) =>
    console.error('[baseline] 更新失败:', err)
  );
  // Task 6: 异常检测
  const anomalies = await detectAnomalies(event).catch((err) => {
    console.error('[anomaly] 检测失败:', err);
    return [];
  });
  // Task 7: 为每条新异常触发语音确认
  for (const anomaly of anomalies) {
    try {
      startVoiceCheck(anomaly);
    } catch (err) {
      console.error('[voiceCheck] 启动失败:', err);
    }
  }
}
