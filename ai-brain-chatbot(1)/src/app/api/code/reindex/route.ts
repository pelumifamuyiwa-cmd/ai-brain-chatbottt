import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { indexCodeFile } from '@/lib/code-intelligence';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { projectId } = body;

    const where: Record<string, unknown> = projectId ? { projectId } : {};
    const files = await db.codeFile.findMany({
      where,
      select: { id: true },
    });

    let totalEntries = 0;
    let filesProcessed = 0;

    for (const file of files) {
      try {
        const entries = await indexCodeFile(file.id);
        totalEntries += entries;
        filesProcessed++;
      } catch (err) {
        console.error(`Failed to reindex file ${file.id}:`, err);
      }
    }

    return NextResponse.json({
      filesProcessed,
      knowledgeEntriesCreated: totalEntries,
    });
  } catch (error) {
    console.error('Reindex error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
