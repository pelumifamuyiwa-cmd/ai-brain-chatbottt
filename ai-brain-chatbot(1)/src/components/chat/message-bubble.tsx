'use client';

import { motion } from 'framer-motion';
import { Bot, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';

interface MessageBubbleProps {
  role: 'user' | 'assistant';
  content: string;
  confidence?: number | null;
  isTyping?: boolean;
}

export function MessageBubble({ role, content, confidence, isTyping }: MessageBubbleProps) {
  const isUser = role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn('flex gap-3 mb-4', isUser ? 'flex-row-reverse' : 'flex-row')}
    >
      {/* Avatar */}
      <div
        className={cn(
          'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center',
          isUser ? 'bg-slate-200' : 'bg-emerald-500',
        )}
      >
        {isUser ? (
          <User className="w-4 h-4 text-slate-600" />
        ) : (
          <Bot className="w-4 h-4 text-white" />
        )}
      </div>

      {/* Message content */}
      <div className={cn('max-w-[75%] group', isUser ? 'flex flex-col items-end' : '')}>
        <div
          className={cn(
            'rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
            isUser
              ? 'bg-emerald-600 text-white rounded-br-md'
              : 'bg-white border border-gray-200 text-gray-800 rounded-bl-md shadow-sm',
          )}
        >
          {isTyping ? (
            <div className="flex gap-1 items-center py-1">
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          ) : isUser ? (
            <p className="whitespace-pre-wrap">{content}</p>
          ) : (
            <div className="prose prose-sm max-w-none prose-p:my-1 prose-headings:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-strong:text-emerald-700 prose-a:text-emerald-600">
              <ReactMarkdown>{content}</ReactMarkdown>
            </div>
          )}
        </div>

        {/* Confidence indicator */}
        {!isUser && !isTyping && confidence !== null && confidence !== undefined && (
          <div className="flex items-center gap-1.5 mt-1 ml-1">
            <div
              className={cn(
                'w-2 h-2 rounded-full',
                confidence > 0.6 ? 'bg-emerald-500' : confidence > 0.3 ? 'bg-yellow-500' : 'bg-red-500',
              )}
            />
            <span className="text-xs text-gray-400">
              {confidence > 0.6 ? 'High confidence' : confidence > 0.3 ? 'Medium confidence' : 'Low confidence'}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
}
