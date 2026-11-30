"use client";

import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import {
  Sparkles,
  Send,
  Trash2,
  Copy,
  Check,
  Bot,
  User as UserIcon,
  Loader2,
  TrendingUp,
  Users,
  IndianRupee,
  BookOpen,
  ClipboardList,
  AlertCircle,
  Database,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { API_BASE_URL } from "@/config/api";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  domain?: string;
  suggestedFollowUps?: string[];
}

interface QuickStats {
  totalStudents: number;
  newStudentsThisMonth: number;
  activeStudents: number;
  verifiedRevenueThisMonth: number;
  pendingPaymentsCount: number;
  pendingSubmissionsCount: number;
  publishedCoursesCount: number;
  totalWebinarLeads: number;
  generatedAtIST: string;
}

const DEFAULT_SUGGESTIONS = [
  "Total registered students",
  "New registrations this month",
  "Course enrollment report",
  "Pending payments",
  "Revenue this month",
  "Inactive students",
  "Membership distribution",
  "Expiring memberships",
  "Summary of this month's LMS performance",
];

export default function AdminAssistantPage() {
  const { user, logout, token } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [quickStats, setQuickStats] = useState<QuickStats | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Scroll to bottom whenever messages update
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Load Quick Stats ribbon on mount
  const fetchQuickStats = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/assistant/quick-stats`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setQuickStats(json.data);
        }
      }
    } catch (_) {
      // Non-critical, ribbon stays quiet
    }
  };

  useEffect(() => {
    fetchQuickStats();
  }, [token]);

  // Handle question submission
  const handleSend = async (queryToSend?: string) => {
    const question = (queryToSend || inputQuery).trim();
    if (!question || isLoading) return;

    setErrorMsg(null);
    setInputQuery("");

    const userMessage: ChatMessage = {
      id: "u-" + Date.now(),
      role: "user",
      content: question,
      timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/admin/assistant/chat`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: question }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        const assistantMessage: ChatMessage = {
          id: "a-" + Date.now(),
          role: "assistant",
          content: data.reply,
          domain: data.domain,
          suggestedFollowUps: data.suggestedFollowUps || [],
          timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        setErrorMsg(data.message || "Failed to receive response from AI Assistant.");
      }
    } catch (err: any) {
      setErrorMsg("Network error connecting to AI Assistant service. Please try again.");
    } finally {
      setIsLoading(false);
      // Auto-refocus input
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = () => {
    setMessages([]);
    setErrorMsg(null);
  };

  const copyToClipboard = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Safe markdown line renderer
  const renderFormattedMarkdown = (content: string) => {
    const lines = content.split("\n");

    return lines.map((line, idx) => {
      // H3 headers
      if (line.startsWith("### ")) {
        return (
          <h3 key={idx} className="text-base sm:text-lg font-bold text-stone-900 mt-3 mb-1.5 flex items-center gap-2">
            {line.replace("### ", "")}
          </h3>
        );
      }
      // H4 headers
      if (line.startsWith("#### ")) {
        return (
          <h4 key={idx} className="text-sm sm:text-base font-bold text-[#942008] mt-2.5 mb-1">
            {line.replace("#### ", "")}
          </h4>
        );
      }
      // Bullet items
      if (line.startsWith("• ") || line.startsWith("* ") || line.startsWith("- ")) {
        const text = line.replace(/^[•*-]\s+/, "");
        return (
          <li key={idx} className="ml-4 list-disc text-xs sm:text-sm text-stone-800 leading-relaxed my-0.5">
            {renderInlineSpans(text)}
          </li>
        );
      }
      // Numbered lists
      if (/^\d+\.\s+/.test(line)) {
        return (
          <p key={idx} className="ml-4 text-xs sm:text-sm text-stone-800 leading-relaxed my-0.5 font-medium">
            {renderInlineSpans(line)}
          </p>
        );
      }
      // Empty lines
      if (!line.trim()) {
        return <div key={idx} className="h-1.5" />;
      }
      // Standard paragraph
      return (
        <p key={idx} className="text-xs sm:text-sm text-stone-800 leading-relaxed my-1">
          {renderInlineSpans(line)}
        </p>
      );
    });
  };

  // Parses bold **text** and *italics*
  const renderInlineSpans = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={i} className="font-bold text-stone-950">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("*") && part.endsWith("*")) {
        return (
          <em key={i} className="italic text-stone-700">
            {part.slice(1, -1)}
          </em>
        );
      }
      if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code key={i} className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-800 text-[11px] font-mono">
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });
  };

  return (
    <div className="min-h-screen bg-[#fbf8f4] flex flex-col">
      <AdminNav user={user} logout={logout} title="AI Admin Assistant" />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-4">
        {/* 1. TOP QUICK-STATS RIBBON */}
        <section className="bg-white border border-[#ecdccb] rounded-3xl p-4 sm:p-5 shadow-[0_4px_20px_-8px_rgba(90,55,20,0.06)] shrink-0">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#942008] to-[#c4431d] flex items-center justify-center text-white shadow-sm shadow-[#c4431d]/20 shrink-0">
                <Sparkles size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold text-stone-900 leading-tight">
                    Ravishing Art Hub — AI Admin Assistant
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Database size={10} /> Live DB
                  </span>
                  <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    <ShieldCheck size={10} /> Read-Only Secure
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  Natural language intelligence powered by verified PostgreSQL database queries and Google Gemini.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                onClick={fetchQuickStats}
                className="p-2 rounded-xl text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer text-xs flex items-center gap-1 font-medium"
                title="Refresh Metrics"
              >
                <RefreshCw size={14} />
                <span className="hidden sm:inline">Refresh Data</span>
              </button>
              {messages.length > 0 && (
                <button
                  onClick={clearChat}
                  className="px-3 py-1.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 transition-colors cursor-pointer text-xs flex items-center gap-1 font-medium"
                >
                  <Trash2 size={13} />
                  <span>Clear Conversation</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3">
            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-100 text-[#c4431d] flex items-center justify-center shrink-0">
                <Users size={18} />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Total Students</p>
                <p className="text-base sm:text-lg font-black text-stone-900 leading-tight">
                  {quickStats ? quickStats.totalStudents : "—"}
                </p>
              </div>
            </div>

            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                <IndianRupee size={18} />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">This Month Revenue</p>
                <p className="text-base sm:text-lg font-black text-stone-900 leading-tight">
                  {quickStats ? `₹${quickStats.verifiedRevenueThisMonth.toLocaleString("en-IN")}` : "—"}
                </p>
              </div>
            </div>

            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <ClipboardList size={18} />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Pending Grading</p>
                <p className="text-base sm:text-lg font-black text-stone-900 leading-tight">
                  {quickStats ? `${quickStats.pendingSubmissionsCount} submissions` : "—"}
                </p>
              </div>
            </div>

            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                <BookOpen size={18} />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Academy Courses</p>
                <p className="text-base sm:text-lg font-black text-stone-900 leading-tight">
                  {quickStats ? `${quickStats.publishedCoursesCount} published` : "—"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. CHAT STREAM CONTAINER */}
        <section className="bg-white border border-[#ecdccb] rounded-3xl shadow-[0_4px_24px_-8px_rgba(90,55,20,0.06)] flex-1 flex flex-col overflow-hidden min-h-[500px]">
          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 custom-scrollbar">
            {/* Initial Welcome Bubble if no messages */}
            {messages.length === 0 && (
              <div className="max-w-2xl mx-auto my-6 text-center flex flex-col items-center">
                <div className="w-14 h-14 rounded-3xl bg-gradient-to-br from-[#942008] via-[#c4431d] to-[#ea580c] text-white flex items-center justify-center shadow-md shadow-[#c4431d]/25 mb-4">
                  <Bot size={28} />
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-stone-900">
                  Welcome, {user?.name || "Administrator"}!
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 mt-2 max-w-lg leading-relaxed">
                  Hello! I'm your Ravishing Art Hub AI Admin Assistant. I can help you understand student activity, course performance, enrollments, payments and business reports. What would you like to know?
                </p>

                {/* Suggested Quick Question Chips */}
                <div className="mt-6 w-full text-left">
                  <p className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-2.5 text-center">
                    Suggested Quick Questions
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                    {DEFAULT_SUGGESTIONS.map((item, i) => (
                      <button
                        key={i}
                        onClick={() => handleSend(item)}
                        className="px-3.5 py-2 rounded-xl bg-[#fbf8f4] hover:bg-[#fff4ed] border border-[#f0e4d7] hover:border-[#f8dfd0] text-xs font-semibold text-stone-800 hover:text-[#9b2c16] transition-all cursor-pointer shadow-2xs hover:scale-[1.01] active:scale-95 flex items-center gap-1.5"
                      >
                        <span>{item}</span>
                        <ArrowRight size={12} className="text-[#c4431d]" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Conversation Flow */}
            {messages.map((msg) => {
              const isUser = msg.role === "user";

              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
                >
                  {/* Avatar */}
                  <div
                    className={`w-9 h-9 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-xs ${
                      isUser
                        ? "bg-stone-800 text-stone-100"
                        : "bg-gradient-to-br from-[#942008] to-[#c4431d]"
                    }`}
                  >
                    {isUser ? <UserIcon size={18} /> : <Bot size={18} />}
                  </div>

                  {/* Message Bubble Card */}
                  <div
                    className={`max-w-[85%] sm:max-w-2xl rounded-2xl p-4 sm:p-5 transition-all shadow-xs ${
                      isUser
                        ? "bg-stone-900 text-white rounded-tr-none"
                        : "bg-[#fffaf6] border border-[#f5e5d5] text-stone-900 rounded-tl-none"
                    }`}
                  >
                    {/* Timestamp & Copy Header */}
                    <div className="flex items-center justify-between gap-4 pb-2 mb-2 border-b border-stone-200/40 text-[11px] text-stone-400">
                      <span className="font-semibold uppercase tracking-wider">
                        {isUser ? "Administrator" : "AI Admin Assistant"}
                      </span>
                      <div className="flex items-center gap-2">
                        <span>{msg.timestamp}</span>
                        {!isUser && (
                          <button
                            onClick={() => copyToClipboard(msg.id, msg.content)}
                            className="hover:text-stone-700 transition-colors cursor-pointer"
                            title="Copy response"
                          >
                            {copiedId === msg.id ? (
                              <Check size={12} className="text-emerald-600" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Formatted Content */}
                    <div className="prose prose-sm max-w-none">
                      {isUser ? (
                        <p className="text-sm font-medium leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                      ) : (
                        renderFormattedMarkdown(msg.content)
                      )}
                    </div>

                    {/* Suggested Follow-Ups Pills */}
                    {!isUser && msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-[#f0e4d7]">
                        <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-2">
                          Related Follow-up Questions:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.suggestedFollowUps.map((fu, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleSend(fu)}
                              className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#fff4ed] border border-[#f0e4d7] hover:border-[#c4431d]/30 text-[11px] font-medium text-stone-700 hover:text-[#9b2c16] transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                            >
                              <span>{fu}</span>
                              <ArrowRight size={10} className="text-[#c4431d]" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#942008] to-[#c4431d] flex items-center justify-center text-white shrink-0 shadow-xs">
                  <Bot size={18} />
                </div>
                <div className="bg-[#fffaf6] border border-[#f5e5d5] rounded-2xl rounded-tl-none p-4 max-w-sm flex items-center gap-3">
                  <Loader2 size={18} className="animate-spin text-[#c4431d]" />
                  <p className="text-xs text-stone-600 font-medium">
                    Querying PostgreSQL &amp; preparing verified report...
                  </p>
                </div>
              </div>
            )}

            {/* Error Banner */}
            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-3 text-xs flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0 text-red-500" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* 3. INPUT BAR */}
          <div className="border-t border-[#ecdccb] p-3 sm:p-4 bg-[#fdfbf9]">
            <div className="relative flex items-end gap-2 bg-white border border-[#e2d5c8] focus-within:border-[#c4431d] rounded-2xl p-2 shadow-inner transition-all">
              <textarea
                ref={inputRef}
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about student counts, revenue, courses, expiring validities, assignments..."
                rows={1}
                className="w-full resize-none bg-transparent text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-hidden py-1 px-2 max-h-32 min-h-[36px]"
              />

              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!inputQuery.trim() || isLoading}
                className={`p-2.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
                  inputQuery.trim() && !isLoading
                    ? "bg-gradient-to-r from-[#942008] to-[#c4431d] text-white hover:opacity-95 shadow-sm shadow-[#c4431d]/30"
                    : "bg-stone-100 text-stone-400 cursor-not-allowed"
                }`}
                aria-label="Send query"
              >
                {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-stone-400 px-2 pt-2">
              <span>Press <strong className="font-semibold text-stone-600">Enter</strong> to send, <strong className="font-semibold text-stone-600">Shift + Enter</strong> for newline</span>
              <span className="hidden sm:inline">Strictly read-only database execution</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
