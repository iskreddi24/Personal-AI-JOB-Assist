import React, { useState } from 'react';
import { Bot, Send, Plus, Trash2, Wrench, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { createSubdoc, deleteSubdoc, updateSubdoc } from '../lib/firestoreStore';
import type { AIConversationRecord, AIMessageItem } from '../types/career';

const STARTER_PROMPTS = [
  'Summarize my current job search pipeline and highest matches.',
  'Which required skills am I missing most across saved jobs?',
  'Which applications are due for a follow-up right now?',
  'Analyze patterns in my rejected or unresponded applications.',
];

export const AssistantPage: React.FC = () => {
  const { user, apiFetch } = useAuth();
  const {
    profile,
    skills,
    experiences,
    projects,
    resumes,
    jobs,
    matches,
    applications,
    conversations,
    showToast,
  } = useWorkspace();

  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const activeConversation =
    conversations.find((c) => c.id === activeConvId) || conversations[0] || null;

  const startNewConversation = async () => {
    if (!user) return;
    const id = await createSubdoc<AIConversationRecord>(user.uid, 'aiConversations', {
      title: 'New Career Strategy Session',
      messages: [],
    });
    setActiveConvId(id);
  };

  const sendMessage = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || !user || sending) return;

    setSending(true);
    if (!promptText) setInput('');

    try {
      let convId = activeConversation?.id;
      let existingMessages: AIMessageItem[] = activeConversation?.messages || [];

      if (!convId) {
        convId = await createSubdoc<AIConversationRecord>(user.uid, 'aiConversations', {
          title: text.slice(0, 48),
          messages: [],
        });
        setActiveConvId(convId);
        existingMessages = [];
      }

      const userMsg: AIMessageItem = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
        timestamp: new Date().toISOString(),
      };
      const withUser = [...existingMessages, userMsg];
      await updateSubdoc<AIConversationRecord>(user.uid, 'aiConversations', convId, {
        title: existingMessages.length === 0 ? text.slice(0, 48) : activeConversation?.title,
        messages: withUser,
      });

      const res = await apiFetch<{ reply: string; toolsUsed: string[] }>('/api/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          history: existingMessages.map((m) => ({ role: m.role, content: m.content })),
          context: {
            profile,
            skills,
            experiences,
            projects,
            resumes,
            jobs,
            matches,
            applications,
          },
        }),
      });

      const assistantMsg: AIMessageItem = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        toolsUsed: res.toolsUsed,
        timestamp: new Date().toISOString(),
      };

      await updateSubdoc<AIConversationRecord>(user.uid, 'aiConversations', convId, {
        messages: [...withUser, assistantMsg],
      });
    } catch (err: any) {
      showToast('error', err?.message || 'AI Assistant could not respond.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[calc(100vh-8.5rem)] min-h-[540px]">
      {/* Conversation History Sidebar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
        <button
          type="button"
          onClick={() => void startNewConversation()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors mb-4"
        >
          <Plus className="w-4 h-4" />
          <span>New Thread</span>
        </button>

        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
          Saved Threads
        </p>

        <div className="flex-1 overflow-y-auto space-y-1">
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Your career assistant threads will be saved here.
            </p>
          ) : (
            conversations.map((conv) => {
              const selected = conv.id === activeConversation?.id;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                    selected ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                  onClick={() => setActiveConvId(conv.id || null)}
                >
                  <span className="truncate">{conv.title || 'Untitled Thread'}</span>
                  {conv.id && user && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteSubdoc(user.uid, 'aiConversations', conv.id!);
                        if (activeConvId === conv.id) setActiveConvId(null);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600"
                      aria-label="Delete thread"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Chat Panel */}
      <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">AI Career Strategist</h2>
              <p className="text-xs text-slate-500">
                Inspects your real jobs, skills, matches &amp; applications via safe workspace tools
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {(!activeConversation || activeConversation.messages.length === 0) && (
            <div className="max-w-xl mx-auto py-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                Ask anything about your job search
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-5">
                Every response checks your live Firestore records rather than guessing.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="p-3 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-xs text-slate-700 transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeConversation?.messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                {msg.content}
                {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Wrench className="w-3 h-3" />
                    <span>Tools used: {msg.toolsUsed.join(', ')}</span>
                  </div>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
              <span>Analyzing workspace records...</span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-4 border-t border-slate-200 bg-slate-50/60 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about matching jobs, missing skills, interview prep, or follow-ups..."
            className="flex-1 px-3.5 py-2.5 rounded-lg bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
