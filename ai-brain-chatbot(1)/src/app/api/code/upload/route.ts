import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { detectLanguage, indexCodeFile } from '@/lib/code-intelligence';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { projectId, files } = body;

    if (!projectId || !files || !Array.isArray(files)) {
      return NextResponse.json(
        { error: 'projectId and files array are required' },
        { status: 400 },
      );
    }

    // Verify project exists
    const project = await db.codeProject.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    let filesProcessed = 0;
    let knowledgeEntriesCreated = 0;

    for (const file of files) {
      if (!file.fileName || !file.content) continue;

      const language = detectLanguage(file.fileName);

      const createdFile = await db.codeFile.create({
        data: {
          projectId,
          fileName: file.fileName,
          filePath: file.filePath || '/',
          content: file.content,
          language,
          fileSize: Buffer.byteLength(file.content, 'utf-8'),
        },
      });

      // Auto-index
      const entriesCreated = await indexCodeFile(createdFile.id);
      knowledgeEntriesCreated += entriesCreated;
      filesProcessed++;
    }

    // Update project timestamp
    await db.codeProject.update({
      where: { id: projectId },
      data: { updatedAt: new Date() },
    });

    return NextResponse.json({
      project,
      filesProcessed,
      knowledgeEntriesCreated,
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
