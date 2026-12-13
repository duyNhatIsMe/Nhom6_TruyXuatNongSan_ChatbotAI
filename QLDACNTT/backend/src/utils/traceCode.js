const crypto = require('crypto');
const env = require('../config/env');
const { removeVietnameseTones } = require('./vietnamese');

// Unambiguous uppercase alphanumeric characters (no 0/O, 1/I/L)
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function buildProductPrefix(productName = 'NS') {
  const clean = removeVietnameseTones(productName)
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim();

  if (!clean) return 'AGRI';

  const words = clean.split(/\s+/).filter(Boolean);
  let prefix = '';
  if (words.length >= 3) {
    prefix = words.slice(0, 4).map((w) => w[0]).join('');
  } else if (words.length === 2) {
    prefix = (words[0].slice(0, 2) + words[1].slice(0, 2)).slice(0, 4);
  } else {
    prefix = words[0].slice(0, 4);
  }

  return prefix.padEnd(3, 'X').slice(0, 4);
}

/**
 * Generates an unpredictable trace code using cryptographically secure random bytes.
 * Format: D4T-<3-4 char product prefix>-<8 random chars>
 * Contains no PII or sequential identifiers.
 */
function generateTraceCode(productName = 'NS') {
  const prefix = buildProductPrefix(productName);
  const bytes = crypto.randomBytes(8);
  let token = '';
  for (let i = 0; i < 8; i += 1) {
    token += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `D4T-${prefix}-${token}`;
}

function hashIpAddress(ip = 'unknown') {
  return crypto
    .createHash('sha256')
    .update(`d4t-ip-salt:${ip}`)
    .digest('hex')
    .slice(0, 32);
}

/**
 * Signs a lightweight HMAC-SHA256 QR verification token (16 hex chars) bound to traceCode.
 * Ensures public consumers must scan an authentic QR code issued by the system before unlocking full details.
 */
function signQrToken(traceCode) {
  const normalized = String(traceCode || '').trim().toUpperCase();
  return crypto
    .createHmac('sha256', env.jwtSecret)
    .update(`d4t-qr:${normalized}`)
    .digest('hex')
    .slice(0, 16);
}

function verifyQrToken(traceCode, candidateToken) {
  if (!traceCode || !candidateToken || typeof candidateToken !== 'string') {
    return false;
  }
  const cleanCandidate = candidateToken.trim().toLowerCase();
  const expected = signQrToken(traceCode).toLowerCase();
  if (cleanCandidate.length !== expected.length) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(
      Buffer.from(cleanCandidate, 'utf8'),
      Buffer.from(expected, 'utf8')
    );
  } catch {
    return false;
  }
}

module.exports = {
  generateTraceCode,
  hashIpAddress,
  signQrToken,
  verifyQrToken,
};
