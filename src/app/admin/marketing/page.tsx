"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import {
  Megaphone,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ExternalLink,
  ShieldCheck,
  Zap,
  Globe,
  Save,
  Power,
  RefreshCw,
  Info,
  Layers,
  Sparkles,
  Loader2,
  Share2,
  Send,
  Image as ImageIcon,
  Key,
  Heart,
  MessageCircle,
  Upload,
  Pencil,
  Trash2,
  Copy,
} from "lucide-react";
import { CardGridSkeleton, AdminTableSkeleton } from "@/components/ui/SkeletonLoader";
import { API_BASE_URL } from "@/config/api";
import { uploadMediaFile, discardUploadedFile } from "@/utils/uploadFile";

interface MetaEventsState {
  pageView: boolean;
  viewContent: boolean;
  lead: boolean;
  registration: boolean;
  contact: boolean;
  booking: boolean;
  checkout: boolean;
  purchase: boolean;
}

interface TrackingSetting {
  id?: string;
  platform: string;
  pixelId: string;
  enabled: boolean;
  trackPageView: boolean;
  trackViewContent: boolean;
  trackLead: boolean;
  trackRegistration: boolean;
  trackContact: boolean;
  trackBooking: boolean;
  trackCheckout: boolean;
  trackPurchase: boolean;
  customData?: any;
}

