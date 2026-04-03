import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { processMessage, SEED_DATA } from '@/lib/ai-brain';

async function ensureSeeded() {
  try {
    const count = await db.knowledgeEntry.count();
    if (count === 0) {
      console.log('Auto-seeding knowledge base...');
      for (const entry of SEED_DATA) {
        await db.knowledgeEntry.create({
          data: {
            question: entry.question,
            answer: entry.answer,
            category: entry.category,
            keywords: entry.keywords,
            priority: entry.priority,
          },
        });
      }
      console.log(`Auto-seeded ${SEED_DATA.length} entries.`);
    }
  } catch (e) {
    console.error('Auto-seed failed:', e);
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const { message, conversationId } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    // Create or get conversation
    let conversation;
    if (conversationId) {
      conversation = await db.conversation.findUnique({ where: { id: conversationId } });
      if (!conversation) {
        return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
      }
    } else {
      const title = message.length > 50 ? message.slice(0, 50) + '...' : message;
      conversation = await db.conversation.create({
        data: { title },
      });
    }

    // Get conversation history
    const historyMessages = await db.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });

    const history = historyMessages.map(m => ({ role: m.role, content: m.content }));

    // Save user message
    await db.message.create({
      data: {
        conversationId: conversation.id,
        role: 'user',
        content: message,
      },
    });

    // Process with AI brain
    const result = await processMessage(message, history);

    // Save AI response
    await db.message.create({
      data: {
        conversationId: conversation.id,
        role: 'assistant',
        content: result.response,
        confidence: result.confidence,
        matchedEntryId: result.matchedEntryId,
      },
    });

    // Log to ChatLog
    await db.chatLog.create({
      data: {
        userMessage: message,
        aiResponse: result.response,
        confidence: result.confidence,
        category: result.matchedEntryId ? undefined : 'unknown',
      },
    });

    // Update conversation title if it's the first message
    if (historyMessages.length === 0) {
      const title = message.length > 50 ? message.slice(0, 50) + '...' : message;
      await db.conversation.update({
        where: { id: conversation.id },
        data: { title },
      });
    }

    return NextResponse.json({
      response: result.response,
      confidence: result.confidence,
      conversationId: conversation.id,
      conversationTitle: conversation.title,
      sentiment: result.sentiment,
    });
  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
