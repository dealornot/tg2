import { NextRequest, NextResponse } from 'next/server';
import { DbSetting } from '@/lib/types';

const allowedKeys = ['apiId', 'apiHash', 'defaultInterval', 'botToken'];

// GET - получить настройки
export async function GET() {
  const getDb = (await import('@/lib/db')).default;
  const db = getDb();
  try {
    const rows = db.prepare("SELECT key, value FROM settings").all() as DbSetting[];
    const settings = rows.reduce((acc: Record<string, string | number>, row) => {
      // Попробуем привести к числу, если это defaultInterval
      if (row.key === 'defaultInterval') {
        acc[row.key] = Number(row.value);
      } else {
        acc[row.key] = row.value;
      }
      return acc;
    }, {} as Record<string, string | number>);
    return NextResponse.json(settings);
  } catch (error) {
    console.error('Error reading settings:', error);
    return NextResponse.json({ error: 'Failed to read settings' }, { status: 500 });
  }
}

// POST - сохранить настройки
export async function POST(request: NextRequest) {
  const getDb = (await import('@/lib/db')).default;
  const db = getDb();
  try {
    const body = await request.json();

    // Проверка минимального значения defaultInterval
    if (
      body.defaultInterval !== undefined &&
      Number(body.defaultInterval) < 10
    ) {
      return NextResponse.json({
        error: 'Interval must be at least 10 seconds'
      }, { status: 400 });
    }

    const stmt = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");

    const saveSettings = db.transaction((settings: Record<string, string | number>) => {
      for (const key in settings) {
        if (allowedKeys.includes(key)) {
          stmt.run(key, settings[key]);
        }
      }
    });

    saveSettings(body);

    return NextResponse.json({
      success: true,
      message: 'Настройки успешно сохранены'
    });
  } catch (error) {
    console.error('Error saving settings:', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}
