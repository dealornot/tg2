import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { DbAccount, ProxySettings } from '@/lib/types';
import getDb from '@/lib/db';

export const runtime = 'nodejs';

// =======================
// GET - получить все аккаунты
// =======================
export async function GET() {
  const db = getDb();
  try {
    const rows = db.prepare(
      `SELECT
        id, phone, username, status, lastActivity,
        proxyType, proxyIp, proxyPort, proxyUsername, proxyPassword
      FROM accounts`
    ).all() as DbAccount[];

    const safeAccounts = rows.map((row) => {
      let proxy: ProxySettings | undefined = undefined;
      if (row.proxyType && row.proxyIp && row.proxyPort) {
        proxy = {
          type: row.proxyType as 'http' | 'socks4' | 'socks5',
          ip: row.proxyIp,
          port: row.proxyPort,
          username: row.proxyUsername || undefined,
          password: row.proxyPassword || undefined,
        };
      }
      return {
        id: row.id,
        phone: row.phone,
        username: row.username,
        status: row.status,
        lastActivity: row.lastActivity,
        proxy,
      };
    });

    return NextResponse.json(safeAccounts);
  } catch (error) {
    console.error('Error reading accounts:', error);
    return NextResponse.json({ error: 'Failed to read accounts' }, { status: 500 });
  }
}

// =======================
// POST - создать аккаунт
// =======================
export async function POST(request: NextRequest) {
  const db = getDb();
  try {
    const body = await request.json();
    const { phone, username, proxy } = body;

    if (!phone || !username) {
      return NextResponse.json({ error: 'Phone and username are required' }, { status: 400 });
    }

    const exists = db.prepare("SELECT 1 FROM accounts WHERE phone = ?").get(phone);
    if (exists) {
      return NextResponse.json({ error: 'Account with this phone already exists' }, { status: 409 });
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO accounts
        (id, phone, username, status, lastActivity, proxyType, proxyIp, proxyPort, proxyUsername, proxyPassword)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id, phone, username, 'inactive', now,
      proxy?.type, proxy?.ip, proxy?.port, proxy?.username, proxy?.password
    );

    const newAccount = db.prepare(
      "SELECT id, phone, username, status, lastActivity, proxyType, proxyIp, proxyPort, proxyUsername, proxyPassword FROM accounts WHERE id = ?"
    ).get(id) as DbAccount;

    let proxyObj: ProxySettings | undefined = undefined;
    if (newAccount.proxyType && newAccount.proxyIp && newAccount.proxyPort) {
      proxyObj = {
        type: newAccount.proxyType as 'http' | 'socks4' | 'socks5',
        ip: newAccount.proxyIp,
        port: newAccount.proxyPort,
        username: newAccount.proxyUsername || undefined,
        password: newAccount.proxyPassword || undefined,
      };
    }

    const safeAccount = {
      id: newAccount.id,
      phone: newAccount.phone,
      username: newAccount.username,
      status: newAccount.status,
      lastActivity: newAccount.lastActivity,
      proxy: proxyObj,
    };

    return NextResponse.json(safeAccount, { status: 201 });
  } catch (error) {
    console.error('Error adding account:', error);
    return NextResponse.json({ error: 'Failed to add account' }, { status: 500 });
  }
}

// =======================
// PUT - обновить аккаунт
// =======================
export async function PUT(request: NextRequest) {
  const db = getDb();
  try {
    const body = await request.json();
    const { id, phone, username, status, proxy } = body;

    if (!id) {
      return NextResponse.json({ error: 'Account ID is required' }, { status: 400 });
    }

    const exists = db.prepare("SELECT 1 FROM accounts WHERE id = ?").get(id);
    if (!exists) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    const now = new Date().toISOString();

    db.prepare(
      `UPDATE accounts SET
        phone = ?,
        username = ?,
        status = ?,
        lastActivity = ?,
        proxyType = ?,
        proxyIp = ?,
        proxyPort = ?,
        proxyUsername = ?,
        proxyPassword = ?
       WHERE id = ?`
    ).run(
      phone,
      username,
      status,
      now,
      proxy?.type,
      proxy?.ip,
      proxy?.port,
      proxy?.username,
      proxy?.password,
      id
    );

    const updatedAccount = db.prepare(
      "SELECT id, phone, username, status, lastActivity, proxyType, proxyIp, proxyPort, proxyUsername, proxyPassword FROM accounts WHERE id = ?"
    ).get(id) as DbAccount;

    let proxyObj: ProxySettings | undefined = undefined;
    if (updatedAccount.proxyType && updatedAccount.proxyIp && updatedAccount.proxyPort) {
      proxyObj = {
        type: updatedAccount.proxyType as 'http' | 'socks4' | 'socks5',
        ip: updatedAccount.proxyIp,
        port: updatedAccount.proxyPort,
        username: updatedAccount.proxyUsername || undefined,
        password: updatedAccount.proxyPassword || undefined,
      };
    }

    const safeAccount = {
      id: updatedAccount.id,
      phone: updatedAccount.phone,
      username: updatedAccount.username,
      status: updatedAccount.status,
      lastActivity: updatedAccount.lastActivity,
      proxy: proxyObj,
    };

    return NextResponse.json(safeAccount);
  } catch (error) {
    console.error('Error updating account:', error);
    return NextResponse.json({ error: 'Failed to update account' }, { status: 500 });
  }
}

// =======================
// DELETE - удалить аккаунт
// =======================
export async function DELETE(request: NextRequest) {
  const db = getDb();
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Account ID is required' }, { status: 400 });
    }

    const exists = db.prepare("SELECT 1 FROM accounts WHERE id = ?").get(id);
    if (!exists) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    db.prepare("DELETE FROM accounts WHERE id = ?").run(id);
    return NextResponse.json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Error deleting account:', error);
    return NextResponse.json({ error: 'Failed to delete account' }, { status: 500 });
  }
}
