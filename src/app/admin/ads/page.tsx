"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import {
  Target,
  TrendingUp,
  DollarSign,
  MousePointer,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Plus,
  RefreshCw,
  Layers,
  Sparkles,
} from "lucide-react";
import { API_BASE_URL } from "@/config/api";

interface Campaign {
  id: string;
  platform: "facebook" | "google" | "instagram" | "youtube" | "whatsapp" | "influencer";
  name: string;
  status: string;
  objective: string;
  budgetInr: number;
  spentInr: number;
  impressions: number;
  clicks: number;
  cpcInr: number;
  ctrPercent: number;
  conversions: number;
  costPerConversionInr: number;
  startDate: string;
}

interface AdsData {
  isLiveConnected?: boolean;
  isGoogleLiveConnected?: boolean;
  source?: string;
  metaAdAccountId?: string;
  googleCustomerId?: string;
  diagnostics?: string;
  googleAdsStatus?: "CONNECTED" | "CONFIGURATION_REQUIRED" | "NOT_CONFIGURED";
  googleAdsDiagnostics?: string;
  totalSpentInr: number;
  totalImpressions: number;
  totalClicks: number;
  averageCtrPercent: number;
  averageCpcInr: number;
  totalConversions: number;
  costPerConversionInr: number;
  campaigns: Campaign[];
  platformBreakdown: {
    facebook: { spent: number; impressions: number; clicks: number; conversions: number };
    google: { spent: number; impressions: number; clicks: number; conversions: number };
  };
}

