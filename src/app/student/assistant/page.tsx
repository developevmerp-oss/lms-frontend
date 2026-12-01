"use client";

import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { StudentNav } from "@/components/layout/StudentNav";
import {
  Sparkles,
  Send,
  Trash2,
  Copy,
  Check,
  Bot,
  User as UserIcon,
  Loader2,
  BookOpen,
  Award,
  Flame,
  ClipboardList,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Compass,
  CheckCircle2,
  HeartHandshake,
} from "lucide-react";
import { API_BASE_URL } from "@/config/api";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  topic?: string;
  suggestedFollowUps?: string[];
}

interface StudentContextData {
  student: {
    id: string;
    name: string;
    membershipLevel: string;
    xpPoints: number;
    streak: number;
    rank?: string;
  };
  enrolledCourses: Array<{
    id: string;
    title: string;
    description: string;
    levelCode: string | null;
    progress: number;
    chapters: Array<{ id: string; title: string }>;
    assignments: Array<{ id: string; title: string }>;
  }>;
  skills: any;
  pendingAssignmentsCount: number;
}

const DEFAULT_TROUBLESHOOTING_PROMPTS = [
  "Why is my resin still sticky after 24 hours?",
  "How do I remove micro-bubbles without damaging molds?",
  "What is the exact 2:1 vs 3:1 mixing rule?",
  "What are my pending assignments?",
  "How to create 3D ocean wave cells & lacing?",
  "How do I prevent fish eyes and uneven dimples?",
  "Bridal varmala / flower preservation tips",
  "How to get a high-gloss glass shine on resin?",
];

