import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  Loader2,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import type { ChatMessage, LibraryBook, LibrarySeat } from '../types/library';
import { FormattedText } from './FormattedText';

interface AiAssistantViewProps {
  books: LibraryBook[];
  seats: LibrarySeat[];
  prefilledPrompt: string | null;
  onConsumePrefilledPrompt: () => void;
}

type LanguageMode = 'auto' | 'english' | 'hinglish' | 'hindi';

const STARTER_PROMPTS = [
  'Which Operating Systems or DSA books are available right now?',
  'Deadlock in OS simple Hinglish mein samjhao',
  'मुझे DBMS के लिए सबसे अच्छी किताब और उसका रैक नंबर बताएं',
  'Suggest books for Engineering Mathematics and Physics',
];

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  books,
  seats,
  prefilledPrompt,
  onConsumePrefilledPrompt,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      text:
        'Namaste! Main Grantha AI Library Assistant hoon. Aap English, Hindi ya Hinglish mein koi bhi sawaal pooch sakte hain — books search karna ho, subject recommendations chahiye hon, ya koi tough topic samajhna ho!',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState<LanguageMode>('auto');
  const [isLoading, setIsLoading] = useState(false);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefilledPrompt) {
      setInput(prefilledPrompt);
      onConsumePrefilledPrompt();
    }
  }, [prefilledPrompt, onConsumePrefilledPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const buildLibraryContext = () => {
    const freeSeats = seats.filter((s) => s.status === 'available').length;
    const bookLines = books
      .map(
        (b) =>
          `- "${b.title}" by ${b.author} (${b.subject}) | ${b.floor}, ${b.rack} | ${b.availableCopies}/${b.totalCopies} available`
      )
      .join('\n');
    return `Available Seats (Simulated): ${freeSeats} / ${seats.length}\nCatalog:\n${bookLines}`;
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const historyForApi = messages
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLastFailedPrompt(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          history: historyForApi,
          libraryContext: buildLibraryContext(),
        }),
      });

      const data = (await response.json()) as { reply?: string; error?: string };

      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'Could not get a response from Gemini AI.');
      }

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const errorText =
        err instanceof Error ? err.message : 'Network error while contacting the library assistant.';
      setLastFailedPrompt(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: errorText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          error: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        text: 'Chat cleared! Ask me about library books, study topics, or subject suggestions in English, Hindi, or Hinglish.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setLastFailedPrompt(null);
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Language Mode + Clear Chat */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Reply Language:</span>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'auto', label: 'Auto Match' },
                { id: 'english', label: 'English' },
                { id: 'hinglish', label: 'Hinglish' },
                { id: 'hindi', label: 'Hindi (हिंदी)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLanguage(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  language === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleClearChat}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear Chat</span>
        </button>
      </div>

      {/* Starter Prompt Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isLoading}
            onClick={() => sendMessage(prompt)}
            className="text-left text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Viewport */}
      <div className="bg-white border border-slate-200 rounded-xl flex flex-col h-[520px]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      msg.error
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}
                  >
                    {msg.error ? <AlertCircle className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-xl px-4 py-3 ${
                    isUser
                      ? 'bg-blue-700 text-white'
                      : msg.error
                        ? 'bg-red-50 border border-red-200 text-red-900'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  {isUser ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  ) : msg.error ? (
                    <div className="space-y-2">
                      <p className="text-xs sm:text-sm font-medium text-red-800">{msg.text}</p>
                      {lastFailedPrompt && (
                        <button
                          type="button"
                          onClick={() => sendMessage(lastFailedPrompt)}
                          className="px-3 py-1 bg-white border border-red-300 text-red-700 text-xs font-medium rounded-md hover:bg-red-100 cursor-pointer"
                        >
                          Retry Question
                        </button>
                      )}
                    </div>
                  ) : (
                    <FormattedText text={msg.text} />
                  )}

                  <div
                    className={`mt-2 flex items-center justify-between gap-4 text-[11px] ${
                      isUser ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    <span className="tabular-nums">{msg.timestamp}</span>
                    {!isUser && !msg.error && (
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-green-600" />
                            <span className="text-green-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-500">
                Thinking with Gemini AI...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Chat Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3 sm:p-4 border-t border-slate-200 bg-slate-50/70 rounded-b-xl flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask in English, Hindi (हिंदी), or Hinglish... e.g. 'OS book ka rack number kya hai?'"
            aria-label="Ask Gemini Library Assistant"
            disabled={isLoading}
            className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
