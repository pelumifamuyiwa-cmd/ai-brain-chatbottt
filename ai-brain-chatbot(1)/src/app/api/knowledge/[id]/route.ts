import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const entry = await db.knowledgeEntry.findUnique({ where: { id } });
    if (!entry) {
      return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
    }
    return NextResponse.json(entry);
  } catch (error) {
    console.error('Knowledge GET by ID error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const entry = await db.knowledgeEntry.findUnique({ where: { id } });
    if (!entry) {
      return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
    }

    const updated = await db.knowledgeEntry.update({
      where: { id },
      data: {
        question: body.question ?? entry.question,
        answer: body.answer ?? entry.answer,
        category: body.category ?? entry.category,
        keywords: body.keywords ?? entry.keywords,
        pattern: body.pattern !== undefined ? body.pattern : entry.pattern,
        priority: body.priority ?? entry.priority,
        enabled: body.enabled !== undefined ? body.enabled : entry.enabled,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Knowledge PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const entry = await db.knowledgeEntry.findUnique({ where: { id } });
    if (!entry) {
      return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
    }

    await db.knowledgeEntry.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Knowledge DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
