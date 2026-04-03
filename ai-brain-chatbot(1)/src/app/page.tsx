'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  MessageSquare,
  GraduationCap,
  BookOpen,
  Code2,
  Settings,
  BarChart3,
  Menu,
  X,
} from 'lucide-react';
import { ChatView } from '@/components/chat/chat-view';
import { TrainView } from '@/components/train/train-view';
import { KnowledgeView } from '@/components/knowledge/knowledge-view';
import { CodeProjectsView } from '@/components/code/code-projects-view';
import { SettingsView } from '@/components/settings/settings-view';
import { AnalyticsView } from '@/components/analytics/analytics-view';

type View = 'chat' | 'train' | 'knowledge' | 'code' | 'settings' | 'analytics';

const NAV_ITEMS: { id: View; label: string; icon: React.ElementType }[] = [
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'train', label: 'Train', icon: GraduationCap },
  { id: 'knowledge', label: 'Knowledge', icon: BookOpen },
  { id: 'code', label: 'Code', icon: Code2 },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Home() {
  const [activeView, setActiveView] = useState<View>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);

  const loadCategories = async () => {
    try {
      const res = await fetch('/api/knowledge?limit=1');
      const data = await res.json();
      setCategories(data.categories || []);
    } catch {
      // silent
    }
  };

  const handleNavClick = (view: View) => {
    setActiveView(view);
    setSidebarOpen(false);
    if (view === 'train' || view === 'knowledge') {
      loadCategories();
    }
  };

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-50 w-[220px] bg-slate-900 text-white
          transform transition-transform duration-300 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          flex flex-col
        `}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-700/50">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center">
            <Brain className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-sm">AI Brain</h1>
            <p className="text-[10px] text-slate-400">Chatbot</p>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="ml-auto lg:hidden p-1 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                  ${isActive
                    ? 'bg-emerald-600/20 text-emerald-400'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'}
                `}
              >
                <item.icon className={`w-4.5 h-4.5 ${isActive ? 'text-emerald-400' : ''}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Bottom info */}
        <div className="px-5 py-4 border-t border-slate-700/50">
          <p className="text-[10px] text-slate-500">Self-contained AI Brain</p>
          <p className="text-[10px] text-slate-500">No external API required</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-200">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-1.5 text-gray-600 hover:text-gray-800"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500 flex items-center justify-center">
              <Brain className="w-4 h-4 text-white" />
            </div>
            <span className="font-semibold text-sm text-gray-800">AI Brain</span>
          </div>
        </header>

        {/* View Content */}
        <div className="flex-1 min-h-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              {activeView === 'chat' && <ChatView />}
              {activeView === 'train' && <TrainView categories={categories} />}
              {activeView === 'knowledge' && <KnowledgeView />}
              {activeView === 'code' && <CodeProjectsView />}
              {activeView === 'settings' && <SettingsView />}
              {activeView === 'analytics' && <AnalyticsView />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