export default function StudentAssistantPage() {
  const { user, logout, token } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [contextData, setContextData] = useState<StudentContextData | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Load student context on mount
  const fetchStudentContext = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/student/assistant/context`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setContextData(json.data);
        }
      }
    } catch (err) {
      console.error("Failed to load student assistant context:", err);
    }
  };

  useEffect(() => {
    fetchStudentContext();
  }, [token]);

  // Send question
  const handleSendMessage = async (queryText?: string) => {
    const text = (queryText || inputQuery).trim();
    if (!text || isLoading) return;

    setErrorMsg(null);
    setInputQuery("");

    const userMsg: ChatMessage = {
      id: "u-" + Date.now(),
      role: "user",
      content: text,
      timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const payload: any = { query: text };
      if (selectedCourseId && selectedCourseId !== "all") {
        payload.courseId = selectedCourseId;
      }

      const res = await fetch(`${API_BASE_URL}/student/assistant/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        const assistantMsg: ChatMessage = {
          id: "a-" + Date.now(),
          role: "assistant",
          content: data.reply,
          timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
          topic: data.topic,
          suggestedFollowUps: data.suggestedFollowUps || [],
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } else {
        setErrorMsg(data.message || "Failed to get reply from AI mentor.");
      }
    } catch (err: any) {
      console.error("Chat error:", err);
      setErrorMsg("Network error connecting to AI Art Mentor. Please try again.");
    } finally {
      setIsLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const copyToClipboard = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const clearChat = () => {
    setMessages([]);
    setErrorMsg(null);
  };

  // Parses markdown inline styles (**bold**, *italics*, `code`)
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
          <code key={i} className="px-1.5 py-0.5 rounded bg-stone-100 text-[#942008] text-[11px] font-mono">
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });
  };

  // Formats markdown text into clean HTML typography
  const renderFormattedMarkdown = (content: string) => {
    const lines = content.split("\n");

    return lines.map((line, idx) => {
      // Headings (###)
      if (line.startsWith("### ")) {
        return (
          <h3 key={idx} className="text-sm sm:text-base font-extrabold text-[#942008] mt-3 mb-1.5 flex items-center gap-1.5">
            <Sparkles size={14} className="text-[#c4431d]" />
            {line.replace("### ", "")}
          </h3>
        );
      }
      if (line.startsWith("## ")) {
        return (
          <h2 key={idx} className="text-base sm:text-lg font-black text-stone-900 mt-3 mb-1">
            {line.replace("## ", "")}
          </h2>
        );
      }
      // Bullet points (•, *, -)
      if (line.trim().startsWith("•") || line.trim().startsWith("-") || line.trim().startsWith("* ")) {
        const text = line.replace(/^[•*-]\s+/, "");
        return (
          <li key={idx} className="ml-4 list-disc text-xs sm:text-sm text-stone-800 leading-relaxed my-0.5">
            {renderInlineSpans(text)}
          </li>
        );
      }
      // Numbered lists (1., 2., etc.)
      if (/^\d+\.\s+/.test(line.trim())) {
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

  const studentName = contextData?.student?.name || user?.name || "Student Artist";
  const membershipLevel = contextData?.student?.membershipLevel || user?.membershipLevel || "L0";
  const xpPoints = contextData?.student?.xpPoints ?? user?.points ?? 0;
  const streak = contextData?.student?.streak ?? user?.streak ?? 0;
  const pendingAssignments = contextData?.pendingAssignmentsCount ?? 0;
  const enrolledCourses = contextData?.enrolledCourses || [];

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 transition-colors lg:pl-64 flex flex-col font-sans selection:bg-[#c4431d] selection:text-white"
      style={{
        backgroundColor: "#faf8f5",
        backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)",
        backgroundSize: "24px 24px",
        backgroundAttachment: "fixed",
      }}
    >
      {/* Student Navigation Bar */}
      <StudentNav
        user={user}
        level={membershipLevel}
        points={xpPoints}
        logout={logout}
      />

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col gap-4">
        {/* 1. TOP STUDENT STATUS & COACHING RIBBON */}
        <section className="bg-white border border-[#ecdccb] rounded-3xl p-4 sm:p-5 shadow-[0_4px_20px_-8px_rgba(90,55,20,0.06)] shrink-0">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#942008] via-[#c4431d] to-[#ea580c] flex items-center justify-center text-white shadow-sm shadow-[#c4431d]/20 shrink-0">
                <Sparkles size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-bold text-stone-900 leading-tight">
                    Ask Vraj — AI Art Tutor &amp; Mentor
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    <HeartHandshake size={10} /> 24/7 Personal Mentor
                  </span>
                  <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 size={10} /> Verified Curriculum
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  Personalized resin art coaching, troubleshooting, and coursework guidance based on Vrajangna Patel's academy lessons.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                onClick={fetchStudentContext}
                className="p-2 rounded-xl text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer text-xs flex items-center gap-1 font-medium"
                title="Refresh Coursework Status"
              >
                <RefreshCw size={14} />
                <span className="hidden sm:inline">Refresh Status</span>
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

          {/* Student Status Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3">
            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-100 text-[#c4431d] flex items-center justify-center font-bold text-sm shrink-0">
                {studentName.charAt(0).toUpperCase()}
              </div>
              <div className="truncate">
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Student</p>
                <p className="text-sm sm:text-base font-black text-stone-900 leading-tight truncate">
                  {studentName}
                </p>
              </div>
            </div>

            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Award size={18} />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Membership</p>
                <p className="text-sm sm:text-base font-black text-stone-900 leading-tight">
                  {membershipLevel}
                </p>
              </div>
            </div>

            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-100 text-[#c4431d] flex items-center justify-center shrink-0">
                <Flame size={18} className="text-[#c4431d]" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Practice Streak</p>
                <p className="text-sm sm:text-base font-black text-stone-900 leading-tight">
                  {streak} Days 🔥
                </p>
              </div>
            </div>

            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                <ClipboardList size={18} />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">Pending Tasks</p>
                <p className="text-sm sm:text-base font-black text-stone-900 leading-tight">
                  {pendingAssignments} Assignments
                </p>
              </div>
            </div>
          </div>

          {/* Enrolled Course Focus Selector Bar */}
          <div className="mt-4 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto min-w-0">
              <span className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5 shrink-0">
                <Compass size={14} className="text-[#c4431d]" />
                Course Context:
              </span>
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full sm:w-auto max-w-full bg-[#fbf8f4] border border-[#ecdccb] rounded-xl px-3 py-1.5 text-xs font-semibold text-stone-800 focus:outline-hidden focus:border-[#c4431d] cursor-pointer"
              >
                <option value="all">✨ All My Enrolled Courses &amp; General Resin Art</option>
                {enrolledCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.levelCode || "Course"}] {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-[11px] text-stone-400">
              Only questions related to your authorized courses &amp; resin craft are answered.
            </div>
          </div>
        </section>

        {/* 2. CHAT STREAM CONTAINER */}
        <section className="bg-white border border-[#ecdccb] rounded-3xl shadow-[0_4px_24px_-8px_rgba(90,55,20,0.06)] flex-1 flex flex-col overflow-hidden min-h-[420px] sm:min-h-[520px]">
          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 custom-scrollbar">
            {/* Initial Welcome Screen if no messages */}
            {messages.length === 0 && (
              <div className="max-w-2xl mx-auto my-6 text-center flex flex-col items-center">
                <div className="w-14 h-14 rounded-3xl bg-gradient-to-br from-[#942008] via-[#c4431d] to-[#ea580c] text-white flex items-center justify-center shadow-md shadow-[#c4431d]/25 mb-4 animate-bounce">
                  <Bot size={28} />
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-stone-900">
                  Namaste, {studentName}! How is your resin project going?
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 mt-2 max-w-lg leading-relaxed">
                  I'm Vraj, your 24/7 AI Resin Art Mentor. Ask me any resin chemistry question, troubleshoot sticky finishes, explore color recipes, or ask about your assignments.
                </p>

                {/* Popular Questions Chips */}
                <div className="mt-6 w-full text-left">
                  <p className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-2.5 text-center">
                    Popular Resin Questions &amp; Troubleshooting
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                    {DEFAULT_TROUBLESHOOTING_PROMPTS.map((prompt, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(prompt)}
                        className="px-3.5 py-2 rounded-xl bg-[#fbf8f4] hover:bg-[#fff4ed] border border-[#f0e4d7] hover:border-[#f8dfd0] text-xs font-semibold text-stone-800 hover:text-[#9b2c16] transition-all cursor-pointer shadow-2xs hover:scale-[1.01] active:scale-95 flex items-center gap-1.5"
                      >
                        <span>{prompt}</span>
                        <ArrowRight size={12} className="text-[#c4431d]" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Conversation Messages */}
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
                        ? "bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white rounded-tr-none shadow-sm shadow-[#c4431d]/20"
                        : "bg-[#fffaf6] border border-[#f5e5d5] text-stone-900 rounded-tl-none"
                    }`}
                  >
                    {/* Timestamp & Copy Header */}
                    <div
                      className={`flex items-center justify-between gap-4 pb-2 mb-2 border-b text-[11px] ${
                        isUser
                          ? "border-white/20 text-white/80"
                          : "border-stone-200/50 text-stone-400"
                      }`}
                    >
                      <span className="font-semibold uppercase tracking-wider">
                        {isUser ? studentName : "Vraj (AI Mentor)"}
                      </span>
                      <div className="flex items-center gap-2">
                        <span>{msg.timestamp}</span>
                        {!isUser && (
                          <button
                            onClick={() => copyToClipboard(msg.id, msg.content)}
                            className="hover:text-stone-700 transition-colors cursor-pointer flex items-center gap-1"
                            title="Copy note"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check size={12} className="text-emerald-600" />
                                <span className="text-emerald-600">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy size={12} />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Content */}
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
                              onClick={() => handleSendMessage(fu)}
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
                    Thinking through resin chemistry &amp; course lessons...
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
                placeholder="Ask about resin mixing ratios, sticky cure, bubbles, ocean waves, or assignments..."
                rows={1}
                className="w-full resize-none bg-transparent text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-hidden py-1 px-2 max-h-32 min-h-[36px]"
              />

              <button
                type="button"
                onClick={() => handleSendMessage()}
                disabled={!inputQuery.trim() || isLoading}
                className={`p-2.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
                  inputQuery.trim() && !isLoading
                    ? "bg-gradient-to-r from-[#942008] to-[#c4431d] text-white hover:opacity-95 shadow-sm shadow-[#c4431d]/30"
                    : "bg-stone-100 text-stone-400 cursor-not-allowed"
                }`}
                aria-label="Send question"
              >
                {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-stone-400 px-2 pt-2">
              <span>Supports English &amp; Conversational Hinglish • Press <strong className="font-semibold text-stone-600">Enter</strong> to send</span>
              <span className="hidden sm:inline">Strictly personalized to your enrolled courses</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
