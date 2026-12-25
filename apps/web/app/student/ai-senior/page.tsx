'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BrainCircuit, Send, ChevronRight, BookOpen, Award, Building2, MessageSquare, Sparkles, X, Bot } from 'lucide-react';

const suggestedQuestions = [
  'Which companies did earlier batches interview with?',
  "What is Zoho's typical interview process?",
  'How do I improve my readiness score quickly?',
  'What DSA topics appear most in TCS Digital tests?',
  'How should I prepare for HR interviews?',
  'What makes a strong FYP project for placements?',
];

type Message = { role: 'user' | 'ai'; content: string; sources?: string[] };
type KnowledgeStats = { articles: number; interview_patterns: number; alumni_contributors: number };

const WELCOME: Message = {
  role: 'ai',
  content: "Hi, I'm **AI Senior**. I use your current preparation evidence and approved Knowledge Brain material.\n\nAsk me what to practise next, or what earlier batches were asked in interviews. I know nothing about current drives; your placement office does.",
  sources: [],
};

export default function AISeniorPage() {
  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [stats, setStats] = useState<KnowledgeStats>({ articles: 0, interview_patterns: 0, alumni_contributors: 0 });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [available, setAvailable] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const stored = window.sessionStorage.getItem('ai_conversation');
    const url = stored ? `/api/ai-senior?conversation_id=${encodeURIComponent(stored)}` : '/api/ai-senior';
    fetch(url).then(async (response) => {
      if (!response.ok) throw new Error('History unavailable');
      const data = await response.json();
      setAvailable(data.available !== false);
      setStats(data.knowledge_stats || { articles: 0, interview_patterns: 0, alumni_contributors: 0 });
      if (data.conversation_id) {
        setConversationId(data.conversation_id);
        const history = (data.messages || []).map((message: { role: string; content: string }) => ({
          role: message.role === 'assistant' ? 'ai' as const : 'user' as const,
          content: message.content,
        }));
        if (history.length) setMessages([WELCOME, ...history]);
      }
    }).catch(() => {});
  }, []);

  const sendMessage = async (text?: string) => {
    const query = text || input.trim();
    if (!query) return;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: query }]);
    setIsLoading(true);
    try {
      const res = await fetch('/api/ai-senior', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, conversation_id: conversationId }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'The AI Senior could not answer right now.');
      if (data.conversation_id) {
        setConversationId(data.conversation_id);
        window.sessionStorage.setItem('ai_conversation', data.conversation_id);
      }
      setMessages(prev => [...prev, { role: 'ai', content: data.answer, sources: data.sources || [] }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'ai', content: error instanceof Error ? error.message : 'Connection failed. Please try again.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    window.sessionStorage.removeItem('ai_conversation');
    setConversationId(null);
    setMessages([WELCOME]);
  };

  return (
    <div className="max-w-[1400px] mx-auto h-full flex flex-col pb-4">

      {/* Header */}
      <div className="flex items-center justify-between mb-5 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-page-bg border border-border-light flex items-center justify-center p-1.5 shadow-2xs">
            <img src="/logo.png" alt="AI Senior Mascot" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-xl font-black text-text-main tracking-tight flex items-center gap-2">
              AI Senior
              <span className="text-[10px] font-bold uppercase tracking-wider bg-brand/10 text-brand px-2 py-0.5 rounded-full">
                Placement Mentor
              </span>
            </h1>
            <p className="text-[12px] font-medium text-text-muted">
              Answers from what your seniors wrote down.
            </p>
          </div>
        </div>
        <button
          onClick={clearChat}
          className="flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-page-bg border border-border-light rounded-xl text-xs font-bold text-text-muted hover:text-text-main transition-colors cursor-pointer shadow-2xs"
        >
          <X className="w-3.5 h-3.5" /> Clear Chat
        </button>
      </div>

      <div className="flex flex-1 min-h-0 flex-col gap-6 xl:flex-row">

        {/* Chat Panel (2/3) */}
        <div className="flex-1 flex flex-col bg-white rounded-[22px] border border-border-light shadow-[0_2px_12px_rgba(0,0,0,0.02)] min-h-0 overflow-hidden">

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
            <AnimatePresence initial={false}>
              {messages.map((msg, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'ai' && (
                    <div className="w-8 h-8 rounded-full bg-page-bg border border-border-light flex items-center justify-center shrink-0 shadow-2xs mt-1 p-1">
                      <img src="/logo.png" alt="AI Senior" className="w-full h-full object-contain" />
                    </div>
                  )}
                  <div className={`max-w-[82%] ${msg.role === 'user' ? 'order-first' : ''}`}>
                    <div className={`px-5 py-4 rounded-2xl text-[14px] leading-relaxed shadow-2xs ${
                      msg.role === 'user'
                        ? 'bg-brand text-white rounded-tr-xs font-semibold'
                        : 'bg-page-bg text-text-main rounded-tl-xs border-l-4 border-brand border-t border-r border-b border-border-light'
                    }`}>
                      {msg.role === 'user' ? (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      ) : (
                        <div className="prose prose-sm max-w-none text-[13.5px] leading-relaxed text-text-main">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              h1: ({ children }) => <h1 className="text-base font-black text-text-main mt-3 mb-1.5">{children}</h1>,
                              h2: ({ children }) => <h2 className="text-sm font-black text-text-main mt-3 mb-1.5">{children}</h2>,
                              h3: ({ children }) => <h3 className="text-xs font-black text-text-main mt-2 mb-1 uppercase tracking-wider">{children}</h3>,
                              p: ({ children }) => <p className="mb-2.5 last:mb-0 leading-relaxed">{children}</p>,
                              ul: ({ children }) => <ul className="list-disc pl-5 my-2 space-y-1">{children}</ul>,
                              ol: ({ children }) => <ol className="list-decimal pl-5 my-2 space-y-1">{children}</ol>,
                              li: ({ children }) => <li className="text-[13px] leading-relaxed">{children}</li>,
                              strong: ({ children }) => <strong className="font-bold text-text-main">{children}</strong>,
                              code: ({ children }) => <code className="px-1.5 py-0.5 rounded bg-white border border-border-light text-xs font-mono text-[#D9532F]">{children}</code>,
                            }}
                          >
                            {msg.content}
                          </ReactMarkdown>
                        </div>
                      )}
                    </div>
                    {msg.role === 'ai' && msg.sources && msg.sources.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {msg.sources.map((s, si) => (
                          <span key={si} className="text-[10px] font-bold bg-white border border-border-light text-text-muted px-2 py-0.5 rounded-full shadow-2xs">
                            📄 {s}
                          </span>
                        ))}
                      </div>
                    )}
                    {msg.role === 'ai' && msg.sources && msg.sources.length > 0 && (
                      <p className="text-[10px] text-text-muted mt-1 ml-1 font-medium">Grounded in approved Knowledge Brain sources</p>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {isLoading && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3 items-start">
                <div className="w-8 h-8 rounded-full bg-page-bg border border-border-light flex items-center justify-center shrink-0 shadow-2xs p-1">
                  <img src="/logo.png" alt="AI Senior" className="w-full h-full object-contain animate-pulse" />
                </div>
                <div className="px-5 py-4 bg-page-bg rounded-2xl rounded-tl-xs border-l-4 border-brand border-t border-r border-b border-border-light shadow-2xs">
                  <div className="flex gap-1.5 items-center">
                    <div className="w-2 h-2 bg-brand rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-brand rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-brand rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    <span className="text-[12px] font-medium text-text-muted ml-2">Searching the Knowledge Brain...</span>
                  </div>
                </div>
              </motion.div>
            )}
            <div ref={bottomRef} />
          </div>

          {!available && <p role="status" className="border-t border-amber-200 bg-amber-50 px-5 py-3 text-[13px] text-amber-900">AI Senior is not set up here yet. Your placement team can connect an AI model.</p>}

          {/* Input Bar */}
          <div className="p-4 border-t border-border-light bg-page-bg/50">
            <div className="flex gap-3 items-end">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                placeholder="Ask the AI Senior anything about placements, companies, or preparation..."
                rows={2}
                className="flex-1 bg-white border border-border-light focus:border-brand rounded-xl px-4 py-3 text-[13.5px] text-text-main placeholder-text-muted outline-none transition-colors resize-none shadow-2xs"
              />
              <button
                onClick={() => sendMessage()}
                disabled={!available || isLoading || !input.trim()}
                className="p-3.5 bg-brand hover:bg-brand-strong disabled:opacity-40 text-white rounded-xl transition-all shrink-0 cursor-pointer shadow-xs disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar (1/3) */}
        <div className="w-full shrink-0 space-y-5 overflow-y-auto custom-scrollbar xl:w-80">

          {/* Suggested Questions */}
          <div className="bg-white rounded-[22px] border border-border-light shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-5">
            <h3 className="text-[13px] font-black uppercase tracking-wider text-text-main mb-3.5 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-brand" /> Suggested Questions
            </h3>
            <div className="space-y-2">
              {suggestedQuestions.map((q, i) => (
                <button
                  key={i}
                  onClick={() => sendMessage(q)}
                  disabled={!available || isLoading}
                  className="w-full text-left px-3.5 py-3 bg-page-bg hover:bg-border-light border border-border-light hover:border-border-light rounded-xl text-[12.5px] font-semibold text-text-main transition-all flex items-center gap-2.5 group cursor-pointer shadow-2xs"
                >
                  <ChevronRight className="w-3.5 h-3.5 text-brand shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  <span className="leading-snug">{q}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Knowledge Brain Stats */}
          <div className="bg-white rounded-[22px] border border-border-light shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-5">
            <h3 className="text-[13px] font-black uppercase tracking-wider text-text-main mb-3.5 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-brand" /> Knowledge Brain
            </h3>
            <div className="space-y-2.5">
              {[
                { label: 'Approved Articles', value: stats.articles, icon: BookOpen },
                { label: 'Interview Patterns', value: stats.interview_patterns, icon: Building2 },
                { label: 'Alumni Contributors', value: stats.alumni_contributors, icon: Award },
              ].map((stat, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-page-bg border border-border-light rounded-xl shadow-2xs">
                  <div className="flex items-center gap-2.5">
                    <stat.icon className="w-4 h-4 text-brand" />
                    <span className="text-[12px] font-semibold text-text-muted">{stat.label}</span>
                  </div>
                  <span className="text-[14px] font-black text-text-main">{stat.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
