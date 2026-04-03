import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const [
      totalConversations,
      totalMessages,
      totalKnowledge,
      chatLogs,
    ] = await Promise.all([
      db.conversation.count(),
      db.message.count(),
      db.knowledgeEntry.count(),
      db.chatLog.findMany(),
    ]);

    // Average confidence
    const assistantMessages = await db.message.findMany({
      where: { role: 'assistant', confidence: { not: null } },
      select: { confidence: true },
    });
    const avgConfidence =
      assistantMessages.length > 0
        ? assistantMessages.reduce((sum, m) => sum + (m.confidence || 0), 0) / assistantMessages.length
        : 0;

    // Messages by category (from knowledge entries that were matched)
    const categoryCount = await db.chatLog.groupBy({
      by: ['category'],
      _count: { id: true },
    });

    // Message volume by day (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentLogs = await db.message.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true },
    });

    const messagesByDay: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = date.toISOString().split('T')[0];
      messagesByDay[key] = 0;
    }

    for (const log of recentLogs) {
      const day = log.createdAt.toISOString().split('T')[0];
      if (messagesByDay[day] !== undefined) {
        messagesByDay[day]++;
      }
    }

    // Confidence distribution
    const confidenceDist = { high: 0, medium: 0, low: 0 };
    for (const msg of assistantMessages) {
      const c = msg.confidence || 0;
      if (c > 0.6) confidenceDist.high++;
      else if (c > 0.3) confidenceDist.medium++;
      else confidenceDist.low++;
    }

    return NextResponse.json({
      totalConversations,
      totalMessages,
      totalKnowledge,
      avgConfidence: Math.round(avgConfidence * 100) / 100,
      categoryCount: categoryCount.map(c => ({
        category: c.category || 'unknown',
        count: c._count.id,
      })),
      messagesByDay: Object.entries(messagesByDay).map(([date, count]) => ({ date, count })),
      confidenceDist,
    });
  } catch (error) {
    console.error('Analytics error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
