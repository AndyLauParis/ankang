import 'dotenv/config';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 数据库文件路径（默认 ./data/ankangshou.db）
const dbPath = process.env.DB_PATH || './data/ankangshou.db';

// 确保数据目录存在
const dbDir = path.dirname(dbPath);
if (dbDir && !fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// 导出数据库实例
export const db = new Database(dbPath);

// 启用 WAL 模式与外键约束
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// 定位 schema.sql（兼容 tsx 运行与编译后 node 运行）
function findSchema(): string {
  const candidates = [
    path.join(__dirname, 'schema.sql'), // tsx 运行时（src 目录）
    path.join(__dirname, '..', 'src', 'schema.sql'), // 编译后 dist 目录回溯到 src
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('schema.sql 未找到');
}

// 初始化数据库：读取 schema.sql 执行建表
export function initDb(): void {
  const schema = fs.readFileSync(findSchema(), 'utf-8');
  db.exec(schema);
}

// 重置数据库：删除所有表（供 seed 使用，按依赖逆序删除）
export function resetDb(): void {
  db.exec(`
    DROP TABLE IF EXISTS alerts;
    DROP TABLE IF EXISTS voice_checks;
    DROP TABLE IF EXISTS anomalies;
    DROP TABLE IF EXISTS baselines;
    DROP TABLE IF EXISTS door_events;
    DROP TABLE IF EXISTS devices;
    DROP TABLE IF EXISTS elder_family;
    DROP TABLE IF EXISTS elders;
    DROP TABLE IF EXISTS users;
  `);
}
