import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const entries = body.entries;

    if (!Array.isArray(entries) || entries.length === 0) {
      return NextResponse.json({ error: 'Entries array is required' }, { status: 400 });
    }

    const created = [];
    for (const entry of entries) {
      if (!entry.question || !entry.answer || !entry.keywords) continue;
      const createdEntry = await db.knowledgeEntry.create({
        data: {
          question: entry.question,
          answer: entry.answer,
          category: entry.category || 'general',
          keywords: entry.keywords,
          pattern: entry.pattern || null,
          priority: entry.priority || 5,
        },
      });
      created.push(createdEntry);
    }

    return NextResponse.json({ count: created.length, entries: created }, { status: 201 });
  } catch (error) {
    console.error('Bulk import error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
