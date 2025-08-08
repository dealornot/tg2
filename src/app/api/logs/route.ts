import { NextRequest, NextResponse } from 'next/server';
import { DbLog } from '@/lib/types';

// GET - получить логи
export async function GET(request: NextRequest) {
  try {
    const db = (await import('@/lib/db')).default;
    const { searchParams } = new URL(request.url);
    const campaignId = searchParams.get('campaignId');
    const limit = parseInt(searchParams.get('limit') || '100');
    const offset = parseInt(searchParams.get('offset') || '0');
    const status = searchParams.get('status');

    let query = "SELECT * FROM logs";
    const params: (string | number)[] = [];
    const whereConditions: string[] = [];

    // Фильтрация по кампании
    if (campaignId) {
      whereConditions.push("campaignId = ?");
      params.push(campaignId);
    }

    // Фильтрация по статусу
    if (status && ['sent', 'failed'].includes(status)) {
      whereConditions.push("status = ?");
      params.push(status);
    }

    if (whereConditions.length > 0) {
      query += " WHERE " + whereConditions.join(" AND ");
    }

    query += " ORDER BY timestamp DESC LIMIT ? OFFSET ?";
    params.push(limit, offset);

    const logs = db.prepare(query).all(...params);

    // Статистика
    let statsQuery = "SELECT status, COUNT(*) as count FROM logs";
    const statsParams: string[] = [];

    if (campaignId) {
      statsQuery += " WHERE campaignId = ?";
      statsParams.push(campaignId);
    }

    statsQuery += " GROUP BY status";
    const statsRows = db.prepare(statsQuery).all(...statsParams) as Array<{ status: string; count: number }>;

    const stats = {
      total: logs.length,
      sent: 0,
      failed: 0,
    };

    for (const row of statsRows) {
      stats[row.status as 'sent' | 'failed'] = row.count;
      stats.total = Math.max(stats.total, stats.sent + stats.failed);
    }

    return NextResponse.json({
      logs,
      stats,
      pagination: {
        limit,
        offset,
        total: stats.total,
        hasMore: offset + limit < stats.total
      }
    });

  } catch (error) {
    console.error('Error reading logs:', error);
    return NextResponse.json({ error: 'Failed to read logs' }, { status: 500 });
  }
}

// DELETE - очистить логи
export async function DELETE(request: NextRequest) {
  try {
    const db = (await import('@/lib/db')).default;
    const { searchParams } = new URL(request.url);
    const campaignId = searchParams.get('campaignId');
    const olderThan = searchParams.get('olderThan'); // ISO date string

    let query = "DELETE FROM logs";
    const params: string[] = [];
    const whereConditions: string[] = [];

    if (campaignId) {
      whereConditions.push("campaignId = ?");
      params.push(campaignId);
    }

    if (olderThan) {
      whereConditions.push("timestamp < ?");
      params.push(olderThan);
    }

    if (whereConditions.length > 0) {
      query += " WHERE " + whereConditions.join(" AND ");
    }

    const result = db.prepare(query).run(...params);
    const remainingLogs = db.prepare("SELECT COUNT(*) as count FROM logs").get() as { count: number };

    return NextResponse.json({
      message: 'Logs cleared successfully',
      deletedCount: result.changes,
      remainingLogs: remainingLogs?.count || 0
    });

  } catch (error) {
    console.error('Error clearing logs:', error);
    return NextResponse.json({ error: 'Failed to clear logs' }, { status: 500 });
  }
}