const EVENT_DEFINITIONS = [
  {
    key: "pageView" as keyof MetaEventsState,
    dbKey: "trackPageView",
    label: "Page View (PageView)",
    description: "Tracks visits across all pages automatically when visitors navigate the site.",
    badge: "Core",
    badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    key: "viewContent" as keyof MetaEventsState,
    dbKey: "trackViewContent",
    label: "View Content (ViewContent)",
    description: "Fires when users explore courses, workshops, and membership tier details.",
    badge: "Browsing",
    badgeColor: "bg-purple-50 text-purple-700 border-purple-200",
  },
  {
    key: "lead" as keyof MetaEventsState,
    dbKey: "trackLead",
    label: "Lead (Lead)",
    description: "Fires when visitors register for free webinars or submit enquiry forms.",
    badge: "Marketing",
    badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
  },
  {
    key: "registration" as keyof MetaEventsState,
    dbKey: "trackRegistration",
    label: "Complete Registration (CompleteRegistration)",
    description: "Fires when a new student signs up and successfully registers an account.",
    badge: "Acquisition",
    badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    key: "booking" as keyof MetaEventsState,
    dbKey: "trackBooking",
    label: "Schedule / Booking (Schedule)",
    description: "Tracks confirmed live masterclass seats and workshop session bookings.",
    badge: "Engagement",
    badgeColor: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  {
    key: "contact" as keyof MetaEventsState,
    dbKey: "trackContact",
    label: "Contact Enquiry (Contact)",
    description: "Tracks contact forms, mentor enquiry modals, and support inquiries.",
    badge: "Support",
    badgeColor: "bg-sky-50 text-sky-700 border-sky-200",
  },
  {
    key: "checkout" as keyof MetaEventsState,
    dbKey: "trackCheckout",
    label: "Initiate Checkout (InitiateCheckout)",
    description: "Fires whenever a student clicks 'Upgrade / Subscribe' and opens the checkout dialog.",
    badge: "Funnel",
    badgeColor: "bg-[#fde5d6] text-[#942008] border-[#f5ded0]",
  },
  {
    key: "purchase" as keyof MetaEventsState,
    dbKey: "trackPurchase",
    label: "Purchase / Conversion (Purchase)",
    description: "CRITICAL: Strictly fires ONLY after verified Razorpay payment success with order value.",
    badge: "High Value",
    badgeColor: "bg-rose-50 text-rose-700 border-rose-200 font-bold",
  },
];

export default function AdminMarketingPage() {
  const { token, user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<"meta" | "social" | "ga4" | "google_ads" | "tiktok">("meta");

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Social media state
  const [socialPages, setSocialPages] = useState<any[]>([]);
  const [selectedPageId, setSelectedPageId] = useState<string>("");
  const [socialTargetPlatform, setSocialTargetPlatform] = useState<"FACEBOOK_PAGE" | "INSTAGRAM_BUSINESS">("FACEBOOK_PAGE");
  const [socialMessage, setSocialMessage] = useState("");
  const [socialImageUrl, setSocialImageUrl] = useState("");
  const [socialLink, setSocialLink] = useState("");
  const [isPublishingSocial, setIsPublishingSocial] = useState(false);
  const [socialPublishSuccess, setSocialPublishSuccess] = useState<string | null>(null);
  const [socialPublishError, setSocialPublishError] = useState<string | null>(null);
  const [socialInsights, setSocialInsights] = useState<any | null>(null);
  const [socialPosts, setSocialPosts] = useState<any[]>([]);
  const [socialFeedMeta, setSocialFeedMeta] = useState<{
    facebookCount: number;
    instagramCount: number;
    errors?: { facebook?: string; instagram?: string };
  }>({ facebookCount: 0, instagramCount: 0 });
  const [socialFeedFilter, setSocialFeedFilter] = useState<"all" | "facebook" | "instagram">("all");
  const [socialFeedEvents, setSocialFeedEvents] = useState<any[]>([]);
  const [activeCommentPost, setActiveCommentPost] = useState<any | null>(null);
  const [postComments, setPostComments] = useState<any[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [replyingToCommentId, setReplyingToCommentId] = useState<string | null>(null);
  const [commentReplyText, setCommentReplyText] = useState("");
  const [newPostCommentText, setNewPostCommentText] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [replyFeedback, setReplyFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isUploadingSocialMedia, setIsUploadingSocialMedia] = useState(false);
  const [socialUploadError, setSocialUploadError] = useState<string | null>(null);
  const [uploadedSocialUrl, setUploadedSocialUrl] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<any | null>(null);
  const [editPostMode, setEditPostMode] = useState<"caption" | "republish">("caption");
  const [editPostMessage, setEditPostMessage] = useState("");
  const [editPostMediaUrl, setEditPostMediaUrl] = useState("");
  const [editPostLink, setEditPostLink] = useState("");
  const [editDeletePrevious, setEditDeletePrevious] = useState(true);
  const [isUploadingEditMedia, setIsUploadingEditMedia] = useState(false);
  const [editUploadedMediaUrl, setEditUploadedMediaUrl] = useState<string | null>(null);
  const [editModalError, setEditModalError] = useState<string | null>(null);
  const [isSavingPostEdit, setIsSavingPostEdit] = useState(false);
  const [isTogglingComments, setIsTogglingComments] = useState(false);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);
  const [testTokenInput, setTestTokenInput] = useState("");
  const [isTestingToken, setIsTestingToken] = useState(false);
  const [tokenTestResult, setTokenTestResult] = useState<any | null>(null);

  // Preflight state
  const [preflightData, setPreflightData] = useState<any | null>(null);
  const [isPreflightLoading, setIsPreflightLoading] = useState(false);
  const [showPreflightModal, setShowPreflightModal] = useState(false);

  // Meta Pixel form state
  const [settingId, setSettingId] = useState<string | null>(null);
  const [pixelId, setPixelId] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [events, setEvents] = useState<MetaEventsState>({
    pageView: true,
    viewContent: true,
    lead: true,
    registration: true,
    contact: true,
    booking: true,
    checkout: true,
    purchase: true,
  });

  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 4000);
  };

  const showError = (msg: string) => {
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(""), 4500);
  };

  const fetchSocialData = async (overridePageId?: unknown) => {
    if (!token) return;
    setSocialLoading(true);
    try {
      const effectivePageId = typeof overridePageId === "string" ? overridePageId : selectedPageId;
      const targetPageQuery = effectivePageId ? `pageId=${encodeURIComponent(effectivePageId)}` : "";
      const qJoin = targetPageQuery ? `?${targetPageQuery}` : "";
      const postsQuery = targetPageQuery ? `?limit=24&${targetPageQuery}` : "?limit=24";
      const [pagesRes, insightsRes, postsRes, eventsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/meta-social/pages`, { headers, cache: "no-store" }),
        fetch(`${API_BASE_URL}/meta-social/insights${qJoin}`, { headers, cache: "no-store" }),
        fetch(`${API_BASE_URL}/meta-social/posts${postsQuery}`, { headers, cache: "no-store" }),
        fetch(`${API_BASE_URL}/meta-social/feed-events?limit=15`, { headers, cache: "no-store" }),
      ]);
      const pagesJson = await pagesRes.json();
      const insightsJson = await insightsRes.json();
      const postsJson = await postsRes.json();
      const eventsJson = await eventsRes.json();
      if (pagesJson.success && Array.isArray(pagesJson.data)) {
        setSocialPages(pagesJson.data);
        if (pagesJson.data.length > 0 && !selectedPageId) {
          setSelectedPageId(pagesJson.data[0].id);
        }
      }
      if (insightsJson.success && insightsJson.data) {
        setSocialInsights(insightsJson.data);
      }
      if (postsJson.success && postsJson.data) {
        setSocialPosts(Array.isArray(postsJson.data.posts) ? postsJson.data.posts : []);
        setSocialFeedMeta({
          facebookCount: postsJson.data.facebookCount || 0,
          instagramCount: postsJson.data.instagramCount || 0,
          errors: postsJson.data.errors || {},
        });
      }
      if (eventsJson.success && Array.isArray(eventsJson.data)) {
        setSocialFeedEvents(eventsJson.data);
      }
    } catch (err: any) {
      console.error("Error loading social media data:", err);
    } finally {
      setSocialLoading(false);
    }
  };

  const loadPostComments = async (post: any) => {
    if (!token || !post) return;
    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const pageQuery = selectedPageId ? `&pageId=${encodeURIComponent(selectedPageId)}` : "";
      const res = await fetch(
        `${API_BASE_URL}/meta-social/comments?platform=${encodeURIComponent(post.platform)}&postId=${encodeURIComponent(post.id)}${pageQuery}`,
        { headers, cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setPostComments(Array.isArray(data.comments) ? data.comments : []);
      } else {
        setPostComments([]);
        setCommentsError(data.message || "Failed to load comments.");
      }
    } catch (err: any) {
      setCommentsError(err?.message || "Network error loading comments.");
    } finally {
      setCommentsLoading(false);
    }
  };

  const openCommentsModal = (post: any) => {
    setActiveCommentPost(post);
    setPostComments([]);
    setCommentsError(null);
    setReplyingToCommentId(null);
    setCommentReplyText("");
    setNewPostCommentText("");
    setReplyFeedback(null);
    loadPostComments(post);
  };

  const handleSubmitCommentReply = async (targetId: string, mode: "comment" | "post", text: string) => {
    if (!token || !activeCommentPost || !text.trim()) return;
    setReplySubmitting(true);
    setReplyFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/meta-social/comments/reply`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          platform: activeCommentPost.platform,
          targetId,
          mode,
          message: text.trim(),
          pageId: selectedPageId || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setReplyFeedback({ type: "success", text: data.message || "Reply posted!" });
        if (mode === "comment") {
          setReplyingToCommentId(null);
          setCommentReplyText("");
        } else {
          setNewPostCommentText("");
        }
        await loadPostComments(activeCommentPost);
        fetchSocialData();
      } else {
        setReplyFeedback({ type: "error", text: data.message || data.error || "Failed to post reply." });
      }
    } catch (err: any) {
      setReplyFeedback({ type: "error", text: err?.message || "Network error posting reply." });
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleSocialFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setIsUploadingSocialMedia(true);
    setSocialUploadError(null);
    try {
      const previousUploaded = uploadedSocialUrl;
      const { url } = await uploadMediaFile(file, token);
      if (previousUploaded && previousUploaded !== url) {
        discardUploadedFile(previousUploaded, token);
      }
      setSocialImageUrl(url);
      setUploadedSocialUrl(url);
    } catch (err: any) {
      setSocialUploadError(err?.message || "Failed to upload media file.");
    } finally {
      setIsUploadingSocialMedia(false);
      e.target.value = "";
    }
  };

  const handleClearSocialMedia = () => {
    if (uploadedSocialUrl && uploadedSocialUrl === socialImageUrl) {
      discardUploadedFile(uploadedSocialUrl, token);
    }
    setSocialImageUrl("");
    setUploadedSocialUrl(null);
    setSocialUploadError(null);
  };

  const openEditPostModal = (post: any) => {
    setEditingPost(post);
    setEditPostMode(post.platform === "facebook" ? "caption" : "republish");
    setEditPostMessage(post.message || "");
    setEditPostMediaUrl(post.mediaUrl || post.imageUrl || "");
    setEditPostLink("");
    setEditDeletePrevious(true);
    setEditUploadedMediaUrl(null);
    setEditModalError(null);
  };

  const closeEditPostModal = () => {
    if (editUploadedMediaUrl && editUploadedMediaUrl === editPostMediaUrl && token) {
      discardUploadedFile(editUploadedMediaUrl, token);
    }
    setEditingPost(null);
    setEditUploadedMediaUrl(null);
    setEditModalError(null);
  };

  const handleEditMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setIsUploadingEditMedia(true);
    setEditModalError(null);
    try {
      const previousTemp = editUploadedMediaUrl;
      const { url } = await uploadMediaFile(file, token);
      if (previousTemp && previousTemp !== url) {
        discardUploadedFile(previousTemp, token);
      }
      setEditPostMediaUrl(url);
      setEditUploadedMediaUrl(url);
    } catch (err: any) {
      setEditModalError(err?.message || "Failed to upload replacement media file.");
    } finally {
      setIsUploadingEditMedia(false);
      e.target.value = "";
    }
  };

  const handleClearEditMedia = () => {
    if (editUploadedMediaUrl && editUploadedMediaUrl === editPostMediaUrl && token) {
      discardUploadedFile(editUploadedMediaUrl, token);
    }
    setEditPostMediaUrl("");
    setEditUploadedMediaUrl(null);
  };

  const handleToggleInstagramComments = async (commentEnabled: boolean) => {
    if (!token || !editingPost || editingPost.platform !== "instagram") return;
    setIsTogglingComments(true);
    setEditModalError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/meta-social/posts/${encodeURIComponent(editingPost.id)}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          platform: "instagram",
          mode: "comment_toggle",
          commentEnabled,
          pageId: selectedPageId || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showSuccess(data.message || "Instagram comment setting updated!");
      } else {
        setEditModalError(data.message || "Failed to update Instagram comment setting.");
      }
    } catch (err: any) {
      setEditModalError(err?.message || "Network error updating comment setting.");
    } finally {
      setIsTogglingComments(false);
    }
  };

  const handleSavePostEdit = async () => {
    if (!token || !editingPost || !editPostMessage.trim()) return;
    if (editPostMode === "republish" && editingPost.platform === "instagram" && !editPostMediaUrl.trim()) {
      setEditModalError("Instagram requires an image or video URL to publish the updated post.");
      return;
    }

    setIsSavingPostEdit(true);
    setEditModalError(null);
    try {
      const payload: any = {
        platform: editingPost.platform,
        mode: editPostMode,
        message: editPostMessage.trim(),
        pageId: selectedPageId || undefined,
      };
      if (editPostMode === "republish") {
        payload.imageUrl = editPostMediaUrl.trim() || undefined;
        payload.link = editingPost.platform === "facebook" ? editPostLink.trim() || undefined : undefined;
        payload.deletePrevious = editDeletePrevious;
      }

      const res = await fetch(`${API_BASE_URL}/meta-social/posts/${encodeURIComponent(editingPost.id)}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (editPostMode === "caption") {
          setSocialPosts((prev) =>
            prev.map((p) => (p.id === editingPost.id ? { ...p, message: editPostMessage.trim() } : p))
          );
        } else {
          const newId = data.newPostId || `temp-${Date.now()}`;
          const newItem = {
            ...editingPost,
            id: newId,
            message: editPostMessage.trim(),
            imageUrl: editPostMediaUrl.trim() || null,
            mediaUrl: editPostMediaUrl.trim() || null,
            permalink: data.permalink || null,
            createdAt: new Date().toISOString(),
            likesCount: 0,
            commentsCount: 0,
            sharesCount: 0,
          };
          setSocialPosts((prev) => {
            const filtered = data.previousDeleted ? prev.filter((p) => p.id !== editingPost.id) : prev;
            return [newItem, ...filtered.filter((p) => p.id !== newId)];
          });
          setTimeout(() => fetchSocialData(), 3500);
        }

        setEditUploadedMediaUrl(null);
        setEditingPost(null);
        if (editPostMode === "republish" && data.previousDeleted === false && data.deleteWarning) {
          showError(data.message || `Updated post published, but Meta did not delete the previous post: ${data.deleteWarning}`);
        } else {
          showSuccess(data.message || "Post updated successfully!");
        }
        if (editPostMode === "caption") {
          fetchSocialData();
        }
      } else {
        setEditModalError(data.message || "Failed to update post.");
      }
    } catch (err: any) {
      setEditModalError(err?.message || "Network error updating post.");
    } finally {
      setIsSavingPostEdit(false);
    }
  };

  const handleDeleteSocialPost = async (post: any) => {
    if (!token || !post) return;
    const isIg = post.platform === "instagram";
    const confirmMsg = isIg
      ? "Delete this post permanently from your Instagram Business Account?"
      : "Delete this post permanently from your Facebook Page?";
    if (!window.confirm(confirmMsg)) return;

    setDeletingPostId(post.id);
    try {
      const pageQuery = selectedPageId ? `&pageId=${encodeURIComponent(selectedPageId)}` : "";
      const res = await fetch(
        `${API_BASE_URL}/meta-social/posts/${encodeURIComponent(post.id)}?platform=${encodeURIComponent(post.platform)}${pageQuery}`,
        { method: "DELETE", headers }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setSocialPosts((prev) => prev.filter((p) => p.id !== post.id));
        setSocialFeedMeta((prev) => ({
          ...prev,
          facebookCount: !isIg ? Math.max(0, prev.facebookCount - 1) : prev.facebookCount,
          instagramCount: isIg ? Math.max(0, prev.instagramCount - 1) : prev.instagramCount,
        }));
        showSuccess(data.message || `${isIg ? "Instagram" : "Facebook"} post deleted.`);
      } else {
        showError(data.message || "Failed to delete post.");
      }
    } catch (err: any) {
      showError(err?.message || "Network error deleting post.");
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleCopyPostToComposer = (post: any) => {
    setSocialTargetPlatform(post.platform === "instagram" ? "INSTAGRAM_BUSINESS" : "FACEBOOK_PAGE");
    setSocialMessage(post.message || "");
    setSocialImageUrl(post.mediaUrl || post.imageUrl || "");
    setUploadedSocialUrl(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
    showSuccess("Loaded post caption and media into composer.");
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !socialMessage.trim()) return;
    setIsPublishingSocial(true);
    setSocialPublishSuccess(null);
    setSocialPublishError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/meta-social/publish-post`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          targetPlatform: socialTargetPlatform,
          pageId: selectedPageId || undefined,
          message: socialMessage.trim(),
          imageUrl: socialImageUrl.trim() || undefined,
          link: socialLink.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        const publishedText = socialMessage.trim();
        const publishedImg = socialImageUrl.trim();
        const platform = socialTargetPlatform === "INSTAGRAM_BUSINESS" ? "instagram" : "facebook";
        setSocialPublishSuccess(data.message || "Post published successfully!");
        setSocialMessage("");
        setSocialImageUrl("");
        setUploadedSocialUrl(null);
        setSocialLink("");
        if (data.postId) {
          setSocialPosts((prev) => [
            {
              id: data.postId,
              platform,
              message: publishedText,
              imageUrl: publishedImg || null,
              permalink: data.permalink || null,
              createdAt: new Date().toISOString(),
              likesCount: 0,
              commentsCount: 0,
              sharesCount: 0,
              mediaType: publishedImg ? "IMAGE" : "TEXT",
            },
            ...prev.filter((p) => p.id !== data.postId),
          ]);
          setSocialFeedMeta((prev) => ({
            ...prev,
            facebookCount: platform === "facebook" ? prev.facebookCount + 1 : prev.facebookCount,
            instagramCount: platform === "instagram" ? prev.instagramCount + 1 : prev.instagramCount,
          }));
        }
        // Meta Graph API takes a few seconds to index freshly published media on /{id}/media
        setTimeout(() => {
          fetchSocialData();
        }, 4000);
      } else {
        setSocialPublishError(data.message || data.error || "Failed to publish post.");
      }
    } catch (err: any) {
      setSocialPublishError(err?.message || "Network error while publishing post.");
    } finally {
      setIsPublishingSocial(false);
    }
  };

  const handleTestToken = async () => {
    if (!token) return;
    setIsTestingToken(true);
    setTokenTestResult(null);
    try {
      const res = await fetch(`${API_BASE_URL}/meta-social/test-connection`, {
        method: "POST",
        headers,
        body: JSON.stringify({ token: testTokenInput.trim() || undefined }),
      });
      const data = await res.json();
      setTokenTestResult(data);
    } catch (err: any) {
      setTokenTestResult({ success: false, valid: false, error: err?.message });
    } finally {
      setIsTestingToken(false);
    }
  };

  const handleRunPreflight = async () => {
    if (!token) return;
    setIsPreflightLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/meta-social/preflight`, { headers });
      const data = await res.json();
      if (data.success) {
        setPreflightData(data);
        setShowPreflightModal(true);
      } else {
        showError(data.message || "Preflight failed.");
      }
    } catch (err: any) {
      showError(err?.message || "Failed to execute preflight.");
    } finally {
      setIsPreflightLoading(false);
    }
  };

  const fetchSettings = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/marketing-tracking`, { headers });
      const json = await res.json();
      const list = Array.isArray(json.data)
        ? json.data
        : (Array.isArray(json.settings) ? json.settings : (json.meta ? [json.meta] : []));
      const metaSetting = list.find((s: TrackingSetting) => s.platform?.toUpperCase() === "META") || json.meta;
      if (metaSetting) {
        setSettingId(metaSetting.id || null);
        setPixelId(metaSetting.pixelId || "");
        setEnabled(Boolean(metaSetting.enabled));
        setEvents({
          pageView: metaSetting.trackPageView !== false,
          viewContent: metaSetting.trackViewContent !== false,
          lead: metaSetting.trackLead !== false,
          registration: metaSetting.trackRegistration !== false,
          contact: metaSetting.trackContact !== false,
          booking: metaSetting.trackBooking !== false,
          checkout: metaSetting.trackCheckout !== false,
          purchase: metaSetting.trackPurchase !== false,
        });
      }
    } catch (err: any) {
      console.error("Error loading marketing tracking settings:", err);
      showError("Failed to fetch marketing tracking settings.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchSettings();
    }
  }, [token]);

  useEffect(() => {
    if (token && activeTab === "social") {
      fetchSocialData();
    }
  }, [token, activeTab]);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    try {
      const cleanPixelId = pixelId.trim();

      const payload = {
        platform: "META",
        pixelId: cleanPixelId,
        enabled: enabled,
        trackPageView: events.pageView,
        trackViewContent: events.viewContent,
        trackLead: events.lead,
        trackRegistration: events.registration,
        trackContact: events.contact,
        trackBooking: events.booking,
        trackCheckout: events.checkout,
        trackPurchase: events.purchase,
        events: {
          pageView: events.pageView,
          viewContent: events.viewContent,
          lead: events.lead,
          registration: events.registration,
          contact: events.contact,
          booking: events.booking,
          checkout: events.checkout,
          purchase: events.purchase,
        },
      };

      const res = await fetch(`${API_BASE_URL}/admin/marketing-tracking`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        showSuccess("Meta Pixel marketing configuration saved successfully!");
        const savedRecord = data.data || data.setting;
        if (savedRecord && savedRecord.id) {
          setSettingId(savedRecord.id);
        }
      } else {
        showError(data.message || "Failed to save settings.");
      }
    } catch (err: any) {
      console.error(err);
      showError("Network error while saving settings.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleEvent = (key: keyof MetaEventsState) => {
    setEvents((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleTestPixel = () => {
    if (!pixelId.trim()) {
      showError("Please enter a Meta Pixel ID first to test.");
      return;
    }
    if (typeof window !== "undefined" && typeof window.fbq === "function") {
      try {
        window.fbq("trackCustom", "AdminPixelTest", {
          timestamp: new Date().toISOString(),
          admin_user: user?.name || "Admin",
        });
        showSuccess("Test event 'AdminPixelTest' dispatched to Meta Pixel! Check Meta Events Manager or Meta Pixel Helper.");
      } catch (err) {
        showSuccess("Pixel test triggered.");
      }
    } else {
      showSuccess(
        "Settings ready! Once you click Save, Meta Pixel will automatically track visitors on your live domain."
      );
    }
  };

  const isNumericOnly = /^\d+$/.test(pixelId.trim());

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

      <main className="w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/* Actions Bar - Left Aligned */}
        <div className="flex flex-wrap items-center justify-start gap-2 mb-6">
          <button
            onClick={() => fetchSettings()}
            disabled={isLoading}
            className="px-3.5 py-2 text-xs font-bold text-stone-600 bg-white border border-[#ecdccb] rounded-xl hover:bg-stone-100 transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            onClick={() => handleSave()}
            disabled={isSaving || isLoading}
            className="px-5 py-2 text-sm font-bold text-white bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 active:scale-95 rounded-xl transition-all shadow-md shadow-[#c4431d]/25 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {isSaving ? "Saving..." : "Save Settings"}
          </button>
        </div>

        {/* Notifications */}
        {successMsg && (
          <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3 text-emerald-800 text-sm font-bold shadow-sm animate-fade-in">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-3 text-rose-800 text-sm font-bold shadow-sm animate-fade-in">
            <AlertCircle size={18} className="text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-6">
            <CardGridSkeleton count={2} />
            <AdminTableSkeleton rows={4} cols={4} />
          </div>
        ) : (
          <>
          {/* Platform Selection Tabs */}
        <div className="flex gap-2 p-1.5 bg-white border border-[#ecdccb] rounded-2xl mb-8 shadow-sm overflow-x-auto">
          <button
            onClick={() => setActiveTab("meta")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === "meta"
                ? "bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white shadow-xs"
                : "text-stone-600 hover:text-stone-900 hover:bg-[#fcfaf7]"
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
            Meta / Facebook Pixel
            {enabled && pixelId && (
              <span className="ml-1.5 px-2 py-0.5 text-xs font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 rounded-full">
                Active
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("social")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === "social"
                ? "bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white shadow-xs"
                : "text-stone-600 hover:text-stone-900 hover:bg-[#fcfaf7]"
            }`}
          >
            <Share2 size={16} className={activeTab === "social" ? "text-white" : "text-[#c4431d]"} />
            Social Media & Instagram
            {socialPages.length > 0 && (
              <span className="ml-1.5 px-2 py-0.5 text-xs font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 rounded-full">
                {socialPages.length} Pages
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("ga4")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === "ga4"
                ? "bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white shadow-xs"
                : "text-stone-400 hover:text-stone-600 hover:bg-[#fcfaf7]"
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
            Google Analytics 4
            <span className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider bg-stone-100 text-stone-500 rounded-full border border-[#ecdccb]">
              Soon
            </span>
          </button>

          <button
            onClick={() => setActiveTab("google_ads")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === "google_ads"
                ? "bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white shadow-xs"
                : "text-stone-400 hover:text-stone-600 hover:bg-[#fcfaf7]"
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            Google Ads Conversion
            <span className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider bg-stone-100 text-stone-500 rounded-full border border-[#ecdccb]">
              Soon
            </span>
          </button>

          <button
            onClick={() => setActiveTab("tiktok")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === "tiktok"
                ? "bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white shadow-xs"
                : "text-stone-400 hover:text-stone-600 hover:bg-[#fcfaf7]"
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
            TikTok Pixel
            <span className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider bg-stone-100 text-stone-500 rounded-full border border-[#ecdccb]">
              Soon
            </span>
          </button>
        </div>

        {activeTab === "social" ? (
          <div className="space-y-8 animate-fade-in">
            {/* Social Header Banner */}
            <div className="bg-white rounded-3xl border border-[#ecdccb] p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200/80">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#942008] via-[#c4431d] to-[#ea580c] text-white flex items-center justify-center shrink-0 shadow-md">
                    <Share2 size={24} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-stone-900">Meta Social Media & Instagram Publishing</h2>
                    <p className="text-sm text-stone-500 mt-0.5">
                      Publish posts directly to connected Facebook Pages & Instagram Business accounts via Graph API v27.0.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRunPreflight}
                    disabled={isPreflightLoading}
                    className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#942008] to-[#c4431d] hover:opacity-95 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <ShieldCheck size={14} className={isPreflightLoading ? "animate-spin" : ""} />
                    {isPreflightLoading ? "Auditing..." : "Safe Preflight Audit"}
                  </button>
                  <button
                    type="button"
                    onClick={fetchSocialData}
                    disabled={socialLoading}
                    className="px-4 py-2 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={13} className={socialLoading ? "animate-spin" : ""} />
                    Refresh Accounts
                  </button>
                </div>
              </div>

              {/* Connected Accounts Status */}
              <div className="mt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-3">
                  Discovered Pages & Instagram Business Accounts
                </h3>
                {socialPages.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-start gap-3">
                    <AlertCircle size={20} className="shrink-0 text-amber-600 mt-0.5" />
                    <div>
                      <p className="font-semibold">No Meta Pages connected yet</p>
                      <p className="text-xs text-amber-700 mt-1">
                        Configure <code className="font-mono bg-white/70 px-1 py-0.5 rounded">META_SYSTEM_USER_TOKEN</code> or{" "}
                        <code className="font-mono bg-white/70 px-1 py-0.5 rounded">META_PAGE_ACCESS_TOKEN</code> in your environment, or test your token below.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {socialPages.map((page: any) => (
                      <div
                        key={page.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setSelectedPageId(page.id);
                          fetchSocialData(page.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedPageId(page.id);
                            fetchSocialData(page.id);
                          }
                        }}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                          selectedPageId === page.id
                            ? "bg-[#faf6f0] border-[#c4431d] shadow-sm"
                            : "bg-stone-50 border-stone-200 hover:border-stone-300"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="font-bold text-stone-900">{page.name}</div>
                          <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Connected
                          </span>
                        </div>
                        <div className="text-xs text-stone-500 mt-1 font-mono">Page ID: {page.id}</div>
                        {page.instagram_business_account && (
                          <div className="mt-2 pt-2 border-t border-stone-200/60 flex items-center gap-2 text-xs text-pink-700">
                            <span className="font-semibold">Linked Instagram:</span>
                            <span className="font-mono">@{page.instagram_business_account.username || page.instagram_business_account.id}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Social Post Composer */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 bg-white rounded-3xl border border-[#ecdccb] p-6 sm:p-8 shadow-sm">
                <h3 className="text-lg font-bold text-stone-900 mb-4 flex items-center gap-2">
                  <Send size={18} className="text-[#c4431d]" />
                  <span>Publish New Social Media Post</span>
                </h3>

                {socialPublishSuccess && (
                  <div className="mb-4 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-sm font-semibold flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                    <span>{socialPublishSuccess}</span>
                  </div>
                )}

                {socialPublishError && (
                  <div className="mb-4 p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-sm font-semibold flex items-center gap-2">
                    <AlertCircle size={16} className="text-rose-600 shrink-0" />
                    <span>{socialPublishError}</span>
                  </div>
                )}

                <form onSubmit={handlePublishPost} className="space-y-5">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                      Target Social Platform
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSocialTargetPlatform("FACEBOOK_PAGE")}
                        className={`p-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                          socialTargetPlatform === "FACEBOOK_PAGE"
                            ? "bg-blue-50 border-blue-500 text-blue-700 shadow-sm"
                            : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
                        }`}
                      >
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                        Facebook Page Post
                      </button>

                      <button
                        type="button"
                        onClick={() => setSocialTargetPlatform("INSTAGRAM_BUSINESS")}
                        className={`p-3 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                          socialTargetPlatform === "INSTAGRAM_BUSINESS"
                            ? "bg-pink-50 border-pink-500 text-pink-700 shadow-sm"
                            : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
                        }`}
                      >
                        <span className="w-2.5 h-2.5 rounded-full bg-pink-600"></span>
                        Instagram Business Media
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                      Post Message / Caption *
                    </label>
                    <textarea
                      rows={4}
                      value={socialMessage}
                      onChange={(e) => setSocialMessage(e.target.value)}
                      placeholder="Announce masterclass, share student artwork, or post workshop updates..."
                      className="w-full p-4 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-[#c4431d] text-sm text-stone-900"
                      required
                    />
                    <div className="text-right text-xs text-stone-400 mt-1">
                      {socialMessage.length} characters
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                        Image / Video Media{" "}
                        {socialTargetPlatform === "INSTAGRAM_BUSINESS" && (
                          <span className="text-rose-600">* (Required for Instagram)</span>
                        )}
                      </label>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold transition cursor-pointer self-start sm:self-auto">
                        {isUploadingSocialMedia ? (
                          <Loader2 size={13} className="animate-spin text-[#c4431d]" />
                        ) : (
                          <Upload size={13} className="text-[#c4431d]" />
                        )}
                        <span>{isUploadingSocialMedia ? "Uploading..." : "Upload Image / Video"}</span>
                        <input
                          type="file"
                          accept="image/*,video/mp4,video/quicktime,video/webm"
                          onChange={handleSocialFileUpload}
                          disabled={isUploadingSocialMedia}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={socialImageUrl}
                        onChange={(e) => {
                          setSocialImageUrl(e.target.value);
                          if (!e.target.value) setUploadedSocialUrl(null);
                        }}
                        placeholder="Upload a file above OR paste https://... image/video URL"
                        className="flex-1 p-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-[#c4431d] text-sm text-stone-900"
                        required={socialTargetPlatform === "INSTAGRAM_BUSINESS"}
                      />
                      {socialImageUrl && (
                        <button
                          type="button"
                          onClick={handleClearSocialMedia}
                          className="px-3 py-2 rounded-xl border border-stone-200 hover:bg-rose-50 hover:text-rose-700 text-xs font-bold text-stone-600 transition cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    {socialUploadError && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                        {socialUploadError}
                      </div>
                    )}

                    {socialImageUrl && (
                      <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 flex items-center gap-3">
                        {/\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(socialImageUrl) || /\/video\/upload\//i.test(socialImageUrl) ? (
                          <video src={socialImageUrl} controls className="h-24 w-36 rounded-xl object-cover bg-black" />
                        ) : (
                          <img
                            src={socialImageUrl}
                            alt="Media preview"
                            className="h-24 w-24 rounded-xl object-cover border border-stone-200 bg-white"
                          />
                        )}
                        <div className="min-w-0 flex-1 text-xs">
                          <div className="font-bold text-stone-800">Media Attached</div>
                          <div className="text-stone-500 truncate font-mono mt-0.5">{socialImageUrl}</div>
                          {socialTargetPlatform === "INSTAGRAM_BUSINESS" && (
                            <div className="text-emerald-700 mt-1 font-medium">
                              Cloudinary uploads auto-convert to Instagram-ready format.
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                      Link / Website URL (Optional)
                    </label>
                    <input
                      type="url"
                      value={socialLink}
                      onChange={(e) => setSocialLink(e.target.value)}
                      placeholder="https://www.ravishingarthub.com/courses"
                      className="w-full p-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-[#c4431d] text-sm text-stone-900"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isPublishingSocial || !socialMessage.trim()}
                      className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white font-bold text-sm shadow-md shadow-[#c4431d]/25 flex items-center justify-center gap-2 disabled:opacity-50 transition cursor-pointer"
                    >
                      {isPublishingSocial ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                      {isPublishingSocial ? "Publishing to Meta..." : "Publish Post Live"}
                    </button>
                  </div>
                </form>
              </div>

              {/* Social Insights & Token Inspector */}
              <div className="space-y-6">
                {/* Insights Card */}
                <div className="bg-white rounded-3xl border border-[#ecdccb] p-6 shadow-sm">
                  <h3 className="font-bold text-stone-900 mb-4 flex items-center gap-2">
                    <Sparkles size={18} className="text-amber-500" />
                    <span>Audience & Engagement Insights</span>
                  </h3>

                  {socialInsights?.page || socialInsights?.instagram ? (
                    <div className="space-y-4">
                      {socialInsights.page && (
                        <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                          <div className="text-xs text-stone-500">Facebook Page Audience</div>
                          <div className="text-lg font-bold text-stone-900 mt-1">
                            {(
                              socialInsights.page.followers ??
                              socialInsights.page.followers_count ??
                              socialInsights.page.fans ??
                              socialInsights.page.fan_count
                            )?.toLocaleString?.() || "Active"}
                          </div>
                          <div className="text-xs text-stone-400">Total Followers</div>
                        </div>
                      )}
                      {socialInsights.instagram && (
                        <div className="p-3 bg-pink-50 rounded-xl border border-pink-200">
                          <div className="text-xs text-pink-700 font-semibold">Instagram Followers</div>
                          <div className="text-lg font-bold text-pink-900 mt-1">
                            {(
                              socialInsights.instagram.followers ??
                              socialInsights.instagram.followers_count ??
                              0
                            ).toLocaleString()}
                          </div>
                          <div className="text-xs text-pink-600 mt-0.5">
                            {socialInsights.instagram.mediaCount ?? socialInsights.instagram.media_count ?? 0} media posts published
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-stone-500">
                      Live insights display audience counts and post engagement when Page tokens are configured.
                    </p>
                  )}
                </div>

                {/* Token Health Tester */}
                <div className="bg-white rounded-3xl border border-[#ecdccb] p-6 shadow-sm">
                  <h3 className="font-bold text-stone-900 mb-2 flex items-center gap-2">
                    <Key size={18} className="text-[#c4431d]" />
                    <span>Meta Token Health Tester</span>
                  </h3>
                  <p className="text-xs text-stone-500 mb-3">
                    Verify validity, scopes, and expiration for any Meta Access Token.
                  </p>

                  <div className="space-y-3">
                    <input
                      type="password"
                      value={testTokenInput}
                      onChange={(e) => setTestTokenInput(e.target.value)}
                      placeholder="Paste token or leave empty to test env token..."
                      className="w-full p-2.5 rounded-xl border border-stone-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#c4431d]"
                    />
                    <button
                      type="button"
                      onClick={handleTestToken}
                      disabled={isTestingToken}
                      className="w-full py-2 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isTestingToken ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                      {isTestingToken ? "Verifying..." : "Verify Token with Meta"}
                    </button>

                    {tokenTestResult && (
                      <div
                        className={`p-3 rounded-xl border text-xs ${
                          tokenTestResult.valid
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                            : "bg-rose-50 border-rose-200 text-rose-800"
                        }`}
                      >
                        <div className="font-bold">
                          {tokenTestResult.valid ? "Token Valid & Active" : "Invalid Token"}
                        </div>
                        {tokenTestResult.scopes && (
                          <div className="mt-1 text-xs">
                            <strong>Permissions:</strong> {tokenTestResult.scopes.join(", ")}
                          </div>
                        )}
                        {tokenTestResult.error && (
                          <div className="mt-1 text-xs">{tokenTestResult.error}</div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Social Media Feed (Facebook & Instagram Posts) */}
            <div className="bg-white rounded-3xl border border-[#ecdccb] p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-stone-200/80">
                <div>
                  <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                    <Globe size={18} className="text-[#c4431d]" />
                    <span>Live Published Posts &amp; Engagement</span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-1">
                    Live posts fetched directly from your Facebook Page ({socialFeedMeta.facebookCount}) and Instagram Business account ({socialFeedMeta.instagramCount}).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: "all", label: `All (${socialPosts.length})` },
                      { id: "facebook", label: `Facebook (${socialFeedMeta.facebookCount})` },
                      { id: "instagram", label: `Instagram (${socialFeedMeta.instagramCount})` },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setSocialFeedFilter(pill.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        socialFeedFilter === pill.id
                          ? "bg-[#c4431d] text-white border-[#c4431d]"
                          : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={fetchSocialData}
                    disabled={socialLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 transition cursor-pointer"
                  >
                    <RefreshCw size={13} className={socialLoading ? "animate-spin" : ""} />
                    <span>Refresh Feed</span>
                  </button>
                </div>
              </div>

              {(socialFeedMeta.errors?.facebook || socialFeedMeta.errors?.instagram) && (
                <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                  {socialFeedMeta.errors?.facebook && (
                    <div><strong>Facebook Feed Notice:</strong> {socialFeedMeta.errors.facebook}</div>
                  )}
                  {socialFeedMeta.errors?.instagram && (
                    <div><strong>Instagram Feed Notice:</strong> {socialFeedMeta.errors.instagram}</div>
                  )}
                </div>
              )}

              {socialLoading && socialPosts.length === 0 ? (
                <div className="py-12 text-center text-sm text-stone-500 flex items-center justify-center gap-2">
                  <Loader2 size={18} className="animate-spin text-[#c4431d]" />
                  <span>Loading live posts from Meta...</span>
                </div>
              ) : (() => {
                const filteredPosts =
                  socialFeedFilter === "all"
                    ? socialPosts
                    : socialPosts.filter((p) => p.platform === socialFeedFilter);

                if (filteredPosts.length === 0) {
                  return (
                    <div className="py-10 text-center text-sm text-stone-500">
                      No posts found yet for this filter. Publish a post above or click <strong>Refresh Feed</strong>.
                    </div>
                  );
                }

                return (
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredPosts.map((post) => (
                      <div
                        key={`${post.platform}-${post.id}`}
                        className="rounded-2xl border border-stone-200 bg-stone-50/60 overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
                      >
                        <div>
                          {post.imageUrl ? (
                            <div className="h-44 w-full bg-stone-200 overflow-hidden relative">
                              <img
                                src={post.imageUrl}
                                alt={post.platform}
                                className="w-full h-full object-cover"
                              />
                              <span
                                className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-sm ${
                                  post.platform === "facebook"
                                    ? "bg-blue-600 text-white"
                                    : "bg-gradient-to-r from-pink-600 to-purple-600 text-white"
                                }`}
                              >
                                {post.platform === "facebook" ? "Facebook" : "Instagram"}
                              </span>
                            </div>
                          ) : (
                            <div className="px-4 pt-4 flex items-center justify-between">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  post.platform === "facebook"
                                    ? "bg-blue-100 text-blue-700"
                                    : "bg-pink-100 text-pink-700"
                                }`}
                              >
                                {post.platform === "facebook" ? "Facebook" : "Instagram"}
                              </span>
                              <span className="text-[11px] font-mono text-stone-400">{post.mediaType}</span>
                            </div>
                          )}

                          <div className="p-4">
                            <p className="text-sm text-stone-800 line-clamp-3 whitespace-pre-line">
                              {post.message}
                            </p>
                            <div className="text-[11px] text-stone-400 mt-2">
                              {post.createdAt ? new Date(post.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : ""}
                            </div>
                          </div>
                        </div>

                        <div className="px-4 py-3 border-t border-stone-200/80 bg-white flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex items-center gap-1" title="Likes / Reactions">
                              <Heart size={13} className="text-rose-500" />
                              {post.likesCount ?? 0}
                            </span>
                            <button
                              type="button"
                              onClick={() => openCommentsModal(post)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold transition cursor-pointer"
                              title="View & Reply to Comments"
                            >
                              <MessageCircle size={13} className="text-blue-600" />
                              <span>{post.commentsCount ?? 0} Comments</span>
                            </button>
                            {post.platform === "facebook" && (
                              <span className="inline-flex items-center gap-1" title="Shares">
                                <Share2 size={13} className="text-emerald-600" />
                                {post.sharesCount ?? 0}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditPostModal(post)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold transition cursor-pointer"
                              title={
                                post.platform === "facebook"
                                  ? "Edit Facebook post caption or replace media/link"
                                  : "Edit Instagram post caption, upload new media, or manage comments"
                              }
                            >
                              <Pencil size={12} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyPostToComposer(post)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-semibold transition cursor-pointer ${
                                post.platform === "instagram"
                                  ? "bg-pink-50 hover:bg-pink-100 text-pink-700"
                                  : "bg-blue-50 hover:bg-blue-100 text-blue-700"
                              }`}
                              title="Clone post text and media into Composer to publish a fresh copy"
                            >
                              <Copy size={12} />
                              <span>{post.platform === "instagram" ? "Repost" : "Clone"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSocialPost(post)}
                              disabled={deletingPostId === post.id}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold transition cursor-pointer disabled:opacity-50"
                              title={`Delete ${post.platform === "instagram" ? "Instagram" : "Facebook"} Post`}
                            >
                              {deletingPostId === post.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                            </button>

                            {post.permalink && (
                              <a
                                href={post.permalink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-[#c4431d] hover:underline ml-0.5"
                              >
                                <span>View</span>
                                <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* Real-Time Page Feed Webhook Activity */}
            <div className="bg-white rounded-3xl border border-[#ecdccb] p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-200/80">
                <div>
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Zap size={17} className="text-[#c4431d]" />
                    <span>Real-Time Page Feed Webhook Activity</span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Live Page posts, comments, and reaction events received from Meta&apos;s <code className="font-mono">feed</code> webhook.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchSocialData}
                  disabled={socialLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 transition cursor-pointer self-start sm:self-auto"
                >
                  <RefreshCw size={13} className={socialLoading ? "animate-spin" : ""} />
                  <span>Refresh Events</span>
                </button>
              </div>

              {socialFeedEvents.length === 0 ? (
                <div className="py-8 text-center text-xs text-stone-500">
                  No <code className="font-mono">feed</code> webhook events captured yet. New Page posts, comments, or reactions from Facebook will appear here automatically.
                </div>
              ) : (
                <div className="mt-4 divide-y divide-stone-100">
                  {socialFeedEvents.map((ev) => (
                    <div key={ev.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md font-mono font-bold uppercase bg-blue-50 text-blue-700 border border-blue-200 text-[11px]">
                            {ev.item} · {ev.verb}
                          </span>
                          <span className="font-semibold text-stone-800">
                            {ev.senderName || "Facebook Page Activity"}
                          </span>
                        </div>
                        {ev.message && (
                          <p className="text-stone-600 line-clamp-2">{ev.message}</p>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-400 shrink-0">
                        {ev.createdAt ? new Date(ev.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : activeTab !== "meta" ? (
          <div className="bg-white rounded-3xl border border-[#ecdccb] p-12 text-center shadow-sm">
            <div className="w-16 h-16 bg-stone-100 text-stone-400 rounded-3xl flex items-center justify-center mx-auto mb-4">
              <Layers size={28} />
            </div>
            <h3 className="text-lg font-black text-stone-900 mb-1">Integration Coming Soon</h3>
            <p className="text-sm text-stone-500 max-w-md mx-auto mb-6">
              This marketing channel integration is pre-architected in our system. Once you provide the account ID,
              it can be activated with a single toggle.
            </p>
            <button
              onClick={() => setActiveTab("meta")}
              className="px-5 py-2 text-xs font-bold bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white rounded-xl hover:opacity-95 transition-all shadow-xs cursor-pointer"
            >
              Back to Meta Pixel
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Status Overview Card */}
            <div className="bg-white rounded-3xl border border-[#ecdccb] p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-stone-200/80">
                <div className="flex items-start gap-4">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      enabled && pixelId.trim()
                        ? "bg-emerald-100 text-emerald-600"
                        : "bg-stone-100 text-stone-400"
                    }`}
                  >
                    <Power size={24} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-lg font-black text-stone-900">Meta Pixel Master Status</h2>
                      {enabled && pixelId.trim() ? (
                        <span className="px-2.5 py-0.5 text-xs font-black uppercase tracking-wider bg-emerald-100 text-emerald-700 rounded-full border border-emerald-200">
                          Active & Tracking
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 text-xs font-black uppercase tracking-wider bg-stone-100 text-stone-600 rounded-full border border-[#ecdccb]">
                          Inactive / Standby
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-stone-500 mt-1">
                      {enabled && pixelId.trim()
                        ? "Meta Pixel is actively firing conversion events on your live domain."
                        : "Tracking is turned off. No tracking scripts or network requests will be loaded."}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-bold text-stone-500">
                    {enabled ? "ENABLED" : "DISABLED"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEnabled(!enabled)}
                    className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      enabled ? "bg-emerald-500" : "bg-stone-300"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        enabled ? "translate-x-6" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Pixel ID Input Section */}
              <div className="pt-6">
                <label className="block text-sm font-black text-stone-900 mb-1.5">
                  Meta Pixel ID (Dataset ID)
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={pixelId}
                      onChange={(e) => setPixelId(e.target.value.trim())}
                      placeholder="e.g. 123456789012345"
                      className="w-full px-4 py-3 bg-[#fcfaf7] border border-[#ecdccb] rounded-2xl text-stone-900 font-mono text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#c4431d]/20 focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-all"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleTestPixel}
                    className="px-4 py-3 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 active:scale-95 rounded-2xl transition-all whitespace-nowrap flex items-center justify-center gap-1.5"
                  >
                    <Zap size={14} className="text-amber-500" />
                    Test Pixel
                  </button>
                </div>

                {pixelId && !isNumericOnly && (
                  <p className="text-xs text-amber-600 font-bold mt-2 flex items-center gap-1.5">
                    <AlertCircle size={13} />
                    Note: Meta Pixel IDs usually contain only numbers (15-16 digits). Please verify.
                  </p>
                )}

                <p className="text-xs text-stone-400 mt-2 flex items-center gap-1.5">
                  <Info size={13} />
                  You can get this ID from <strong>Meta Events Manager → Data Sources → Pixel / Dataset ID</strong>.
                </p>
              </div>
            </div>

            {/* Granular Event Switches */}
            <div className="bg-white rounded-3xl border border-[#ecdccb] p-6 sm:p-8 shadow-sm">
              <div className="flex items-center justify-between pb-6 border-b border-stone-200/80 mb-6">
                <div>
                  <h2 className="text-lg font-black text-stone-900">Conversion Event Triggers</h2>
                  <p className="text-sm text-stone-500 mt-0.5">
                    Toggle individual standard marketing events on or off without affecting your site functionality.
                  </p>
                </div>
                <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-stone-500">
                  <ShieldCheck size={14} className="text-emerald-500" />
                  Independent & Non-Blocking
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {EVENT_DEFINITIONS.map((evt) => {
                  const isChecked = events[evt.key];
                  return (
                    <div
                      key={evt.key}
                      onClick={() => handleToggleEvent(evt.key)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-4 select-none ${
                        isChecked
                          ? "bg-[#fcfaf7]/70 border-stone-300 hover:border-stone-400"
                          : "bg-white border-[#ecdccb] opacity-60 hover:opacity-80"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-stone-900">{evt.label}</span>
                          <span
                            className={`px-2 py-0.5 text-xs font-bold rounded-md border ${evt.badgeColor}`}
                          >
                            {evt.badge}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 leading-relaxed">{evt.description}</p>
                      </div>

                      <div className="shrink-0 pt-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleEvent(evt.key);
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            isChecked ? "bg-[#c4431d]" : "bg-stone-300"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              isChecked ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Architecture & Help Documentation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* How it works with GoDaddy */}
              <div className="bg-gradient-to-br from-indigo-50/70 to-blue-50/70 rounded-3xl border border-indigo-100 p-6 sm:p-7">
                <div className="flex items-center gap-2.5 text-indigo-900 font-black mb-3">
                  <Globe size={18} className="text-indigo-600" />
                  How Domain & GoDaddy Works
                </div>
                <p className="text-xs text-indigo-950/80 leading-relaxed mb-4">
                  GoDaddy is simply your <strong>Domain Registrar</strong> that points your domain name
                  (<code>ravishingarthub.com</code>) to the live server.
                </p>
                <div className="space-y-2.5 text-xs text-indigo-950/80">
                  <div className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                    <span>
                      <strong>No GoDaddy code edits needed:</strong> Meta Pixel is loaded directly by the LMS
                      frontend software on your domain.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                    <span>
                      <strong>100% Dynamic:</strong> You or your client can change or disable the Pixel ID here
                      anytime without redeploying code.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                    <span>
                      <strong>Domain Verification (Optional):</strong> If Meta asks to verify your domain, you can
                      simply add a DNS TXT record in GoDaddy DNS management.
                    </span>
                  </div>
                </div>
              </div>

              {/* Testing Guide */}
              <div className="bg-gradient-to-br from-emerald-50/70 to-teal-50/70 rounded-3xl border border-emerald-100 p-6 sm:p-7">
                <div className="flex items-center gap-2.5 text-emerald-900 font-black mb-3">
                  <ShieldCheck size={18} className="text-emerald-600" />
                  Testing & Verification Guide
                </div>
                <p className="text-xs text-emerald-950/80 leading-relaxed mb-4">
                  Easily verify that events are firing without developer assistance:
                </p>
                <div className="space-y-2.5 text-xs text-emerald-950/80">
                  <div className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0"></span>
                    <span>
                      Install the official <strong>Meta Pixel Helper</strong> Chrome Extension from the Google
                      Chrome Web Store.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0"></span>
                    <span>
                      Open your homepage, webinar, or subscription page. The extension icon will turn blue and show
                      all fired events (PageView, ViewContent, Lead, Purchase).
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0"></span>
                    <span>
                      <strong>Failsafe Security:</strong> If an ad-blocker is used or Meta is offline, our
                      application wraps tracking in protected try-catch wrappers, ensuring ZERO impact on student
                      learning or payments.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Save Bar */}
            <div className="sticky bottom-6 p-4 bg-white/90 backdrop-blur-md border border-[#ecdccb] rounded-2xl shadow-xl flex items-center justify-between gap-4">
              <div className="text-xs text-stone-500 hidden sm:block">
                All changes take effect immediately across all marketing pages upon saving.
              </div>
              <div className="flex items-center gap-3 ml-auto">
                <button
                  type="button"
                  onClick={() => fetchSettings()}
                  className="px-4 py-2 text-xs font-bold text-stone-600 hover:text-stone-900"
                >
                  Discard Changes
                </button>
                <button
                  type="button"
                  onClick={() => handleSave()}
                  disabled={isSaving || isLoading}
                  className="px-6 py-2.5 text-sm font-bold text-white bg-[#c4431d] hover:bg-rose-700 active:scale-95 rounded-xl transition-all shadow-md shadow-rose-200 flex items-center gap-2 disabled:opacity-50"
                >
                  {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  {isSaving ? "Saving Settings..." : "Save Marketing Settings"}
                </button>
              </div>
            </div>
          </div>
        )}
        </>
        )}

        {/* Secure Connection Preflight Modal */}
        {showPreflightModal && preflightData && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-stone-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#942008] to-[#c4431d] text-white flex items-center justify-center">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-stone-900">Secure Meta Connection Preflight Audit</h3>
                    <p className="text-xs text-stone-500">Audited at {new Date(preflightData.timestamp).toLocaleTimeString("en-IN")}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPreflightModal(false)}
                  className="p-2 text-stone-400 hover:text-stone-700 rounded-xl hover:bg-stone-100 transition cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Environment Variables Audit */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">
                  Environment Configuration Checklist (Render .env)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {Object.entries(preflightData.environmentCheck || {}).map(([key, val]: [string, any]) => (
                    <div
                      key={key}
                      className={`p-2.5 rounded-xl border flex items-center justify-between ${
                        val.present ? "bg-emerald-50/60 border-emerald-200" : "bg-rose-50/60 border-rose-200"
                      }`}
                    >
                      <span className="font-mono text-stone-800">{key}</span>
                      <span className={`font-semibold ${val.present ? "text-emerald-700" : "text-rose-700"}`}>
                        {val.present ? (val.version ? `Present (${val.version})` : "Configured") : "Missing"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Token Validation & Health */}
              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-800">Token Health & Validity</span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      preflightData.tokenValidation?.valid
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {preflightData.tokenValidation?.valid ? "Token Active & Valid" : "Token Inactive / Not Configured"}
                  </span>
                </div>
                {preflightData.tokenValidation?.expiresAt && (
                  <div className="text-stone-600">
                    <strong>Expiry:</strong> {preflightData.tokenValidation.expiresAt}
                  </div>
                )}
                {preflightData.tokenValidation?.scopes && preflightData.tokenValidation.scopes.length > 0 && (
                  <div className="text-stone-600">
                    <strong>Granted Scopes:</strong>{" "}
                    <span className="font-mono text-stone-800">{preflightData.tokenValidation.scopes.join(", ")}</span>
                  </div>
                )}
                {preflightData.tokenValidation?.error && (
                  <div className="text-rose-600">
                    <strong>Diagnostics:</strong> {preflightData.tokenValidation.error}
                  </div>
                )}
              </div>

              {/* Channel Readiness Grid */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-3">
                  Channel Readiness Assessment
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {Object.entries(preflightData.capabilities || {}).map(([chan, cap]: [string, any]) => (
                    <div key={chan} className="p-3 bg-white rounded-xl border border-stone-200">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold uppercase tracking-wider text-stone-800">{chan}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            cap.status === "READY"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          {cap.status}
                        </span>
                      </div>
                      <div className="text-stone-500 text-xs">
                        {cap.permissionGranted !== undefined && (
                          <div>Permissions: {cap.permissionGranted ? "Granted" : "Missing scopes"}</div>
                        )}
                        {cap.instagramUsername && <div>Linked: @{cap.instagramUsername}</div>}
                        {cap.liveCheck && (
                          <div className="mt-1 space-y-0.5 text-[11px]">
                            <div>Number: {cap.liveCheck.displayPhoneNumber || (cap.liveCheck.phoneReachable ? "Connected" : cap.liveCheck.phoneError || "Unreachable")}</div>
                            <div>Webhook Subscribed: {cap.liveCheck.webhookSubscribed ? "Yes" : `No${cap.liveCheck.wabaError ? ` (${cap.liveCheck.wabaError})` : ""}`}</div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 text-right">
                <button
                  onClick={() => setShowPreflightModal(false)}
                  className="px-5 py-2 text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 rounded-xl transition cursor-pointer"
                >
                  Close Audit
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Comments & Replies Modal */}
        {activeCommentPost && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto shadow-2xl border border-stone-200 p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between border-b border-stone-200 pb-4 gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        activeCommentPost.platform === "facebook"
                          ? "bg-blue-100 text-blue-700"
                          : "bg-pink-100 text-pink-700"
                      }`}
                    >
                      {activeCommentPost.platform === "facebook" ? "Facebook Post" : "Instagram Post"}
                    </span>
                    {activeCommentPost.permalink && (
                      <a
                        href={activeCommentPost.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#c4431d] hover:underline"
                      >
                        <span>Open Live</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                  <p className="text-sm text-stone-700 mt-2 line-clamp-2">{activeCommentPost.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveCommentPost(null)}
                  className="text-stone-400 hover:text-stone-700 p-1 rounded-lg hover:bg-stone-100 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {replyFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold border ${
                    replyFeedback.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}
                >
                  {replyFeedback.text}
                </div>
              )}

              {/* Add a New Top-Level Comment on Post */}
              <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500">
                  Add a Public Comment on This Post
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPostCommentText}
                    onChange={(e) => setNewPostCommentText(e.target.value)}
                    placeholder="Write a comment..."
                    className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#c4431d]"
                  />
                  <button
                    type="button"
                    disabled={replySubmitting || !newPostCommentText.trim()}
                    onClick={() => handleSubmitCommentReply(activeCommentPost.id, "post", newPostCommentText)}
                    className="px-4 py-2 rounded-xl bg-[#c4431d] hover:bg-[#a83514] text-white text-xs font-bold disabled:opacity-50 transition cursor-pointer"
                  >
                    {replySubmitting ? "Posting..." : "Comment"}
                  </button>
                </div>
              </div>

              {/* Comments Thread List */}
              {commentsLoading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-stone-500">
                  <Loader2 size={18} className="animate-spin text-[#c4431d]" />
                  <span>Loading comments from Meta...</span>
                </div>
              ) : commentsError ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  <strong>Meta Comments Notice:</strong> {commentsError}
                </div>
              ) : postComments.length === 0 ? (
                <div className="py-8 text-center text-sm text-stone-500">
                  No comments on this post yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {postComments.map((c) => (
                    <div key={c.id} className="p-4 rounded-2xl border border-stone-200 bg-white space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-stone-900">{c.authorName}</span>
                        <span className="text-stone-400">
                          {c.createdAt ? new Date(c.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : ""}
                        </span>
                      </div>
                      <p className="text-sm text-stone-700 whitespace-pre-line">{c.text}</p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-stone-400 inline-flex items-center gap-1">
                          <Heart size={11} className="text-rose-500" /> {c.likesCount ?? 0}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingToCommentId(replyingToCommentId === c.id ? null : c.id);
                            setCommentReplyText("");
                          }}
                          className="text-xs font-bold text-[#c4431d] hover:underline cursor-pointer"
                        >
                          {replyingToCommentId === c.id ? "Cancel" : "Reply"}
                        </button>
                      </div>

                      {replyingToCommentId === c.id && (
                        <div className="pt-2 flex gap-2">
                          <input
                            type="text"
                            value={commentReplyText}
                            onChange={(e) => setCommentReplyText(e.target.value)}
                            placeholder={`Reply to ${c.authorName}...`}
                            className="flex-1 rounded-xl border border-stone-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#c4431d]"
                          />
                          <button
                            type="button"
                            disabled={replySubmitting || !commentReplyText.trim()}
                            onClick={() => handleSubmitCommentReply(c.id, "comment", commentReplyText)}
                            className="px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold disabled:opacity-50 transition cursor-pointer"
                          >
                            Send Reply
                          </button>
                        </div>
                      )}

                      {Array.isArray(c.replies) && c.replies.length > 0 && (
                        <div className="mt-2 pl-4 border-l-2 border-orange-200 space-y-2">
                          {c.replies.map((r: any) => (
                            <div key={r.id} className="text-xs bg-stone-50 p-2.5 rounded-xl">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-stone-800">{r.authorName}</span>
                                <span className="text-[10px] text-stone-400">
                                  {r.createdAt ? new Date(r.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : ""}
                                </span>
                              </div>
                              <p className="text-stone-600 mt-1">{r.text}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 flex items-center justify-between border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => loadPostComments(activeCommentPost)}
                  disabled={commentsLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition cursor-pointer"
                >
                  <RefreshCw size={12} className={commentsLoading ? "animate-spin" : ""} />
                  <span>Refresh Comments</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCommentPost(null)}
                  className="px-5 py-2 text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 rounded-xl transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Unified Edit Facebook & Instagram Post Modal */}
        {editingPost && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Pencil size={16} className="text-[#c4431d]" />
                    <h3 className="text-base font-bold text-stone-900">
                      Edit {editingPost.platform === "instagram" ? "Instagram" : "Facebook"} Post
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                        editingPost.platform === "instagram"
                          ? "bg-pink-100 text-pink-700"
                          : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {editingPost.platform}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeEditPostModal}
                  className="text-stone-400 hover:text-stone-700 p-1 rounded-lg hover:bg-stone-100 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {editModalError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                  {editModalError}
                </div>
              )}

              {editingPost.platform === "facebook" ? (
                <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setEditPostMode("caption")}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                      editPostMode === "caption"
                        ? "bg-white text-stone-900 shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Caption Only (In-Place)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditPostMode("republish")}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                      editPostMode === "republish"
                        ? "bg-white text-stone-900 shadow-xs"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    Edit Media / Link & Replace
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                  <div>
                    <strong>Meta Instagram API Rule:</strong> Instagram does not allow editing captions or swapping images on an already-published post ID in place. Saving publishes your updated post first, then removes the previous one (if permitted by your token).
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-200/70">
                    <span className="font-bold text-amber-950">Quick In-Place Comment Control:</span>
                    <button
                      type="button"
                      disabled={isTogglingComments}
                      onClick={() => handleToggleInstagramComments(true)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-emerald-50 text-emerald-800 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                    >
                      Enable Comments
                    </button>
                    <button
                      type="button"
                      disabled={isTogglingComments}
                      onClick={() => handleToggleInstagramComments(false)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-rose-50 text-rose-800 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                    >
                      Disable Comments
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1.5">
                  Post Caption / Message
                </label>
                <textarea
                  rows={4}
                  value={editPostMessage}
                  onChange={(e) => setEditPostMessage(e.target.value)}
                  className="w-full p-3.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#c4431d] text-sm text-stone-900"
                  placeholder="Update post caption..."
                />
              </div>

              {editPostMode === "republish" && (
                <div className="space-y-3 p-4 rounded-2xl bg-stone-50 border border-stone-200">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1.5">
                      Post Media (Upload New Image / Video or Keep Current)
                    </label>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-stone-300 hover:bg-stone-100 text-xs font-bold text-stone-700 cursor-pointer transition">
                        {isUploadingEditMedia ? <Loader2 size={13} className="animate-spin text-[#c4431d]" /> : <Upload size={13} className="text-[#c4431d]" />}
                        <span>{isUploadingEditMedia ? "Uploading..." : "Upload New Image / Video"}</span>
                        <input
                          type="file"
                          accept="image/*,video/mp4,video/quicktime,video/webm"
                          disabled={isUploadingEditMedia}
                          onChange={handleEditMediaUpload}
                          className="hidden"
                        />
                      </label>
                      {editPostMediaUrl && (
                        <button
                          type="button"
                          onClick={handleClearEditMedia}
                          className="px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-rose-50 hover:text-rose-700 text-xs font-bold text-stone-600 transition cursor-pointer"
                        >
                          Remove Media
                        </button>
                      )}
                    </div>
                    <input
                      type="url"
                      value={editPostMediaUrl}
                      onChange={(e) => setEditPostMediaUrl(e.target.value)}
                      placeholder="https://... (public image or MP4 video URL)"
                      className="w-full p-2.5 rounded-xl border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#c4431d] text-xs font-mono text-stone-800"
                    />
                  </div>

                  {editPostMediaUrl && (
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-stone-200">
                      {/\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(editPostMediaUrl) || /\/video\/upload\//i.test(editPostMediaUrl) ? (
                        <video src={editPostMediaUrl} controls className="h-20 w-28 rounded-lg object-cover bg-black shrink-0" />
                      ) : (
                        <img src={editPostMediaUrl} alt="Edit preview" className="h-20 w-20 rounded-lg object-cover border border-stone-200 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1 text-xs">
                        <div className="font-bold text-stone-800">Selected Media Preview</div>
                        <div className="text-stone-400 truncate font-mono mt-0.5">{editPostMediaUrl}</div>
                      </div>
                    </div>
                  )}

                  {editingPost.platform === "facebook" && (
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1.5">
                        Website Link URL (Optional, for Text + Link posts)
                      </label>
                      <input
                        type="url"
                        value={editPostLink}
                        onChange={(e) => setEditPostLink(e.target.value)}
                        placeholder="https://www.ravishingarthub.com/courses"
                        className="w-full p-2.5 rounded-xl border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#c4431d] text-xs text-stone-800"
                      />
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 text-xs text-stone-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={editDeletePrevious}
                      onChange={(e) => setEditDeletePrevious(e.target.checked)}
                      className="mt-0.5 accent-[#c4431d]"
                    />
                    <span>
                      <strong>Automatically delete old post</strong> after the updated version publishes cleanly (uncheck to keep both posts).
                    </span>
                  </label>
                </div>
              )}

              {editingPost.platform === "facebook" && editPostMode === "caption" && (
                <p className="text-[11px] text-stone-500">
                  Caption-only edit updates this post directly in-place on Facebook and keeps all existing likes, comments, and shares. Switch to <strong>Edit Media / Link & Replace</strong> above if you want to change the image, video, or link.
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={closeEditPostModal}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    isSavingPostEdit ||
                    isUploadingEditMedia ||
                    !editPostMessage.trim() ||
                    (editingPost.platform === "instagram" && editPostMode === "republish" && !editPostMediaUrl.trim())
                  }
                  onClick={handleSavePostEdit}
                  className="px-5 py-2 rounded-xl bg-[#c4431d] hover:bg-[#a83514] text-white text-xs font-bold disabled:opacity-50 transition cursor-pointer inline-flex items-center gap-1.5"
                >
                  {isSavingPostEdit && <Loader2 size={13} className="animate-spin" />}
                  <span>
                    {isSavingPostEdit
                      ? "Saving..."
                      : editPostMode === "caption"
                      ? "Save Caption"
                      : editDeletePrevious
                      ? "Publish Update & Replace Old"
                      : "Publish Updated Copy"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
