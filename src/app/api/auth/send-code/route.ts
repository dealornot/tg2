import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { TelegramClient, sessions } from 'telegram';
import { PROXY_CONVERTER } from '@/lib/proxyConverter';
import { DbSetting } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const getDb = (await import('@/lib/db')).default;
    const db = getDb();
    const { phone, proxy } = await request.json();

    if (!phone) {
      return NextResponse.json({ error: 'Номер телефона обязателен' }, { status: 400 });
    }

    // Получаем настройки из SQLite
    const settingsRows = db.prepare("SELECT key, value FROM settings WHERE key IN ('apiId', 'apiHash')").all() as DbSetting[];

    const settings: Record<string, string> = {};
    for (const row of settingsRows) {
      settings[row.key] = row.value;
    }
    const apiId = Number(settings.apiId);
    const apiHash = settings.apiHash;

    if (!apiId || apiId === 0 || !apiHash) {
      return NextResponse.json({
        error: 'API ID и API Hash не настроены. Перейдите в Настройки и укажите их.'
      }, { status: 400 });
    }

    const client = new TelegramClient(
      new sessions.StringSession(''),
      apiId,
      apiHash,
      {
        connectionRetries: 5,
        proxy: proxy ? PROXY_CONVERTER.toGramJS(proxy) as unknown as never : undefined,
      } as { connectionRetries: number; proxy?: never }
    );

    await client.connect();

    const result = await client.sendCode(
      { apiId, apiHash },
      phone,
    );

    if (!result) {
      await client.disconnect();
      return NextResponse.json({
        error: 'Не удалось отправить код подтверждения'
      }, { status: 500 });
    }

    // Генерируем sessionId и сохраняем сессию в файл
    const sessionId = crypto.randomUUID();
    const sessionData = {
      phone,
      sessionString: client.session.save(),
      proxy,
      phoneCodeHash: result.phoneCodeHash
    };

    const sessionsDir = path.join(process.cwd(), 'sessions');
    if (!fs.existsSync(sessionsDir)) {
      fs.mkdirSync(sessionsDir, { recursive: true });
    }

    fs.writeFileSync(
      path.join(sessionsDir, `${sessionId}.json`),
      JSON.stringify(sessionData)
    );

    await client.disconnect();

    return NextResponse.json({
      success: true,
      sessionId: sessionId,
      message: `Код подтверждения отправлен на номер ${phone}`,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
    });

  } catch (error: unknown) {
    console.error('Error sending auth code:', error);
    const errorMessage = (error as { message?: string }).message || 'Внутренняя ошибка сервера';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
