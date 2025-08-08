import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { TelegramClient, Api } from 'telegram';
import { StringSession } from 'telegram/sessions';
import { PROXY_CONVERTER } from '@/lib/proxyConverter';
import { DbSetting } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const getDb = (await import('@/lib/db')).default;
    const db = getDb();
    const { sessionId, code } = await request.json();

    if (!sessionId || !code) {
      return NextResponse.json({ error: 'ID сессии и код подтверждения обязательны' }, { status: 400 });
    }

    // Получаем настройки из БД
    const settingsRows = db.prepare("SELECT key, value FROM settings WHERE key IN ('apiId', 'apiHash')").all() as DbSetting[];
    const settings: Record<string, string> = {};
    for (const row of settingsRows) {
      settings[row.key] = row.value;
    }

    const apiId = Number(settings.apiId);
    const apiHash = settings.apiHash;

    if (!apiId || !apiHash) {
      return NextResponse.json({ error: 'API ID и API Hash не настроены' }, { status: 400 });
    }

    // Читаем временный файл сессии
    const sessionPath = path.join(process.cwd(), 'sessions', `${sessionId}.json`);
    if (!fs.existsSync(sessionPath)) {
      return NextResponse.json({ error: 'Сессия не найдена' }, { status: 404 });
    }

    const sessionData = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
    const { phone, proxy, phoneCodeHash, sessionString } = sessionData;

    const client = new TelegramClient(
      new StringSession(sessionString),
      apiId,
      apiHash,
      {
        connectionRetries: 5,
        proxy: proxy ? PROXY_CONVERTER.toGramJS(proxy) as unknown as never : undefined,
      }
    );

    await client.connect();

    // Вызов signIn
    try {
      await client.invoke(new Api.auth.SignIn({
        phoneNumber: phone,
        phoneCodeHash: phoneCodeHash,
        phoneCode: code,
      }));
    } catch (err: unknown) {
      const error = err as { message?: string };
      await client.disconnect();
      if (error.message && error.message.includes('PHONE_CODE_INVALID')) {
        return NextResponse.json({ error: 'Неверный код подтверждения' }, { status: 400 });
      }
      if (error.message && error.message.includes('PHONE_CODE_EXPIRED')) {
        return NextResponse.json({ error: 'Срок действия кода истек' }, { status: 400 });
      }
      throw err;
    }

    const self = await client.getMe();
    if (!self) {
      await client.disconnect();
      return NextResponse.json({ error: 'Не удалось получить данные аккаунта' }, { status: 500 });
    }

    const newSessionString = client.session.save();

    // Сохраняем аккаунт в БД (UPSERT по phone)
    const id = crypto.randomUUID();
    const username = (self as { username?: string }).username || `user_${phone.slice(-4)}`;
    const status = 'active';
    const lastActivity = new Date().toISOString();

    db.prepare(
      `INSERT INTO accounts (
        id, phone, username, status, sessionString, lastActivity,
        proxyType, proxyIp, proxyPort, proxyUsername, proxyPassword
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(phone) DO UPDATE SET
        username = excluded.username,
        status = excluded.status,
        sessionString = excluded.sessionString,
        lastActivity = excluded.lastActivity,
        proxyType = excluded.proxyType,
        proxyIp = excluded.proxyIp,
        proxyPort = excluded.proxyPort,
        proxyUsername = excluded.proxyUsername,
        proxyPassword = excluded.proxyPassword
      `
    ).run(
      id,
      phone,
      username,
      status,
      newSessionString,
      lastActivity,
      proxy?.type || null,
      proxy?.ip || null,
      proxy?.port || null,
      proxy?.username || null,
      proxy?.password || null
    );

    await client.disconnect();

    // Удаляем временный файл сессии
    fs.unlinkSync(sessionPath);

    return NextResponse.json({
      success: true,
      message: 'Аккаунт успешно аутентифицирован',
      account: {
        id,
        phone,
        username,
        status,
        lastActivity,
      },
    });

  } catch (error: unknown) {
    console.error('Error verifying code:', error);
    const errorMessage = (error as { message?: string }).message || 'Ошибка проверки кода';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
