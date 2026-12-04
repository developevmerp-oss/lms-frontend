"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
  MessageSquare,
  Bot,
  Target,
  RefreshCw,
  Layers,
  Activity,
  ExternalLink,
} from "lucide-react";
import { API_BASE_URL } from "@/config/api";

interface UsageData {
  days: number;
  since: string;
  grandTotalCostInr: number;
  byIntegration: Record<string, { totalUnits: number; totalCostInr: number; count: number }>;
  recentLogs: any[];
}

interface IntegrationHealth {
  whatsapp: { status: string; apiVersion: string; webhookRoute: string; stats: { delivered: number; pending: number; failed: number } };
  facebook: { status: string; apiVersion: string; pageIdConfigured: boolean };
  instagram: { status: string; apiVersion: string; twoStepPublishing: string };
  meta_lead_ads: { status: string; webhookRoute: string; leadsIngested: number; deduplication: string };
  meta_marketing: { status: string; apiVersion: string; adAccountIdConfigured: boolean; safetyGuard: string };
  google_ads: {
    status: string;
    apiVersion?: string;
    developerTokenConfigured?: boolean;
    oauthConfigured?: boolean;
    customerIdConfigured?: boolean;
    loginCustomerIdConfigured?: boolean;
    missingFields?: string[];
    note: string;
  };
  system_health: { lastSync: string; webhookSecurity: string; failedJobs: number };
}

