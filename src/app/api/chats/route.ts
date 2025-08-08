import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import getDb from '@/lib/db';

export const runtime = 'nodejs';

interface Chat {
  id: string;
  name: string;
  type: "group" | "channel" | "private";
  url: string;
  createdAt?: string;
  updatedAt?: string;
}

// =======================
// GET - получить все чаты
// =======================
export async function GET() {
  const db = getDb();
  try {
    const chats = db.prepare("SELECT * FROM chats ORDER BY createdAt DESC").all();
    return NextResponse.json(chats);
  } catch (error) {
    console.error('Error reading chats:', error);
    return NextResponse.json({ error: 'Failed to read chats' }, { status: 500 });
  }
}

// =======================
// POST - добавить новый чат
// =======================
export async function POST(request: NextRequest) {
  const db = getDb();
  try {
    const body = await request.json();
    const { name, type, url } = body;

    if (!name || !type || !url) {
      return NextResponse.json({ error: 'Name, type, and URL are required' }, { status: 400 });
    }

    if (!['group', 'channel', 'private'].includes(type)) {
      return NextResponse.json({ error: 'Invalid chat type' }, { status: 400 });
    }

    const telegramUrlPattern = /^https:\/\/t\.me\/\w+$/;
    if (!telegramUrlPattern.test(url)) {
      return NextResponse.json({ error: 'Invalid Telegram URL format' }, { status: 400 });
    }

    const existingChat = db.prepare("SELECT id FROM chats WHERE url = ?").get(url);
    if (existingChat) {
      return NextResponse.json({ error: 'Chat with this URL already exists' }, { status: 409 });
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const newChat: Chat = {
      id,
      name,
      type,
      url,
      createdAt: now,
      updatedAt: now
    };

    db.prepare(
      "INSERT INTO chats (id, name, type, url, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(id, name, type, url, now, now);

    return NextResponse.json(newChat, { status: 201 });
  } catch (error) {
    console.error('Error adding chat:', error);
    return NextResponse.json({ error: 'Failed to add chat' }, { status: 500 });
  }
}

// =======================
// PUT - обновить чат
// =======================
export async function PUT(request: NextRequest) {
  const db = getDb();
  try {
    const body = await request.json();
    const { id, name, type, url } = body;

    if (!id) {
      return NextResponse.json({ error: 'Chat ID is required' }, { status: 400 });
    }

    const chat = db.prepare("SELECT * FROM chats WHERE id = ?").get(id);
    if (!chat) {
      return NextResponse.json({ error: 'Chat not found' }, { status: 404 });
    }

    if (type && !['group', 'channel', 'private'].includes(type)) {
      return NextResponse.json({ error: 'Invalid chat type' }, { status: 400 });
    }

    if (url) {
      const telegramUrlPattern = /^https:\/\/t\.me\/\w+$/;
      if (!telegramUrlPattern.test(url)) {
        return NextResponse.json({ error: 'Invalid Telegram URL format' }, { status: 400 });
      }
    }

    const now = new Date().toISOString();

    db.prepare(
      `UPDATE chats SET
        name = COALESCE(?, name),
        type = COALESCE(?, type),
        url = COALESCE(?, url),
        updatedAt = ?
       WHERE id = ?`
    ).run(name, type, url, now, id);

    const updatedChat = db.prepare("SELECT * FROM chats WHERE id = ?").get(id);
    return NextResponse.json(updatedChat);
  } catch (error) {
    console.error('Error updating chat:', error);
    return NextResponse.json({ error: 'Failed to update chat' }, { status: 500 });
  }
}

// =======================
// DELETE - удалить чат
// =======================
export async function DELETE(request: NextRequest) {
  const db = getDb();
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Chat ID is required' }, { status: 400 });
    }

    const chat = db.prepare("SELECT * FROM chats WHERE id = ?").get(id);
    if (!chat) {
      return NextResponse.json({ error: 'Chat not found' }, { status: 404 });
    }

    db.prepare("DELETE FROM chats WHERE id = ?").run(id);
    return NextResponse.json({ message: 'Chat deleted successfully' });
  } catch (error) {
    console.error('Error deleting chat:', error);
    return NextResponse.json({ error: 'Failed to delete chat' }, { status: 500 });
  }
}
