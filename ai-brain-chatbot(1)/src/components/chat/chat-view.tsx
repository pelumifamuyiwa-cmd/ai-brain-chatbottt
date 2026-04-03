'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Brain, PanelLeftOpen, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MessageBubble } from './message-bubble';
import { ChatInput } from './chat-input';
import { ConversationList } from './conversation-list';
import { toast } from 'sonner';

interface Message {
  id: string;
  role: string;
  content: string;
  confidence?: number | null;
  createdAt: string;
}

interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  _count: { messages: number };
}

interface ChatViewProps {
  welcomeMessage?: string;
}

export function ChatView({ welcomeMessage }: ChatViewProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [showConvList, setShowConvList] = useState(false);
  const [initialSeedDone, setInitialSeedDone] = useState(false);
  const [hasCodeFiles, setHasCodeFiles] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Seed data on first load
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const seedAndLoad = async () => {
      try {
        await fetch('/api/seed', { method: 'POST' });
        setInitialSeedDone(true);
      } catch {
        setInitialSeedDone(true);
      }
    };
    seedAndLoad();
  }, []);

  // Load conversations
  useEffect(() => {
    fetchConversations();
    // Check if there are any code files
    fetch('/api/code/project')
      .then(r => r.json())
      .then((projects) => {
        const totalFiles = (projects || []).reduce((sum: number, p: { _count?: { files: number } }) => sum + (p._count?.files || 0), 0);
        setHasCodeFiles(totalFiles > 0);
      })
      .catch(() => {});
  }, []);

  const fetchConversations = async () => {
    try {
      const res = await fetch('/api/conversations');
      const data = await res.json();
      setConversations(data);
    } catch {
      // silent
    }
  };

  // Load messages for active conversation
  useEffect(() => {
    if (activeConversationId) {
      fetchMessages(activeConversationId);
    }
  }, [activeConversationId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, scrollToBottom]);

  const fetchMessages = async (convId: string) => {
    try {
      const res = await fetch(`/api/conversations/${convId}`);
      const data = await res.json();
      setMessages(data);
    } catch {
      setMessages([]);
    }
  };

  const handleSend = async (message: string) => {
    if (isTyping) return;

    // Add user message optimistically
    const userMsg: Message = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: message,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsTyping(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          conversationId: activeConversationId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error('Failed to send message');
        setIsTyping(false);
        return;
      }

      // Set conversation
      if (!activeConversationId) {
        setActiveConversationId(data.conversationId);
      }

      // Replace the optimistic user message and add AI response
      setMessages((prev) => {
        const filtered = prev.filter(m => m.id !== userMsg.id);
        return [
          ...filtered,
          { id: `user-${Date.now()}`, role: 'user', content: message, createdAt: new Date().toISOString() },
          {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            content: data.response,
            confidence: data.confidence,
            createdAt: new Date().toISOString(),
          },
        ];
      });

      // Refresh conversations list
      fetchConversations();
    } catch {
      toast.error('Network error');
    } finally {
      setIsTyping(false);
    }
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setShowConvList(false);
  };

  const handleSelectConversation = (id: string) => {
    setActiveConversationId(id);
    fetchMessages(id);
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
      fetchConversations();
      toast.success('Conversation deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  const hasMessages = messages.length > 0;

  return (
    <div className="flex h-full">
      {/* Conversation List Sidebar */}
      <ConversationList
        conversations={conversations}
        activeId={activeConversationId}
        onSelect={handleSelectConversation}
        onNew={handleNewChat}
        onDelete={handleDeleteConversation}
        open={showConvList}
        onClose={() => setShowConvList(false)}
      />

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full">
        {/* Chat Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-gray-500 hover:text-gray-700"
              onClick={() => setShowConvList(true)}
            >
              <PanelLeftOpen className="w-4 h-4" />
            </Button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center">
                <Brain className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="text-sm font-semibold text-gray-800">AI Brain</h1>
                <p className="text-xs text-gray-400">
                  {activeConversationId ? 'Chatting' : 'New conversation'}
                </p>
              </div>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleNewChat}
            className="text-xs gap-1.5 border-gray-200"
          >
            <Sparkles className="w-3 h-3" />
            New Chat
          </Button>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto bg-gray-50">
          {!hasMessages && !isTyping ? (
            <div className="flex flex-col items-center justify-center h-full px-4 text-center">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5 }}
              >
                <div className="w-16 h-16 rounded-2xl bg-emerald-100 flex items-center justify-center mb-4 mx-auto">
                  <Brain className="w-8 h-8 text-emerald-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">AI Brain Chatbot</h2>
                <p className="text-sm text-gray-500 max-w-md mb-6">
                  {welcomeMessage || "Hello! 👋 I'm your AI Brain assistant. Ask me anything or help me learn by training me with new knowledge!"}
                </p>
                <div className="flex flex-wrap gap-2 justify-center max-w-lg">
                  {[
                    'What is artificial intelligence?',
                    'How much water should I drink?',
                    'What are the benefits of exercise?',
                    'Tell me about programming',
                    'What is cloud computing?',
                    'How can I improve my sleep?',
                  ].concat(hasCodeFiles ? [
                    'What functions are in my code?',
                    'Explain my project structure',
                  ] : []).map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => handleSend(suggestion)}
                      className="text-xs px-3 py-2 bg-white border border-gray-200 rounded-full text-gray-600 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700 transition-colors"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </motion.div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto px-4 py-6">
              {messages.map((msg, idx) => (
                <MessageBubble
                  key={msg.id || idx}
                  role={msg.role as 'user' | 'assistant'}
                  content={msg.content}
                  confidence={msg.confidence}
                />
              ))}
              {isTyping && (
                <MessageBubble role="assistant" content="" isTyping />
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <ChatInput onSend={handleSend} disabled={isTyping} />
      </div>
    </div>
  );
}
