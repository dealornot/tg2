"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const dataDir = path_1.default.join(process.cwd(), 'data');
// Этот скрипт нужно запустить один раз для создания и инициализации БД
function initializeDatabase() {
    if (!fs_1.default.existsSync(dataDir)) {
        fs_1.default.mkdirSync(dataDir, { recursive: true });
        console.log('Created data directory.');
    }
    const db = new better_sqlite3_1.default(path_1.default.join(dataDir, 'database.sqlite'));
    console.log('Database file created.');
    db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      phone TEXT UNIQUE NOT NULL,
      username TEXT,
      status TEXT NOT NULL DEFAULT 'inactive',
      sessionString TEXT,
      lastActivity TEXT,
      proxyType TEXT,
      proxyIp TEXT,
      proxyPort INTEGER,
      proxyUsername TEXT,
      proxyPassword TEXT
    );

    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      url TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      message TEXT NOT NULL,
      parseMode TEXT DEFAULT 'none',
      imageUrl TEXT,
      interval INTEGER DEFAULT 60,
      status TEXT DEFAULT 'draft',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      startedAt TEXT,
      completedAt TEXT,
      messagesSent INTEGER DEFAULT 0,
      messagesTotal INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS campaign_accounts (
      campaignId TEXT,
      accountId TEXT,
      PRIMARY KEY (campaignId, accountId),
      FOREIGN KEY (campaignId) REFERENCES campaigns(id) ON DELETE CASCADE,
      FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS campaign_chats (
      campaignId TEXT,
      chatId TEXT,
      PRIMARY KEY (campaignId, chatId),
      FOREIGN KEY (campaignId) REFERENCES campaigns(id) ON DELETE CASCADE,
      FOREIGN KEY (chatId) REFERENCES chats(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS campaign_errors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaignId TEXT NOT NULL,
      error TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      FOREIGN KEY (campaignId) REFERENCES campaigns(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS logs (
      id TEXT PRIMARY KEY,
      campaignId TEXT NOT NULL,
      accountId TEXT,
      chatId TEXT,
      status TEXT NOT NULL,
      error TEXT,
      timestamp TEXT NOT NULL,
      FOREIGN KEY (campaignId) REFERENCES campaigns(id) ON DELETE CASCADE
    );

    -- Инициализация базовых настроек
    INSERT OR IGNORE INTO settings (key, value) VALUES ('apiId', '');
    INSERT OR IGNORE INTO settings (key, value) VALUES ('apiHash', '');
    INSERT OR IGNORE INTO settings (key, value) VALUES ('defaultInterval', '60');

  `);
    console.log('Database schema created and initialized successfully.');
    db.close();
}
initializeDatabase();
