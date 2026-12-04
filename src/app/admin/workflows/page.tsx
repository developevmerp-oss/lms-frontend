"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import {
  Sparkles,
  Zap,
  Play,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  RefreshCw,
  Sliders,
  Send,
  MessageSquare,
  Users,
} from "lucide-react";
import { API_BASE_URL } from "@/config/api";

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  triggerType: string;
  triggerConditions: any;
  actions: any[];
  status: "active" | "inactive";
  executionCount: number;
  lastRunAt: string | null;
  createdAt: string;
}

interface WorkflowLog {
  id: string;
  workflowId: string;
  triggerEvent: string;
  status: "running" | "completed" | "failed";
  contextPayload: any;
  actionsExecuted: any;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
  workflow?: { name: string };
}

export default function AdminWorkflowsPage() {
  const { user, token, logout } = useAuth();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [logs, setLogs] = useState<WorkflowLog[]>([]);
  const [activeTab, setActiveTab] = useState<"workflows" | "logs">("workflows");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newWorkflow, setNewWorkflow] = useState({
    name: "",
    description: "",
    triggerType: "NEW_LEAD",
    status: "active" as "active" | "inactive",
    actionType: "SEND_WHATSAPP",
    templateName: "hello_world",
  });

  const [waTemplatesData, setWaTemplatesData] = useState<{
    configured?: Record<string, string>;
    metaTemplates?: any[];
    recommendedBlueprints?: any[];
  } | null>(null);
  const [useCustomTemplateInput, setUseCustomTemplateInput] = useState(false);

  const getTemplateForTrigger = (triggerType: string, data = waTemplatesData): string => {
    const mapKey: Record<string, string> = {
      NEW_LEAD: "WA_TEMPLATE_LEAD_WELCOME",
      STUDENT_SIGNUP: "WA_TEMPLATE_STUDENT_WELCOME",
      WEBINAR_REGISTRATION: "WA_TEMPLATE_WEBINAR_CONFIRMED",
      PAYMENT_COMPLETED: "WA_TEMPLATE_PAYMENT_CONFIRMED",
      INSTALLMENT_DUE: "WA_TEMPLATE_INSTALLMENT_REMINDER",
    };
    const envVar = mapKey[triggerType];
    const configuredName = envVar ? data?.configured?.[envVar] : "";
    return configuredName && configuredName.trim() ? configuredName.trim() : "hello_world";
  };

  const fetchData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [wfRes, logsRes, tplRes] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/workflows`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/admin/workflows/logs`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/whatsapp/admin/templates`, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null),
      ]);

      const wfJson = await wfRes.json();
      const logsJson = await logsRes.json();
      const tplJson = tplRes ? await tplRes.json().catch(() => null) : null;

      if (wfJson.success) setWorkflows(wfJson.data);
      if (logsJson.success) setLogs(logsJson.data);
      if (tplJson?.success && tplJson.data) {
        setWaTemplatesData(tplJson.data);
        setNewWorkflow((prev) =>
          prev.templateName === "hello_world"
            ? { ...prev, templateName: getTemplateForTrigger(prev.triggerType, tplJson.data) }
            : prev
        );
      }
    } catch (err) {
      console.error("Failed to load workflow data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      const triggerDefaultParams: Record<string, string[]> = {
        NEW_LEAD: ["studentName", "courseName"],
        STUDENT_SIGNUP: ["studentName"],
        WEBINAR_REGISTRATION: ["studentName", "webinarTitle", "webinarDate"],
        PAYMENT_COMPLETED: ["studentName", "amount", "tierName"],
        INSTALLMENT_DUE: ["studentName", "installmentIndex", "amount", "tierName", "dueDate"],
      };
      const actions = [
        {
          type: newWorkflow.actionType,
          templateName: newWorkflow.templateName,
          params: triggerDefaultParams[newWorkflow.triggerType] || ["studentName"],
        },
      ];

      const res = await fetch(`${API_BASE_URL}/admin/workflows`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newWorkflow.name,
          description: newWorkflow.description,
          triggerType: newWorkflow.triggerType,
          actions,
          status: newWorkflow.status,
        }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        setShowModal(false);
        setNewWorkflow({
          name: "",
          description: "",
          triggerType: "NEW_LEAD",
          status: "active",
          actionType: "SEND_WHATSAPP",
          templateName: "hello_world",
        });
        fetchData();
      } else {
        alert(json.message || "Failed to create workflow.");
      }
    } catch (err: any) {
      alert(`Failed to create workflow: ${err?.message || "Network error"}`);
    }
  };

  const handleTestTrigger = async (wf: Workflow) => {
    if (!token) return;
    const usesWhatsApp = wf.actions?.some((a) => a.type === "SEND_WHATSAPP");
    let testPhone = "+919876543210";
    if (usesWhatsApp) {
      const entered = window.prompt(
        "Enter the WhatsApp phone number to receive the test message (include country code, e.g. +919876543210):",
        "+91"
      );
      if (entered === null) return;
      if (entered.trim()) testPhone = entered.trim();
    }
    try {
      const res = await fetch(`${API_BASE_URL}/admin/workflows/test-dispatch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          eventType: wf.triggerType,
          payload: {
            studentName: "Test Student",
            studentPhone: testPhone,
            courseName: "Resin Art Masterclass",
            tierName: "L1 Beginner Studio",
            amount: 4999,
            installmentIndex: 1,
            dueDate: "Next Monday",
            webinarTitle: "Live Resin Masterclass",
            webinarDate: "This Sunday, 8:00 PM IST",
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.message || "Error triggering test workflow.");
        return;
      }
      alert(`Test event triggered for "${wf.name}". Switching to Live Execution Logs.`);
      setActiveTab("logs");
      fetchData();
    } catch (err: any) {
      alert(`Error triggering test: ${err.message}`);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 transition-colors lg:pl-64"
      style={{
        backgroundColor: "#faf8f5",
        backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)",
        backgroundSize: "24px 24px",
        backgroundAttachment: "fixed",
      }}
    >
      <AdminNav user={user} logout={logout} />

      <main className="w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5 sm:space-y-6">
        {/* Header Ribbon */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-stone-200 shadow-sm">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="p-2 bg-[#c4431d]/10 text-[#c4431d] rounded-xl shrink-0">
                <Zap size={22} />
              </span>
              <h2 className="text-lg sm:text-xl lg:text-2xl font-bold tracking-tight">Automation Workflows Engine</h2>
            </div>
            <p className="text-stone-500 text-xs sm:text-sm mt-1">
              Trigger instant WhatsApp messages, CRM assignments, and follow-ups on student lifecycle events.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchData}
              className="p-2.5 text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition"
              title="Refresh"
            >
              <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
            </button>
            <button
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#c4431d] hover:bg-[#a83514] text-white font-medium rounded-xl shadow-sm transition"
            >
              <Plus size={18} />
              <span>Create Workflow</span>
            </button>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-stone-200">
          <button
            onClick={() => setActiveTab("workflows")}
            className={`px-6 py-3 font-semibold text-sm border-b-2 transition ${activeTab === "workflows" ? "border-[#c4431d] text-[#c4431d]" : "border-transparent text-stone-500 hover:text-stone-700"}`}
          >
            Configured Workflows ({workflows.length})
          </button>
          <button
            onClick={() => setActiveTab("logs")}
            className={`px-6 py-3 font-semibold text-sm border-b-2 transition ${activeTab === "logs" ? "border-[#c4431d] text-[#c4431d]" : "border-transparent text-stone-500 hover:text-stone-700"}`}
          >
            Live Execution Logs ({logs.length})
          </button>
        </div>

        {/* Tab 1: Workflows Grid */}
        {activeTab === "workflows" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {workflows.length === 0 ? (
              <div className="col-span-full bg-white p-12 text-center rounded-2xl border border-stone-200 text-stone-500">
                <Sparkles size={36} className="mx-auto text-stone-300 mb-3" />
                <h3 className="font-bold text-stone-800">No automation workflows created yet</h3>
                <p className="text-sm mt-1">Create your first automated trigger for new leads or payments.</p>
              </div>
            ) : (
              workflows.map((wf) => (
                <div key={wf.id} className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        {wf.triggerType}
                      </span>
                      <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${(wf.status || 'active') === "active" ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-stone-600"}`}>
                        {String(wf.status || 'active').toUpperCase()}
                      </span>
                    </div>

                    <h3 className="font-bold text-base text-stone-900">{wf.name}</h3>
                    <p className="text-xs text-stone-500 mt-1 line-clamp-2">{wf.description || "Automated trigger on event"}</p>

                    <div className="mt-4 pt-3 border-t border-stone-100 space-y-2">
                      <div className="text-xs font-semibold text-stone-500 uppercase">Actions:</div>
                      {wf.actions?.map((act, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs text-stone-700 bg-stone-50 p-2 rounded-lg">
                          <MessageSquare size={14} className="text-[#c4431d]" />
                          <span>{act.type} ({act.templateName || "default"})</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 pt-3 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-xs text-stone-400">Ran {wf.executionCount || 0} times</span>
                    <button
                      onClick={() => handleTestTrigger(wf)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition"
                    >
                      <Play size={12} />
                      <span>Test Trigger</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 2: Logs Table */}
        {activeTab === "logs" && (
          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 text-stone-500 text-xs font-semibold uppercase tracking-wider border-b border-stone-200">
                  <tr>
                    <th className="px-6 py-3.5">Workflow / Event</th>
                    <th className="px-6 py-3.5">Trigger Payload</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center py-8 text-stone-400">No execution logs found.</td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id} className="hover:bg-stone-50">
                        <td className="px-6 py-4">
                          <div className="font-semibold text-stone-900">{log.workflow?.name || "Workflow"}</div>
                          <div className="text-xs text-stone-400">{log.triggerEvent}</div>
                        </td>
                        <td className="px-6 py-4 text-xs font-mono text-stone-600 max-w-xs truncate">
                          {JSON.stringify(log.contextPayload)}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full ${log.status === "completed" ? "bg-emerald-50 text-emerald-700" : log.status === "running" ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-700"}`}>
                            {log.status === "completed" ? <CheckCircle2 size={12} /> : log.status === "running" ? <Clock size={12} /> : <XCircle size={12} />}
                            {log.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs text-stone-500">
                          {new Date(log.startedAt).toLocaleString("en-IN")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Modal: Create Workflow */}
        {showModal && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-stone-200 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-stone-900">Create Automation Workflow</h3>
                <button onClick={() => setShowModal(false)} className="text-stone-400 hover:text-stone-600">✕</button>
              </div>

              <form onSubmit={handleCreateWorkflow} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Workflow Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Instant Lead Welcome on WhatsApp"
                    value={newWorkflow.name}
                    onChange={(e) => setNewWorkflow({ ...newWorkflow, name: e.target.value })}
                    className="w-full border border-stone-300 rounded-xl p-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Trigger Event</label>
                  <select
                    value={newWorkflow.triggerType}
                    onChange={(e) => {
                      const nextTrigger = e.target.value;
                      setNewWorkflow({
                        ...newWorkflow,
                        triggerType: nextTrigger,
                        templateName: useCustomTemplateInput
                          ? newWorkflow.templateName
                          : getTemplateForTrigger(nextTrigger),
                      });
                    }}
                    className="w-full border border-stone-300 rounded-xl p-2.5 text-sm bg-white"
                  >
                    <option value="NEW_LEAD">New CRM / Meta Lead Captured</option>
                    <option value="PAYMENT_COMPLETED">Payment Received (Razorpay)</option>
                    <option value="INSTALLMENT_DUE">Installment EMI Due</option>
                    <option value="WEBINAR_REGISTRATION">Webinar Registration Confirmed</option>
                    <option value="STUDENT_SIGNUP">Student Portal Signup</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Action Type</label>
                  <select
                    value={newWorkflow.actionType}
                    onChange={(e) => setNewWorkflow({ ...newWorkflow, actionType: e.target.value })}
                    className="w-full border border-stone-300 rounded-xl p-2.5 text-sm bg-white"
                  >
                    <option value="SEND_WHATSAPP">Send WhatsApp Template Notification</option>
                    <option value="ASSIGN_LEAD">Auto-Assign to Available Counselor</option>
                    <option value="LOG_CRM_NOTE">Log Internal CRM Timeline Event</option>
                  </select>
                </div>

                {newWorkflow.actionType === "SEND_WHATSAPP" && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">WhatsApp Template Code</label>
                    <select
                      value={useCustomTemplateInput ? "__custom__" : newWorkflow.templateName}
                      onChange={(e) => {
                        if (e.target.value === "__custom__") {
                          setUseCustomTemplateInput(true);
                        } else {
                          setUseCustomTemplateInput(false);
                          setNewWorkflow({ ...newWorkflow, templateName: e.target.value });
                        }
                      }}
                      className="w-full border border-stone-300 rounded-xl p-2.5 text-sm bg-white font-mono"
                    >
                      <option value="hello_world">hello_world (Meta Sandbox Default)</option>
                      {(waTemplatesData?.recommendedBlueprints || []).map((bp: any) => (
                        <option key={bp.key} value={bp.configuredName || bp.recommendedName}>
                          {bp.configuredName || bp.recommendedName}
                          {bp.configuredName ? " — Configured in Render" : " — Blueprint"}
                        </option>
                      ))}
                      {(waTemplatesData?.metaTemplates || [])
                        .filter((t: any) => t.name && t.name !== "hello_world")
                        .map((t: any) => (
                          <option key={`meta-${t.name}`} value={t.name}>
                            {t.name} ({t.status || "Meta"})
                          </option>
                        ))}
                      <option value="__custom__">Enter custom template name...</option>
                    </select>
                    {useCustomTemplateInput && (
                      <input
                        type="text"
                        placeholder="Enter exact Meta template name"
                        value={newWorkflow.templateName}
                        onChange={(e) => setNewWorkflow({ ...newWorkflow, templateName: e.target.value })}
                        className="w-full border border-stone-300 rounded-xl p-2.5 text-sm mt-2 font-mono"
                      />
                    )}
                    <p className="text-[11px] text-stone-400 mt-1">
                      {newWorkflow.triggerType === "NEW_LEAD" && "Recommended: lead_welcome (2 vars) or hello_world"}
                      {newWorkflow.triggerType === "STUDENT_SIGNUP" && "Recommended: student_welcome (1 var) or hello_world"}
                      {newWorkflow.triggerType === "WEBINAR_REGISTRATION" && "Recommended: webinar_confirmed (3 vars) or hello_world"}
                      {newWorkflow.triggerType === "PAYMENT_COMPLETED" && "Recommended: payment_confirmed (3 vars) or hello_world"}
                      {newWorkflow.triggerType === "INSTALLMENT_DUE" && "Recommended: installment_reminder (5 vars) or hello_world"}
                    </p>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 border border-stone-300 rounded-xl text-stone-700 text-sm hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#c4431d] hover:bg-[#a83514] text-white font-medium text-sm rounded-xl shadow-sm"
                  >
                    Save & Activate
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
