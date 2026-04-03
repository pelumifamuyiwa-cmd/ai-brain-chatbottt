import { NextRequest, NextResponse } from 'next/server';
import { generateCodeAnswer, searchCode } from '@/lib/code-intelligence';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { question, projectId } = body;

    if (!question || typeof question !== 'string') {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 });
    }

    const answer = await generateCodeAnswer(question, projectId);
    const searchResults = await searchCode(question, projectId);

    if (!answer) {
      return NextResponse.json({
        answer: null,
        files: searchResults.map(r => r.fileName),
        confidence: 0,
        message: searchResults.length === 0
          ? 'No code files found. Upload some code files first!'
          : 'I couldn\'t find a specific answer, but here are the matching files.',
      });
    }

    return NextResponse.json({
      answer,
      files: searchResults.map(r => r.fileName),
      confidence: searchResults.length > 0 ? Math.min(0.95, 0.5 + searchResults[0].relevance * 0.15) : 0.5,
    });
  } catch (error) {
    console.error('Code ask error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
