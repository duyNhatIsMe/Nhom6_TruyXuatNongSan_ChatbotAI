const os = require('os');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const VIRTUAL_IFACE_PATTERN =
  /vethernet|vmware|virtualbox|vbox|wsl|loopback|hyper-v|docker|tailscale|zerotier|hamachi|nordlynx|tun\d*|tap\d*/i;

function isPrivateLanIpv4(ip) {
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(ip)) return 20;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip)) return 15;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(ip)) return 10;
  return 0;
}

function detectCurrentLanIpv4() {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!Array.isArray(addrs) || VIRTUAL_IFACE_PATTERN.test(name)) continue;

    for (const addr of addrs) {
      const family = typeof addr.family === 'string' ? addr.family : String(addr.family);
      if (family !== 'IPv4' && family !== '4') continue;
      if (addr.internal) continue;
      if (!addr.address || addr.address.startsWith('127.') || addr.address.startsWith('169.254.')) {
        continue;
      }

      let score = isPrivateLanIpv4(addr.address);
      if (/wi-?fi|wlan|wireless/i.test(name)) {
        score += 100;
      } else if (/ethernet|en0|eth0/i.test(name)) {
        score += 50;
      }

      candidates.push({ name, ip: addr.address, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.length > 0 ? candidates[0].ip : null;
}

const frontendPort = Number(process.env.FRONTEND_PORT || 5173);
const rawPublicBaseUrl = (process.env.PUBLIC_BASE_URL || 'auto').trim();

function getDynamicPublicBaseUrl() {
  if (rawPublicBaseUrl && rawPublicBaseUrl.toLowerCase() !== 'auto') {
    return rawPublicBaseUrl.replace(/\/+$/, '');
  }
  const lanIp = detectCurrentLanIpv4();
  if (lanIp) {
    return `http://${lanIp}:${frontendPort}`;
  }
  return `http://localhost:${frontendPort}`;
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT || 4000),
  frontendPort,
  publicBaseUrlMode: !rawPublicBaseUrl || rawPublicBaseUrl.toLowerCase() === 'auto' ? 'auto' : 'static',
  publicBaseUrl: getDynamicPublicBaseUrl(),
  getDynamicPublicBaseUrl,
  detectCurrentLanIpv4,
  corsOrigins: parseOrigins(process.env.CORS_ORIGINS),
  jwtSecret: process.env.JWT_SECRET || 'd4t-nongsan-dev-secret-key-2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dbClient: (process.env.DB_CLIENT || 'sqlite').toLowerCase(),
  sqlitePath: path.resolve(
    __dirname,
    '../../',
    process.env.SQLITE_PATH || '../database/nongsan_trace.sqlite'
  ),
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'nongsan_trace_d4t',
  },
  llm: {
    provider: (process.env.LLM_PROVIDER || 'local_grounded').toLowerCase(),
    ollamaBaseUrl: (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, ''),
    ollamaModel: process.env.OLLAMA_MODEL || 'qwen2.5:3b',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  },
  qrScanCooldownSeconds: Number(process.env.QR_SCAN_COOLDOWN_SECONDS || 60),
  paths: {
    backendRoot: path.resolve(__dirname, '../../'),
    projectRoot: path.resolve(__dirname, '../../../'),
    databaseDir: path.resolve(__dirname, '../../../database'),
    uploadsDir: path.resolve(__dirname, '../../uploads'),
    uploadImagesDir: path.resolve(__dirname, '../../uploads/images'),
  },
};

module.exports = env;
