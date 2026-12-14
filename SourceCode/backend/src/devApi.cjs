const { createApp } = require('./app');
const db = require('./config/database');
const { ensureDatabaseReady } = require('./services/seedService');

// Vite may reload its config without exiting the Node process.
let ready;
module.exports = function getDevApi() {
  if (!ready) {
    ready = (async () => {
      await db.initDatabase();
      await ensureDatabaseReady();
      return createApp();
    })().catch(async error => {
      ready = undefined;
      await db.closeDatabase();
      throw error;
    });
  }
  return ready;
};
