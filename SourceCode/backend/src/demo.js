const path = require('node:path');
const express = require('express');
const port = 5174;
process.env.FRONTEND_PORT = String(port);
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1:' + port;
const db = require('./config/database');
const { ensureDatabaseReady } = require('./services/seedService');
const { createApp } = require('./app');

async function start() {
  await db.initDatabase();
  await ensureDatabaseReady();
  const site = express();
  const dist = path.resolve(__dirname, '../../frontend/dist');
  const api = createApp();
  site.use((req, res, next) => {
    if (!/^\/(api|api-docs|uploads)([/.]|$)/.test(req.path)) return next();
    api(req, res, next);
  });
  site.use(express.static(dist));
  site.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  const server = site.listen(port, '127.0.0.1', () => console.log(process.env.PUBLIC_BASE_URL));
  process.once('SIGINT', () => server.close(() => db.closeDatabase()));
}
start().catch(err => { console.error(err); process.exitCode = 1; });

