'use client';

import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';

function EmbedChat() {
  const searchParams = useSearchParams();
  const title = searchParams.get('title') || 'AI Brain';
  const color = searchParams.get('color') || '#10b981';
  const theme = searchParams.get('theme') || 'light';

  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    { role: 'assistant', content: `👋 Hi! I'm ${title}. How can I help you today?` },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    const msg = input.trim();
    if (!msg || isTyping) return;

    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: msg }]);
    setIsTyping(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, conversationId }),
      });
      const data = await res.json();

      setConversationId(data.conversationId || conversationId);
      setMessages((prev) => [...prev, { role: 'assistant', content: data.response }]);
    } catch {
      setMessages((prev) => [...prev, { role: 'assistant', content: 'Sorry, something went wrong. Please try again.' }]);
    } finally {
      setIsTyping(false);
    }
  };

  const isDark = theme === 'dark';
  const bg = isDark ? '#1a1a2e' : '#ffffff';
  const text = isDark ? '#e0e0e0' : '#374151';
  const userBubble = color;
  const aiBubble = isDark ? '#2d2d44' : '#f0fdf4';
  const aiText = isDark ? '#d0d0d0' : '#374151';
  const inputBg = isDark ? '#2d2d44' : '#ffffff';
  const borderColor = isDark ? '#3d3d5c' : '#e5e7eb';

  return (
    <div style={{ background: bg, color: text, minHeight: '100vh', display: 'flex', flexDirection: 'column', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }}>
      {/* Header */}
      <div style={{ background: color, color: 'white', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
          🧠
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 14 }}>{title}</div>
          <div style={{ fontSize: 11, opacity: 0.8 }}>Online</div>
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {messages.map((msg, i) => (
          <div
            key={i}
            style={{
              background: msg.role === 'user' ? userBubble : aiBubble,
              color: msg.role === 'user' ? 'white' : aiText,
              borderRadius: 12,
              padding: '10px 14px',
              maxWidth: '85%',
              alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
              fontSize: 13,
              lineHeight: 1.5,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {msg.content}
          </div>
        ))}
        {isTyping && (
          <div style={{ background: aiBubble, color: aiText, borderRadius: 12, padding: '10px 14px', maxWidth: '85%', alignSelf: 'flex-start', fontSize: 13, color: '#9ca3af' }}>
            Thinking...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div style={{ padding: 12, borderTop: `1px solid ${borderColor}`, display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Type a message..."
          style={{
            flex: 1,
            border: `1px solid ${borderColor}`,
            borderRadius: 20,
            padding: '8px 16px',
            fontSize: 13,
            outline: 'none',
            background: inputBg,
            color: text,
          }}
        />
        <button
          onClick={sendMessage}
          disabled={isTyping}
          style={{
            background: color,
            color: 'white',
            border: 'none',
            borderRadius: 20,
            padding: '8px 16px',
            cursor: isTyping ? 'not-allowed' : 'pointer',
            fontSize: 13,
            opacity: isTyping ? 0.6 : 1,
          }}
        >
          Send
        </button>
      </div>
    </div>
  );
}

export default function EmbedPage() {
  return <EmbedChat />;
}