export default function AdminAdsPage() {
  const { user, token, logout } = useAuth();
  const [data, setData] = useState<AdsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [draftForm, setDraftForm] = useState({
    platform: "facebook",
    name: "",
    objective: "OUTCOME_LEADS",
    dailyBudgetInr: 500,
    targetAudience: "Art enthusiasts, DIY decorators in India",
    creativeHeadline: "",
    creativeBody: "",
  });
  const [draftMsg, setDraftMsg] = useState<string | null>(null);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchAdsData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/ads/performance`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      }
    } catch (err) {
      console.error("Failed to load ads data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdsData();
  }, [token]);

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/ads/campaigns/draft`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(draftForm),
      });
      const json = await res.json();
      if (json.success) {
        setDraftMsg(json.message || "Campaign created successfully!");
        if (json.trackingUrl) {
          setGeneratedUrl(json.trackingUrl);
        }
      }
    } catch (err: any) {
      setDraftMsg(`Error: ${err.message}`);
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
                <Target size={22} />
              </span>
              <h2 className="text-lg sm:text-xl lg:text-2xl font-bold tracking-tight">Meta & Google Ads Hub</h2>
            </div>
            <p className="text-stone-500 text-xs sm:text-sm mt-1">
              Multi-channel ad performance, lead conversions, cost-per-acquisition, and safe draft generation.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchAdsData}
              className="p-2.5 text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl transition"
              title="Refresh Analytics"
            >
              <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
            </button>
            <button
              onClick={() => setShowDraftModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#c4431d] hover:bg-[#a83514] text-white font-medium rounded-xl shadow-sm transition"
            >
              <Plus size={18} />
              <span>Propose Ad Draft</span>
            </button>
          </div>
        </div>

        {/* Connection Status & Live API Indicator */}
        {data && (
          <div className="p-4 bg-white rounded-xl border border-stone-200 text-sm space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`w-3 h-3 rounded-full ${
                    data.isLiveConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
                  }`}
                />
                <span className="font-semibold text-stone-900">
                  {data.isLiveConnected
                    ? `Live Meta Marketing API Connected (Account: ${data.metaAdAccountId || "Configured"})`
                    : "Meta Ads: Local Attribution Fallback"}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-md font-mono bg-stone-100 text-stone-600 border border-stone-200">
                  {data.source === "META_AND_GOOGLE_API"
                    ? "Meta + Google Live APIs"
                    : data.source === "META_MARKETING_API"
                    ? "Meta Marketing API v26.0"
                    : data.source === "GOOGLE_ADS_API"
                    ? "Google Ads API v26"
                    : "CRM & Ad Attribution Engine"}
                </span>
              </div>
              {data.diagnostics && (
                <span className="text-xs text-stone-500 italic max-w-lg truncate" title={data.diagnostics}>
                  {data.diagnostics}
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-stone-100">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    data.isGoogleLiveConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
                  }`}
                />
                <span className="text-xs font-semibold text-stone-800">
                  {data.isGoogleLiveConnected
                    ? `Live Google Ads API Connected (Customer ID: ${data.googleCustomerId || "Configured"})`
                    : "Google Ads API: Configuration Required"}
                </span>
              </div>
              {data.googleAdsDiagnostics && (
                <span className="text-xs text-stone-500 italic max-w-xl truncate" title={data.googleAdsDiagnostics}>
                  {data.googleAdsDiagnostics}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Zero-spend safety banner */}
        <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 p-4 rounded-xl text-amber-800 text-sm">
          <AlertTriangle size={20} className="shrink-0 text-amber-600" />
          <p>
            <strong>Zero-Spend Safety Guard Active:</strong> Automated billing or unreviewed ad spend is disabled directly from LMS. All campaign proposals are created as drafts for manual review inside Meta Ads Manager or Google Ads.
          </p>
        </div>

        {/* Top Metric Cards */}
        {data && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between text-stone-500 text-xs font-semibold uppercase tracking-wider">
                <span>Total Ad Spend</span>
                <DollarSign size={16} className="text-[#c4431d]" />
              </div>
              <div className="text-2xl font-bold mt-2">₹{data.totalSpentInr.toLocaleString("en-IN")}</div>
              <div className="text-xs text-stone-400 mt-1">Combined Meta + Google</div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between text-stone-500 text-xs font-semibold uppercase tracking-wider">
                <span>Total Impressions</span>
                <Eye size={16} className="text-blue-600" />
              </div>
              <div className="text-2xl font-bold mt-2">{data.totalImpressions.toLocaleString()}</div>
              <div className="text-xs text-stone-400 mt-1">Avg CTR: {data.averageCtrPercent}%</div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between text-stone-500 text-xs font-semibold uppercase tracking-wider">
                <span>Ad Clicks</span>
                <MousePointer size={16} className="text-emerald-600" />
              </div>
              <div className="text-2xl font-bold mt-2">{data.totalClicks.toLocaleString()}</div>
              <div className="text-xs text-stone-400 mt-1">Avg CPC: ₹{data.averageCpcInr}</div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between text-stone-500 text-xs font-semibold uppercase tracking-wider">
                <span>Total Conversions</span>
                <CheckCircle2 size={16} className="text-purple-600" />
              </div>
              <div className="text-2xl font-bold mt-2 text-purple-700">{data.totalConversions}</div>
              <div className="text-xs text-stone-400 mt-1">CPA: ₹{data.costPerConversionInr}</div>
            </div>
          </div>
        )}

        {/* Platform Breakdown Cards */}
        {data && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center font-bold text-blue-600">
                    f
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-900">Meta Ads (Facebook & IG)</h3>
                    <p className="text-xs text-stone-500">Lead Ads & Pixel Event Tracking</p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${
                    data.isGoogleLiveConnected
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {data.isGoogleLiveConnected ? "Connected" : "Config Required"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-3 border-t border-stone-100 text-center">
                <div>
                  <div className="text-xs text-stone-500">Spent</div>
                  <div className="text-lg font-bold mt-1">₹{data.platformBreakdown.facebook.spent.toLocaleString("en-IN")}</div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">Clicks</div>
                  <div className="text-lg font-bold mt-1">{data.platformBreakdown.facebook.clicks.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">Leads</div>
                  <div className="text-lg font-bold mt-1 text-[#c4431d]">{data.platformBreakdown.facebook.conversions}</div>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center font-bold text-red-600">
                    G
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-900">Google Ads</h3>
                    <p className="text-xs text-stone-500">Search & Display Campaigns</p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${
                    data.isGoogleLiveConnected
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {data.isGoogleLiveConnected ? "Connected" : "Config Required"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-3 border-t border-stone-100 text-center">
                <div>
                  <div className="text-xs text-stone-500">Spent</div>
                  <div className="text-lg font-bold mt-1">₹{data.platformBreakdown.google.spent.toLocaleString("en-IN")}</div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">Clicks</div>
                  <div className="text-lg font-bold mt-1">{data.platformBreakdown.google.clicks.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">Enquiries</div>
                  <div className="text-lg font-bold mt-1 text-[#c4431d]">{data.platformBreakdown.google.conversions}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Campaigns Table */}
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-stone-100 flex items-center justify-between">
            <h3 className="font-bold text-stone-900 flex items-center gap-2">
              <Layers size={18} className="text-[#c4431d]" />
              <span>Active Ad Campaigns</span>
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-stone-500 text-xs font-semibold uppercase tracking-wider border-b border-stone-200">
                <tr>
                  <th className="px-6 py-3.5">Campaign Name</th>
                  <th className="px-6 py-3.5">Platform</th>
                  <th className="px-6 py-3.5">Budget</th>
                  <th className="px-6 py-3.5">Spent</th>
                  <th className="px-6 py-3.5">CTR</th>
                  <th className="px-6 py-3.5">Conversions</th>
                  <th className="px-6 py-3.5">Cost / Conv</th>
                  <th className="px-6 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data?.campaigns && data.campaigns.length > 0 ? (
                  data.campaigns.map((camp) => (
                    <tr key={camp.id} className="hover:bg-stone-50 transition">
                      <td className="px-6 py-4 font-semibold text-stone-900">{camp.name}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${camp.platform === "facebook" ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-700"}`}>
                          {camp.platform === "facebook" ? "Meta" : "Google"}
                        </span>
                      </td>
                      <td className="px-6 py-4">₹{camp.budgetInr.toLocaleString("en-IN")}</td>
                      <td className="px-6 py-4 font-semibold">₹{camp.spentInr.toLocaleString("en-IN")}</td>
                      <td className="px-6 py-4">{camp.ctrPercent}%</td>
                      <td className="px-6 py-4 font-bold text-[#c4431d]">{camp.conversions}</td>
                      <td className="px-6 py-4">₹{camp.costPerConversionInr}</td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {camp.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-stone-400 text-xs">
                      No campaigns found yet on your connected ad account(s). Use &ldquo;Propose Ad Draft&rdquo; to plan a campaign.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal: Propose Ad Draft */}
        {showDraftModal && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-stone-200 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-stone-900 flex items-center gap-2">
                  <Sparkles size={20} className="text-[#c4431d]" />
                  <span>Propose Ad Campaign Draft</span>
                </h3>
                <button onClick={() => setShowDraftModal(false)} className="text-stone-400 hover:text-stone-600">✕</button>
              </div>

              {draftMsg ? (
                <div className="space-y-4">
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-sm">
                    {draftMsg}
                  </div>

                  {generatedUrl && (
                    <div className="bg-stone-50 border border-stone-200 p-4 rounded-xl space-y-2">
                      <div className="text-xs font-bold text-stone-700">Shareable Campaign Tracking URL:</div>
                      <div className="p-2.5 bg-white border border-stone-300 rounded-lg text-xs font-mono text-stone-800 break-all select-all">
                        {generatedUrl}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(generatedUrl);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className="w-full py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-semibold transition"
                      >
                        {copied ? "✓ Copied to Clipboard!" : "Copy Campaign Link"}
                      </button>
                    </div>
                  )}

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDraftModal(false);
                        setDraftMsg(null);
                        setGeneratedUrl(null);
                        setDraftForm({
                          platform: "instagram",
                          name: "",
                          objective: "OUTCOME_LEADS",
                          dailyBudgetInr: 500,
                          targetAudience: "Art enthusiasts, DIY decorators in India",
                          creativeHeadline: "",
                          creativeBody: "",
                        });
                      }}
                      className="px-5 py-2 bg-[#c4431d] text-white rounded-xl text-sm font-semibold hover:bg-[#a83514]"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCreateDraft} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Advertising Platform</label>
                    <select
                      value={draftForm.platform}
                      onChange={(e) => setDraftForm({ ...draftForm, platform: e.target.value })}
                      className="w-full border border-stone-300 rounded-xl p-2.5 text-sm bg-white"
                    >
                      <option value="instagram">Instagram Ads (Reels, Stories, Bio)</option>
                      <option value="facebook">Facebook Lead Ads & Feed</option>
                      <option value="google">Google Ads (Search & Discovery)</option>
                      <option value="youtube">YouTube Video Promotion</option>
                      <option value="whatsapp">WhatsApp Broadcast Campaign</option>
                      <option value="influencer">Influencer / Affiliate Collab</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Campaign Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Resin Ocean Clock Workshop - Lead Gen"
                      value={draftForm.name}
                      onChange={(e) => setDraftForm({ ...draftForm, name: e.target.value })}
                      className="w-full border border-stone-300 rounded-xl p-2.5 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">Daily Budget (₹)</label>
                      <input
                        type="number"
                        min="100"
                        value={draftForm.dailyBudgetInr}
                        onChange={(e) => setDraftForm({ ...draftForm, dailyBudgetInr: Number(e.target.value) })}
                        className="w-full border border-stone-300 rounded-xl p-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">Target Audience</label>
                      <input
                        type="text"
                        value={draftForm.targetAudience}
                        onChange={(e) => setDraftForm({ ...draftForm, targetAudience: e.target.value })}
                        className="w-full border border-stone-300 rounded-xl p-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Ad Headline</label>
                    <input
                      type="text"
                      placeholder="Master Resin Art in 3 Days - Live Online"
                      value={draftForm.creativeHeadline}
                      onChange={(e) => setDraftForm({ ...draftForm, creativeHeadline: e.target.value })}
                      className="w-full border border-stone-300 rounded-xl p-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Ad Body / Caption</label>
                    <textarea
                      rows={3}
                      placeholder="Join master mentor Vrajangna Patel and learn resin casting, ocean waves, geode clocks..."
                      value={draftForm.creativeBody}
                      onChange={(e) => setDraftForm({ ...draftForm, creativeBody: e.target.value })}
                      className="w-full border border-stone-300 rounded-xl p-2.5 text-sm"
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowDraftModal(false)}
                      className="px-4 py-2 border border-stone-300 rounded-xl text-stone-700 text-sm hover:bg-stone-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-[#c4431d] hover:bg-[#a83514] text-white font-medium text-sm rounded-xl shadow-sm"
                    >
                      Save Draft
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
