import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const category = searchParams.get('category') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (search) {
      where.OR = [
        { question: { contains: search } },
        { answer: { contains: search } },
        { keywords: { contains: search } },
      ];
    }
    if (category) {
      where.category = category;
    }

    const [entries, total] = await Promise.all([
      db.knowledgeEntry.findMany({
        where,
        orderBy: { priority: 'desc' },
        skip,
        take: limit,
      }),
      db.knowledgeEntry.count({ where }),
    ]);

    // Get all categories
    const allCategories = await db.knowledgeEntry.findMany({
      select: { category: true },
      distinct: ['category'],
    });

    return NextResponse.json({
      entries,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      categories: allCategories.map(c => c.category),
    });
  } catch (error) {
    console.error('Knowledge GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { question, answer, category, keywords, pattern, priority } = body;

    if (!question || !answer || !keywords) {
      return NextResponse.json(
        { error: 'Question, answer, and keywords are required' },
        { status: 400 },
      );
    }

    const entry = await db.knowledgeEntry.create({
      data: {
        question,
        answer,
        category: category || 'general',
        keywords,
        pattern: pattern || null,
        priority: priority || 5,
      },
    });

    return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    console.error('Knowledge POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
