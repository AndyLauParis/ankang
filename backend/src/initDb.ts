// 独立可运行的数据库初始化脚本：pnpm db:init
import { initDb } from './db.js';

initDb();
console.log('✅ 数据库初始化完成');
