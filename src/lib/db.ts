// src/lib/db.ts
import Database from 'better-sqlite3';

let _db: Database.Database | null = null;

export function getDb() {
  if (_db) return _db;

  const file = process.env.SQLITE_PATH ?? 'data/app.db';
  const db = new Database(file);
  db.pragma('journal_mode = WAL');

  ensureSchema(db);
  _db = db;
  return db;
}

function ensureSchema(db: Database.Database) {
  db.exec(`
    -- Таблица аккаунтов
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      phone TEXT NOT NULL,
      username TEXT NOT NULL,
      status TEXT NOT NULL,
      lastActivity TEXT,
      proxyType TEXT,
      proxyIp TEXT,
      proxyPort INTEGER,
      proxyUsername TEXT,
      proxyPassword TEXT,
      createdAt TEXT DEFAULT (datetime('now'))
    );

    -- Таблица чатов
    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('group','channel','private')),
      url TEXT NOT NULL,
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );

    -- Таблица кампаний
    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      message TEXT NOT NULL,
      interval INTEGER NOT NULL,
      parseMode TEXT NOT NULL CHECK(parseMode IN ('none','markdown','html')),
      imageUrl TEXT,
      status TEXT NOT NULL CHECK(status IN ('draft','active','paused','completed','failed')),
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now')),
      startedAt TEXT,
      completedAt TEXT,
      messagesTotal INTEGER,
      messagesSent INTEGER,
      errors TEXT
    );

    -- Связка кампаний и аккаунтов
    CREATE TABLE IF NOT EXISTS campaign_accounts (
      campaignId TEXT NOT NULL,
      accountId TEXT NOT NULL,
      PRIMARY KEY (campaignId, accountId),
      FOREIGN KEY (campaignId) REFERENCES campaigns(id) ON DELETE CASCADE,
      FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE CASCADE
    );

    -- Связка кампаний и чатов
    CREATE TABLE IF NOT EXISTS campaign_chats (
      campaignId TEXT NOT NULL,
      chatId TEXT NOT NULL,
      PRIMARY KEY (campaignId, chatId),
      FOREIGN KEY (campaignId) REFERENCES campaigns(id) ON DELETE CASCADE,
      FOREIGN KEY (chatId) REFERENCES chats(id) ON DELETE CASCADE
    );

    -- Лог ошибок кампаний
    CREATE TABLE IF NOT EXISTS campaign_errors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaignId TEXT NOT NULL,
      error TEXT NOT NULL,
      createdAt TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (campaignId) REFERENCES campaigns(id) ON DELETE CASCADE
    );
  `);
}

export default getDb;
