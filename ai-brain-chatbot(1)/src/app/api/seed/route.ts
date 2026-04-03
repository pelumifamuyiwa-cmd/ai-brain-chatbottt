import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { SEED_DATA } from '@/lib/ai-brain';

export async function POST() {
  try {
    // Check if we already have data
    const existing = await db.knowledgeEntry.count();
    if (existing > 0) {
      return NextResponse.json({ message: 'Knowledge base already has data', count: existing });
    }

    // Seed data
    const created = [];
    for (const entry of SEED_DATA) {
      const createdEntry = await db.knowledgeEntry.create({
        data: {
          question: entry.question,
          answer: entry.answer,
          category: entry.category,
          keywords: entry.keywords,
          priority: entry.priority,
        },
      });
      created.push(createdEntry);
    }

    return NextResponse.json({ message: `Seeded ${created.length} knowledge entries`, count: created.length });
  } catch (error) {
    console.error('Seed error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
