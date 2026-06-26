import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';

// 维护所有已连接的 WebSocket 客户端
const clients = new Set<WebSocket>();

// 挂载 WebSocket 服务到 HTTP server
export function setupWebSocket(server: HttpServer): void {
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    clients.add(ws);
    ws.on('close', () => clients.delete(ws));
    ws.on('error', () => clients.delete(ws));
  });
}

// 向所有客户端广播消息：{ type, payload, timestamp }
export function broadcast(type: string, payload: unknown): void {
  const message = JSON.stringify({ type, payload, timestamp: Date.now() });
  for (const ws of clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }
}
