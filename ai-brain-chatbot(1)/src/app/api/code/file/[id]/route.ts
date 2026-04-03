import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { parseCodeFile, indexCodeFile } from '@/lib/code-intelligence';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const file = await db.codeFile.findUnique({
      where: { id },
      include: { project: true },
    });

    if (!file) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const parsed = await parseCodeFile(file.content, file.fileName);

    // Count knowledge entries from this file
    const knowledgeCount = await db.knowledgeEntry.count({
      where: {
        category: `code:${file.project.name}`,
        answer: { contains: file.fileName },
      },
    });

    return NextResponse.json({
      ...file,
      parsed,
      knowledgeCount,
    });
  } catch (error) {
    console.error('Get file error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const file = await db.codeFile.findUnique({
      where: { id },
      include: { project: true },
    });

    if (!file) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    // Delete associated knowledge entries
    const category = `code:${file.project.name}`;
    const entries = await db.knowledgeEntry.findMany({
      where: {
        category,
        answer: { contains: file.fileName },
      },
    });
    if (entries.length > 0) {
      await db.knowledgeEntry.deleteMany({
        where: { id: { in: entries.map(e => e.id) } },
      });
    }

    await db.codeFile.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, knowledgeEntriesDeleted: entries.length });
  } catch (error) {
    console.error('Delete file error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
