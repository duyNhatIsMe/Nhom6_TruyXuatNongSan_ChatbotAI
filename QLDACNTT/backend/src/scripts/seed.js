const db = require('../config/database');
const { seedFromFile } = require('../services/seedService');

async function main() {
  const reset = process.argv.includes('--reset');
  const force = process.argv.includes('--force');

  try {
    const info = await db.initDatabase();
    console.log(`[Seed] Đã kết nối CSDL (${info.client}${info.engine ? ` / ${info.engine}` : ''})`);

    const result = await seedFromFile({ reset, force });
    if (result.skipped) {
      console.log(`[Seed] Bỏ qua: ${result.reason} (dùng "npm run seed:reset" để nạp lại từ đầu)`);
    } else {
      console.log('[Seed] Nạp dữ liệu mẫu thành công:', result.counts);
    }
  } catch (err) {
    console.error('[Seed] Lỗi nạp dữ liệu:', err.message);
    process.exitCode = 1;
  } finally {
    await db.closeDatabase();
  }
}

main();
