const fs = require('fs');
const path = require('path');
const env = require('./env');

let sqliteNativeDb = null;
let sqlJsDb = null;
let sqlJsMode = false;
let mysqlPool = null;
let activeClient = null;
let currentSqliteFilePath = null;

function normalizeRow(row) {
  if (!row || typeof row !== 'object') return row;
  return { ...row };
}

function normalizeParams(params = []) {
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (p instanceof Date) return p.toISOString().slice(0, 19).replace('T', ' ');
    return p;
  });
}

function persistSqlJs() {
  if (!sqlJsMode || !sqlJsDb || !currentSqliteFilePath || currentSqliteFilePath === ':memory:') {
    return;
  }
  const dir = path.dirname(currentSqliteFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const binary = sqlJsDb.export();
  fs.writeFileSync(currentSqliteFilePath, Buffer.from(binary));
}

async function initDatabase(options = {}) {
  const client = (options.client || env.dbClient || 'sqlite').toLowerCase();
  activeClient = client;

  if (client === 'mysql') {
    const mysql = require('mysql2/promise');
    mysqlPool = mysql.createPool({
      host: env.mysql.host,
      port: env.mysql.port,
      user: env.mysql.user,
      password: env.mysql.password,
      database: env.mysql.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      multipleStatements: true,
      charset: 'utf8mb4',
    });
    await mysqlPool.query('SELECT 1');
    return { client: 'mysql' };
  }

  // SQLite mode (zero-config, 100% free)
  const dbPath = options.sqlitePath || env.sqlitePath;
  currentSqliteFilePath = dbPath;

  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  // Prefer Node built-in node:sqlite (Node 22.5+ / Node 26) for true native SQLite speed & WAL safety
  let builtInSqlite = null;
  try {
    builtInSqlite = require('node:sqlite');
  } catch {
    builtInSqlite = null;
  }

  if (builtInSqlite && builtInSqlite.DatabaseSync) {
    sqlJsMode = false;
    sqliteNativeDb = new builtInSqlite.DatabaseSync(dbPath);
    sqliteNativeDb.exec('PRAGMA foreign_keys = ON;');
    if (dbPath !== ':memory:') {
      sqliteNativeDb.exec('PRAGMA journal_mode = WAL;');
    }
    return { client: 'sqlite', engine: 'node:sqlite', path: dbPath };
  }

  // Pure JS fallback via sql.js for older Node versions
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs();
  sqlJsMode = true;
  if (dbPath !== ':memory:' && fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    sqlJsDb = new SQL.Database(fileBuffer);
  } else {
    sqlJsDb = new SQL.Database();
  }
  sqlJsDb.run('PRAGMA foreign_keys = ON;');
  return { client: 'sqlite', engine: 'sql.js', path: dbPath };
}

function getClient() {
  return activeClient || env.dbClient || 'sqlite';
}

async function query(sql, params = []) {
  const safeParams = normalizeParams(params);
  if (getClient() === 'mysql') {
    const [rows] = await mysqlPool.execute(sql, safeParams);
    return rows;
  }

  if (sqlJsMode) {
    const stmt = sqlJsDb.prepare(sql);
    stmt.bind(safeParams);
    const rows = [];
    while (stmt.step()) {
      rows.push(normalizeRow(stmt.getAsObject()));
    }
    stmt.free();
    return rows;
  }

  const stmt = sqliteNativeDb.prepare(sql);
  return stmt.all(...safeParams).map(normalizeRow);
}

async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

async function execute(sql, params = []) {
  const safeParams = normalizeParams(params);
  if (getClient() === 'mysql') {
    const [result] = await mysqlPool.execute(sql, safeParams);
    return {
      insertId: Number(result.insertId || 0),
      affectedRows: Number(result.affectedRows || 0),
    };
  }

  if (sqlJsMode) {
    sqlJsDb.run(sql, safeParams);
    const idRes = sqlJsDb.exec('SELECT last_insert_rowid() AS id, changes() AS changes');
    const insertId = idRes[0]?.values?.[0]?.[0] || 0;
    const affectedRows = idRes[0]?.values?.[0]?.[1] || 0;
    persistSqlJs();
    return { insertId: Number(insertId), affectedRows: Number(affectedRows) };
  }

  const stmt = sqliteNativeDb.prepare(sql);
  const info = stmt.run(...safeParams);
  return {
    insertId: Number(info.lastInsertRowid || 0),
    affectedRows: Number(info.changes || 0),
  };
}

async function execScript(sqlScript) {
  if (getClient() === 'mysql') {
    await mysqlPool.query(sqlScript);
    return;
  }

  if (sqlJsMode) {
    sqlJsDb.exec(sqlScript);
    persistSqlJs();
    return;
  }

  sqliteNativeDb.exec(sqlScript);
}

async function closeDatabase() {
  if (mysqlPool) {
    await mysqlPool.end();
    mysqlPool = null;
  }
  if (sqliteNativeDb) {
    sqliteNativeDb.close();
    sqliteNativeDb = null;
  }
  if (sqlJsDb) {
    persistSqlJs();
    sqlJsDb.close();
    sqlJsDb = null;
  }
}

module.exports = {
  initDatabase,
  closeDatabase,
  getClient,
  query,
  queryOne,
  execute,
  execScript,
};
