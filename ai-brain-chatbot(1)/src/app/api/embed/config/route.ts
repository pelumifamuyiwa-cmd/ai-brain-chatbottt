import { NextResponse } from 'next/server';

export async function GET() {
  const serverUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  return NextResponse.json({
    widgetUrl: `${serverUrl}/embed`,
    scriptTag: `<script src="${serverUrl}/embed.js" data-bot-title="AI Brain" data-color="#10b981"></script>`,
    serverUrl,
  });
}
