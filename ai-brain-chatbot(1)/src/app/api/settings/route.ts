import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    let settings = await db.aISetting.findMany();
    const map: Record<string, string> = {};
    for (const s of settings) map[s.key] = s.value;

    // Default values
    const defaults: Record<string, string> = {
      ai_name: 'AI Brain',
      ai_personality: 'Friendly, helpful, and knowledgeable AI assistant.',
      confidence_threshold: '0.3',
      fallback_messages: "I'm not sure I understand that question. But I'm always learning!|||Hmm, I don't have a good answer for that yet.|||I'm still learning about that topic.",
      welcome_message: "Hello! 👋 I'm your AI Brain assistant. Ask me anything or help me learn by training me with new knowledge!",
    };

    return NextResponse.json({ ...defaults, ...map });
  } catch (error) {
    console.error('Settings GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();

    for (const [key, value] of Object.entries(body)) {
      if (typeof key !== 'string' || typeof value !== 'string') continue;
      await db.aISetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Settings PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
