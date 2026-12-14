const env = require('./config/env');
const db = require('./config/database');
const { ensureDatabaseReady } = require('./services/seedService');
const { createApp } = require('./app');

async function startServer() {
  const dbInfo = await db.initDatabase();
  console.log(
    `[DB] Kết nối thành công (${dbInfo.client}${dbInfo.engine ? ` / ${dbInfo.engine}` : ''})`
  );

  const seedRes = await ensureDatabaseReady();
  if (!seedRes.skipped) {
    console.log('[DB] Tự động nạp dữ liệu mẫu ban đầu thành công:', seedRes.counts);
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[API] D4T Trace Backend đang chạy tại http://localhost:${env.port}`);
    console.log(`[API] Tài liệu Swagger OpenAPI: http://localhost:${env.port}/api-docs`);
  });

  server.once('error', async (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error('[API] Cổng ' + env.port + ' đang được sử dụng. Kiểm tra backend đang chạy hoặc đổi PORT trong backend/.env rồi khởi động lại backend và Vite.');
    } else {
      console.error('[API] Không thể mở máy chủ:', err);
    }
    process.exitCode = 1;
    await db.closeDatabase();
  });

  const shutdown = async () => {
    server.close(async () => {
      await db.closeDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('[FATAL] Không thể khởi động máy chủ:', err);
  process.exit(1);
});
