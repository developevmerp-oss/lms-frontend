"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import { CardGridSkeleton } from "@/components/ui/SkeletonLoader";
import { API_BASE_URL, getImageUrl } from "@/config/api";
import { StudentNav } from "@/components/layout/StudentNav";
import { Download, ExternalLink, Loader2, X } from "lucide-react";

export default function StudentCertificates() {
  const { token, user, logout } = useAuth();
  const [certificates, setCertificates] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [previewCert, setPreviewCert] = useState<{ url: string; title: string; id: string } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const cleanCourseTitle = (rawTitle?: string): string => {
    if (!rawTitle) return "";
    return rawTitle.replace(/^\s*\d+[\.\:\-\)\s]+\s*/, "").replace(/ Completion Certificate$/i, "").trim();
  };

  const handleDownloadCertificate = async (rawUrl: string, title: string, certId: string) => {
    const url = getImageUrl(rawUrl);
    if (!url) return;
    setDownloadingId(certId);
    const safeName = `${(user?.name || "Student").trim()}_${title || "Certificate"}_Certificate`
      .replace(/[^a-zA-Z0-9_\-]+/g, "_")
      .replace(/^_+|_+$/g, "");
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to fetch certificate");
      const blob = await response.blob();
      const ext = blob.type.includes("pdf") ? "pdf" : "png";
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${safeName}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      const link = document.createElement("a");
      link.href = url;
      link.download = `${safeName}.png`;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingId(null);
    }
  };

  useEffect(() => {
    if (!token) return;
    setIsLoading(true);
    fetch(`${API_BASE_URL}/certificates/mine`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setCertificates(data);
      })
      .catch(err => console.error(err))
      .finally(() => setIsLoading(false));
  }, [token]);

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
      <StudentNav user={user} level={user?.membershipLevel || "General"} points={user?.points || 0} logout={logout} />

      <main className="w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/*
        <header className="mb-6">
          <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-1 font-medium">
            <span>Student Hub</span>
            <span className="text-stone-300">/</span>
            <span className="text-stone-700 font-medium">My Certificates</span>
          </div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-stone-900 tracking-tight">
            My Certificates
          </h1>
          <p className="text-stone-500 text-xs sm:text-sm mt-0.5">
            View and download your earned credentials.
          </p>
        </header>
        */}

          {isLoading ? (
          <CardGridSkeleton count={2} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {certificates.length === 0 && (
              <div className="col-span-full py-12 text-center text-stone-400">
                You haven't earned any certificates yet. Complete a course to get certified!
              </div>
            )}
            
            {certificates.map(cert => (
              <div key={cert.id} className="relative bg-white/95 rounded-3xl border border-[#ecdccb] p-8 overflow-hidden group shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)]">
                {/* Decorative background elements */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-500/10 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110"></div>
                <div className="absolute bottom-0 left-0 w-24 h-24 bg-teal-500/10 rounded-tr-full -ml-4 -mb-4 transition-transform group-hover:scale-110"></div>
                
                <div className="relative z-10 text-center">
                  <div className="mb-6 inline-block p-4 bg-yellow-500/20 rounded-full text-yellow-400">
                    <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" /></svg>
                  </div>
                  
                  <h3 className="text-xl font-bold text-stone-900 mb-2">Certificate of Completion</h3>
                  <p className="text-[#942008] font-semibold mb-6">{cleanCourseTitle(cert.course?.title || cert.title || "Special Course")}</p>
                  
                  <div className="text-sm text-stone-500 mb-8 border-t border-b border-stone-200 py-4">
                    Awarded on {new Date(cert.createdAt).toLocaleDateString()}
                  </div>
                  
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewCert({
                          url: getImageUrl(cert.pdfUrl || cert.certificateUrl),
                          title: cleanCourseTitle(cert.course?.title || cert.title || "Certificate"),
                          id: cert.id,
                        })
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#fff5ee] text-[#942008] border border-[#f5ded0] hover:bg-[#fde5d6] font-bold rounded-full transition-colors shadow-xs cursor-pointer text-sm"
                    >
                      <ExternalLink size={15} /> View Certificate
                    </button>
                    <button
                      type="button"
                      disabled={downloadingId === cert.id}
                      onClick={() =>
                        handleDownloadCertificate(
                          cert.pdfUrl || cert.certificateUrl,
                          cleanCourseTitle(cert.course?.title || cert.title || "Certificate"),
                          cert.id
                        )
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 disabled:opacity-60 text-white font-bold rounded-full transition-opacity shadow-md cursor-pointer text-sm"
                    >
                      {downloadingId === cert.id ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Download size={15} />
                      )}
                      <span>{downloadingId === cert.id ? "Downloading..." : "Download"}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          )}
      </main>

      {/* Certificate Preview Modal */}
      {previewCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl relative border border-stone-200">
            <div className="flex items-center justify-between pb-4 border-b border-stone-100 mb-4">
              <div>
                <h3 className="text-lg font-black text-stone-900">{previewCert.title}</h3>
                <p className="text-xs text-stone-500 font-medium">
                  Awarded to {user?.name || "Student"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={downloadingId === previewCert.id}
                  onClick={() =>
                    handleDownloadCertificate(previewCert.url, previewCert.title, previewCert.id)
                  }
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#fff5ee] text-[#942008] border border-[#f5ded0] rounded-xl text-xs font-bold hover:bg-[#fde5d6] transition-colors cursor-pointer shadow-2xs disabled:opacity-60"
                >
                  {downloadingId === previewCert.id ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  <span>{downloadingId === previewCert.id ? "Downloading..." : "Download Certificate"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="p-2 hover:bg-stone-100 rounded-full text-stone-400 hover:text-stone-700 transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-900 flex items-center justify-center shadow-inner">
              <img
                src={previewCert.url}
                alt={previewCert.title}
                className="w-full h-auto max-h-[70vh] object-contain rounded-2xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