export default function AdminIntegrationsPage() {
  const { user, token, logout } = useAuth();
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [health, setHealth] = useState<IntegrationHealth | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUsage = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [usageRes, healthRes] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/usage/summary?days=30`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE_URL}/admin/usage/integration-status`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const usageJson = await usageRes.json();
      const healthJson = await healthRes.json();
      if (usageJson.success) setUsage(usageJson.data);
      if (healthJson.success) setHealth(healthJson.data);
    } catch (err) {
      console.error("Failed to load integration & usage data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsage();
  }, [token]);

  const getStatusBadge = (status?: string) => {
    if (status === "Connected" || status === "Operational") {
      return (
        <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          Connected
        </span>
      );
    }
    if (status === "Configuration Required") {
      return (
        <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200">
          Configuration Required
        </span>
      );
    }
    if (status === "Pending Approval") {
      return (
        <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
          Pending Approval
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-stone-100 text-stone-600 border border-stone-200">
        {status || "Not Connected"}
      </span>
    );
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
                <ShieldCheck size={22} />
              </span>
              <h2 className="text-lg sm:text-xl lg:text-2xl font-bold tracking-tight">Integration Settings & Cost Ledger</h2>
            </div>
            <p className="text-stone-500 text-xs sm:text-sm mt-1">
              Live status, credentials health, and 30-day operational expense audit across external APIs.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchUsage}
              className="p-2.5 text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition"
              title="Refresh Ledger"
            >
              <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* System Webhook & Synchronization Health Banner */}
        {health && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white rounded-2xl border border-stone-200 shadow-sm text-sm">
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></span>
              <div>
                <span className="font-bold text-stone-900">System Integration & Telemetry Health</span>
                <span className="text-xs text-stone-500 ml-2">Security: {health.system_health.webhookSecurity}</span>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs text-stone-600">
              <div>
                <span>Failed Queue Jobs: </span>
                <span className={`font-bold ${health.system_health.failedJobs > 0 ? "text-rose-600" : "text-emerald-700"}`}>
                  {health.system_health.failedJobs}
                </span>
              </div>
              <div>
                <span>Last Sync: </span>
                <span className="font-mono text-stone-800">
                  {new Date(health.system_health.lastSync).toLocaleTimeString("en-IN")}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Integration Status Grid (Honest Channel Audit) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* 1. WhatsApp Card */}
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <MessageSquare size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900">Meta WhatsApp Cloud</h3>
                  <p className="text-xs text-stone-500">API {health?.whatsapp?.apiVersion || "v26.0"}</p>
                </div>
              </div>
              {getStatusBadge(health?.whatsapp?.status)}
            </div>

            <div className="space-y-2 text-xs text-stone-600 border-t border-stone-100 pt-3">
              <div className="flex justify-between">
                <span>Webhook Route:</span>
                <span className="font-mono text-stone-800">/api/whatsapp/webhook</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Telemetry:</span>
                <span className="text-stone-800 font-semibold">
                  {health?.whatsapp?.stats?.delivered || 0} Delivered | {health?.whatsapp?.stats?.pending || 0} Queue
                </span>
              </div>
              <div className="flex justify-between">
                <span>Failed Deliveries:</span>
                <span className={`font-semibold ${health?.whatsapp?.stats?.failed ? "text-rose-600" : "text-stone-800"}`}>
                  {health?.whatsapp?.stats?.failed || 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Consent Enforcement:</span>
                <span className="text-emerald-700 font-semibold">STOP / START Handled</span>
              </div>
            </div>
          </div>

          {/* 2. Facebook Page Card */}
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg">
                  f
                </div>
                <div>
                  <h3 className="font-bold text-stone-900">Facebook Page Publishing</h3>
                  <p className="text-xs text-stone-500">Graph API {health?.facebook?.apiVersion || "v26.0"}</p>
                </div>
              </div>
              {getStatusBadge(health?.facebook?.status)}
            </div>

            <div className="space-y-2 text-xs text-stone-600 border-t border-stone-100 pt-3">
              <div className="flex justify-between">
                <span>Page Identification:</span>
                <span className="font-semibold text-stone-800">
                  {health?.facebook?.pageIdConfigured ? "Page ID Present" : "Missing META_PAGE_ID"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Publishing Flow:</span>
                <span className="text-stone-800">Feed & Photo Direct Post</span>
              </div>
              <div className="flex justify-between">
                <span>Token Storage:</span>
                <span className="text-emerald-700 font-semibold">AES-256-GCM Encrypted</span>
              </div>
              <div className="flex justify-between">
                <span>Required Scopes:</span>
                <span className="font-mono text-stone-700">pages_manage_posts</span>
              </div>
            </div>
          </div>

          {/* 3. Instagram Business Card */}
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center font-bold text-lg">
                  IG
                </div>
                <div>
                  <h3 className="font-bold text-stone-900">Instagram Professional</h3>
                  <p className="text-xs text-stone-500">Graph API {health?.instagram?.apiVersion || "v26.0"}</p>
                </div>
              </div>
              {getStatusBadge(health?.instagram?.status)}
            </div>

            <div className="space-y-2 text-xs text-stone-600 border-t border-stone-100 pt-3">
              <div className="flex justify-between">
                <span>Media Publishing:</span>
                <span className="text-emerald-700 font-semibold">Two-Step Container</span>
              </div>
              <div className="flex justify-between">
                <span>Readiness Verification:</span>
                <span className="text-stone-800">Status Polling Active</span>
              </div>
              <div className="flex justify-between">
                <span>Media Requirement:</span>
                <span className="text-stone-800">Public HTTP/HTTPS URL</span>
              </div>
              <div className="flex justify-between">
                <span>Required Scopes:</span>
                <span className="font-mono text-stone-700">instagram_content_publish</span>
              </div>
            </div>
          </div>

          {/* 4. Meta Lead Ads Card */}
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Target size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900">Meta Lead Ads</h3>
                  <p className="text-xs text-stone-500">Webhook & CRM Pipeline</p>
                </div>
              </div>
              {getStatusBadge(health?.meta_lead_ads?.status)}
            </div>

            <div className="space-y-2 text-xs text-stone-600 border-t border-stone-100 pt-3">
              <div className="flex justify-between">
                <span>Webhook Route:</span>
                <span className="font-mono text-stone-800">/api/meta-social/webhook</span>
              </div>
              <div className="flex justify-between">
                <span>Leads Ingested:</span>
                <span className="text-[#c4431d] font-bold">{health?.meta_lead_ads?.leadsIngested || 0} leads</span>
              </div>
              <div className="flex justify-between">
                <span>Duplicate Protection:</span>
                <span className="text-emerald-700 font-semibold">Exact fbLeadgenId</span>
              </div>
              <div className="flex justify-between">
                <span>Phone Normalization:</span>
                <span className="text-stone-800 font-semibold">E.164 (+91 standard)</span>
              </div>
            </div>
          </div>

          {/* 5. Meta Marketing API Card */}
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Activity size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900">Meta Marketing API</h3>
                  <p className="text-xs text-stone-500">API {health?.meta_marketing?.apiVersion || "v26.0"}</p>
                </div>
              </div>
              {getStatusBadge(health?.meta_marketing?.status)}
            </div>

            <div className="space-y-2 text-xs text-stone-600 border-t border-stone-100 pt-3">
              <div className="flex justify-between">
                <span>Ad Account ID:</span>
                <span className="font-semibold text-stone-800">
                  {health?.meta_marketing?.adAccountIdConfigured ? "Configured" : "Missing META_AD_ACCOUNT_ID"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>API Version Lifecycle:</span>
                <span className="text-emerald-700 font-semibold">
                  {health?.meta_marketing?.apiVersion || "v26.0"} (Active)
                </span>
              </div>
              <div className="flex justify-between">
                <span>Draft Safety Guard:</span>
                <span className="text-emerald-700 font-semibold">Zero-Spend Enforced</span>
              </div>
              <div className="flex justify-between">
                <span>Activation Rule:</span>
                <span className="text-stone-800">Manual Admin Review</span>
              </div>
            </div>
          </div>

          {/* 6. Google Ads API Card */}
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center font-bold text-lg">
                  G
                </div>
                <div>
                  <h3 className="font-bold text-stone-900">Google Ads API</h3>
                  <p className="text-xs text-stone-500">Search & Display</p>
                </div>
              </div>
              {getStatusBadge(health?.google_ads?.status)}
            </div>

            <div className="space-y-2 text-xs text-stone-600 border-t border-stone-100 pt-3">
              <div className="flex justify-between">
                <span>Integration State:</span>
                <span className={`font-semibold ${health?.google_ads?.status === "Connected" ? "text-emerald-700" : "text-amber-700"}`}>
                  {health?.google_ads?.status || "Configuration Required"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Developer Token:</span>
                <span className={health?.google_ads?.developerTokenConfigured ? "text-emerald-700 font-semibold" : "text-stone-500"}>
                  {health?.google_ads?.developerTokenConfigured ? "Configured" : "Pending Setup"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>OAuth Refresh Token:</span>
                <span className={health?.google_ads?.oauthConfigured ? "text-emerald-700 font-semibold" : "text-stone-500"}>
                  {health?.google_ads?.oauthConfigured ? "Configured" : "Not Configured"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Customer ID:</span>
                <span className={health?.google_ads?.customerIdConfigured ? "text-emerald-700 font-semibold" : "text-stone-500"}>
                  {health?.google_ads?.customerIdConfigured ? "Configured" : "Not Configured"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Reporting Mode:</span>
                <span className="text-stone-700 italic">
                  {health?.google_ads?.status === "Connected"
                    ? `Live REST API (${health?.google_ads?.apiVersion || "v26"})`
                    : "Draft & Local Hybrid"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Operational Expense Ledger */}
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="font-bold text-lg text-stone-900 flex items-center gap-2">
                <IndianRupee size={20} className="text-[#c4431d]" />
                <span>30-Day Operational Cost Ledger</span>
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Real-time usage costs logged per outbound WhatsApp message, AI prompt tokens, and ad acquisitions.
              </p>
            </div>

            <div className="bg-stone-50 px-4 py-2 rounded-xl border border-stone-200 text-right">
              <div className="text-xs text-stone-500 uppercase font-semibold">Total Cost (Last 30 Days)</div>
              <div className="text-xl font-bold text-stone-900 mt-0.5">
                ₹{usage?.grandTotalCostInr ? usage.grandTotalCostInr.toLocaleString("en-IN") : "0.00"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 p-6 border-b border-stone-100">
            <div className="bg-stone-50 p-4 rounded-xl border border-stone-200">
              <div className="text-xs font-semibold text-stone-500">WhatsApp Messaging</div>
              <div className="text-lg font-bold text-stone-900 mt-1">
                ₹{usage?.byIntegration?.whatsapp?.totalCostInr?.toFixed(2) || "0.00"}
              </div>
              <div className="text-xs text-stone-400 mt-0.5">
                {usage?.byIntegration?.whatsapp?.totalUnits || 0} messages sent
              </div>
            </div>

            <div className="bg-stone-50 p-4 rounded-xl border border-stone-200">
              <div className="text-xs font-semibold text-stone-500">Gemini AI Assistant</div>
              <div className="text-lg font-bold text-stone-900 mt-1">
                ₹{usage?.byIntegration?.gemini_ai?.totalCostInr?.toFixed(2) || "0.00"}
              </div>
              <div className="text-xs text-stone-400 mt-0.5">
                {usage?.byIntegration?.gemini_ai?.totalUnits || 0} prompt tokens
              </div>
            </div>

            <div className="bg-stone-50 p-4 rounded-xl border border-stone-200">
              <div className="text-xs font-semibold text-stone-500">Meta Social Publishing</div>
              <div className="text-lg font-bold text-stone-900 mt-1">
                ₹{usage?.byIntegration?.meta_social?.totalCostInr?.toFixed(2) || "0.00"}
              </div>
              <div className="text-xs text-stone-400 mt-0.5">
                {usage?.byIntegration?.meta_social?.totalUnits || 0} posts & replies
              </div>
            </div>

            <div className="bg-stone-50 p-4 rounded-xl border border-stone-200">
              <div className="text-xs font-semibold text-stone-500">Meta Ads Acquisition</div>
              <div className="text-lg font-bold text-stone-900 mt-1">
                ₹{usage?.byIntegration?.meta_ads?.totalCostInr?.toFixed(2) || "0.00"}
              </div>
              <div className="text-xs text-stone-400 mt-0.5">
                {usage?.byIntegration?.meta_ads?.totalUnits || 0} clicks / leads
              </div>
            </div>

            <div className="bg-stone-50 p-4 rounded-xl border border-stone-200">
              <div className="text-xs font-semibold text-stone-500">Google Ads</div>
              <div className="text-lg font-bold text-stone-900 mt-1">
                ₹{usage?.byIntegration?.google_ads?.totalCostInr?.toFixed(2) || "0.00"}
              </div>
              <div className="text-xs text-stone-400 mt-0.5">
                {usage?.byIntegration?.google_ads?.totalUnits || 0} search clicks
              </div>
            </div>
          </div>

          {/* Recent Ledger Logs */}
          <div className="p-6">
            <h4 className="font-bold text-stone-800 text-sm mb-3">Recent Usage Audit Records</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 text-stone-500 text-xs font-semibold uppercase tracking-wider border-b border-stone-200">
                  <tr>
                    <th className="px-4 py-2.5">Integration</th>
                    <th className="px-4 py-2.5">Event Type</th>
                    <th className="px-4 py-2.5">Units</th>
                    <th className="px-4 py-2.5">Cost (INR)</th>
                    <th className="px-4 py-2.5">Logged At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(!usage?.recentLogs || usage.recentLogs.length === 0) ? (
                    <tr>
                      <td colSpan={5} className="text-center py-6 text-stone-400 text-xs">
                        No usage events recorded in this period.
                      </td>
                    </tr>
                  ) : (
                    usage.recentLogs.map((item: any) => (
                      <tr key={item.id} className="hover:bg-stone-50 text-xs">
                        <td className="px-4 py-3 font-semibold text-stone-900">{item.integrationName}</td>
                        <td className="px-4 py-3 text-stone-600">{item.eventType}</td>
                        <td className="px-4 py-3">{item.unitsUsed}</td>
                        <td className="px-4 py-3 font-semibold">₹{Number(item.costInr).toFixed(2)}</td>
                        <td className="px-4 py-3 text-stone-400">{new Date(item.createdAt).toLocaleString("en-IN")}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
