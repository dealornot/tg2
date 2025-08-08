import { NextRequest, NextResponse } from 'next/server';
import getDb from '@/lib/db';
import crypto from 'crypto';
import { DbCampaign, DbCampaignAccount, DbCampaignChat } from '@/lib/types';

export const runtime = 'nodejs';

interface Campaign {
  id: string;
  name: string;
  message: string;
  accounts: string[];
  chats: string[];
  interval: number;
  parseMode: 'none' | 'markdown' | 'html';
  imageUrl?: string;
  status: "draft" | "active" | "paused" | "completed" | "failed";
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  completedAt?: string;
  messagesSent?: number;
  messagesTotal?: number;
  errors?: string[];
}

// =======================
// GET - получить все кампании
// =======================
export function GET() {
  const db = getDb();
  try {
    const campaigns = db.prepare("SELECT * FROM campaigns ORDER BY createdAt DESC").all() as DbCampaign[];
    for (const campaign of campaigns) {
      (campaign as DbCampaign & { accounts: string[]; chats: string[]; errors: string[] }).accounts =
        db.prepare("SELECT accountId FROM campaign_accounts WHERE campaignId = ?")
          .all(campaign.id)
          .map((row) => (row as DbCampaignAccount).accountId);

      (campaign as DbCampaign & { accounts: string[]; chats: string[]; errors: string[] }).chats =
        db.prepare("SELECT chatId FROM campaign_chats WHERE campaignId = ?")
          .all(campaign.id)
          .map((row) => (row as DbCampaignChat).chatId);

      (campaign as DbCampaign & { accounts: string[]; chats: string[]; errors: string[] }).errors =
        db.prepare("SELECT error FROM campaign_errors WHERE campaignId = ?")
          .all(campaign.id)
          .map((row) => (row as { error: string }).error);
    }
    return NextResponse.json(campaigns);
  } catch (error) {
    console.error('Error reading campaigns:', error);
    return NextResponse.json({ error: 'Failed to read campaigns' }, { status: 500 });
  }
}

// =======================
// POST - создать кампанию
// =======================
export async function POST(request: NextRequest) {
  const db = getDb();
  try {
    const body = await request.json();
    const { name, message, accounts, chats, interval, parseMode, imageUrl } = body;

    if (!name || !message || !accounts || !chats) {
      return NextResponse.json({ error: 'Name, message, accounts, and chats are required' }, { status: 400 });
    }

    if (!Array.isArray(accounts) || accounts.length === 0) {
      return NextResponse.json({ error: 'At least one account must be selected' }, { status: 400 });
    }

    if (!Array.isArray(chats) || chats.length === 0) {
      return NextResponse.json({ error: 'At least one chat must be selected' }, { status: 400 });
    }

    if (interval < 10) {
      return NextResponse.json({ error: 'Interval must be at least 10 seconds' }, { status: 400 });
    }

    if (parseMode && !['none', 'markdown', 'html'].includes(parseMode)) {
      return NextResponse.json({ error: 'Invalid parseMode' }, { status: 400 });
    }

    const existingCampaign = db.prepare("SELECT id FROM campaigns WHERE name = ?").get(name);
    if (existingCampaign) {
      return NextResponse.json({ error: 'Campaign with this name already exists' }, { status: 409 });
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const messagesTotal = accounts.length * chats.length;

    db.transaction(() => {
      db.prepare(
        `INSERT INTO campaigns (id, name, message, interval, parseMode, imageUrl, status, createdAt, updatedAt, messagesTotal, messagesSent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        name,
        message,
        interval,
        parseMode || 'none',
        imageUrl || null,
        'draft',
        now,
        now,
        messagesTotal,
        0
      );

      const accountStmt = db.prepare("INSERT INTO campaign_accounts (campaignId, accountId) V_
