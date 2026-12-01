"use client";

import React, { useEffect, useState, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import {
  Award,
  Plus,
  X,
  ExternalLink,
  CheckCircle2,
  Loader2,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FileText,
  Check,
  Sparkles,
  BookOpen,
  Search,
  User,
  Download,
  Edit2,
  Calendar,
} from "lucide-react";
import { StatCardSkeleton, AdminTableSkeleton } from "@/components/ui/SkeletonLoader";
import { API_BASE_URL, getImageUrl } from "@/config/api";

type CertTarget =
  | { type: "level"; code: string; name: string }
  | { type: "course"; id: string; title: string };

export default function AdminCertificates() {
  const { token, user, logout } = useAuth();
  const [certificates, setCertificates] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [liveLevels, setLiveLevels] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [previewCert, setPreviewCert] = useState<{ url: string; title: string; studentName: string } | null>(null);
  const [studentId, setStudentId] = useState("");
  const [selectedTarget, setSelectedTarget] = useState<CertTarget | null>(null);
  const [pdfUrl, setPdfUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Edit Certificate Modal State
  const [editCert, setEditCert] = useState<any | null>(null);
  const [editStudentName, setEditStudentName] = useState("");
  const [editCourseName, setEditCourseName] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editErrorMsg, setEditErrorMsg] = useState("");

  // Student specific details (enrolled courses, transactions & exact memberships)
  const [studentDetails, setStudentDetails] = useState<any>(null);
  const [paymentTxs, setPaymentTxs] = useState<any[]>([]);
  const [loadingStudentDetails, setLoadingStudentDetails] = useState(false);

  // Tree dropdown state
  const [isTreeDropdownOpen, setIsTreeDropdownOpen] = useState(false);
  const [showAllCourses, setShowAllCourses] = useState(false);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    standalone: true,
  });
  const [courseSearch, setCourseSearch] = useState("");
  const [isStudentDropdownOpen, setIsStudentDropdownOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [certifyTab, setCertifyTab] = useState<"memberships" | "standalone">("memberships");
  const treeDropdownRef = useRef<HTMLDivElement>(null);

  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const fetchData = async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const [certRes, studentsRes, coursesRes, levelsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/certificates`, { headers, cache: "no-store" }),
        fetch(`${API_BASE_URL}/admin/students/summary`, { headers, cache: "no-store" }),
        fetch(`${API_BASE_URL}/courses`, { headers, cache: "no-store" }),
        fetch(`${API_BASE_URL}/admin/levels`, { headers, cache: "no-store" }).catch(() => null),
      ]);
      const certData = await certRes.json();
      const studentsData = await studentsRes.json();
      const coursesData = await coursesRes.json();

      if (Array.isArray(certData)) setCertificates(certData);
      if (Array.isArray(studentsData)) {
        setStudents(studentsData);
        if (studentsData.length > 0 && !studentId) setStudentId(studentsData[0].id);
      }
      if (Array.isArray(coursesData)) {
        setCourses(coursesData);
      }
      if (levelsRes && levelsRes.ok) {
        const levelsData = await levelsRes.json();
        if (Array.isArray(levelsData)) setLiveLevels(levelsData);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  // Click outside listener for tree dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (treeDropdownRef.current && !treeDropdownRef.current.contains(e.target as Node)) {
        setIsTreeDropdownOpen(false);
      }
    };
    if (isTreeDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [isTreeDropdownOpen]);

  // Fetch student details & payment transactions whenever selected student changes
  const fetchStudentDetails = async (id: string, email?: string) => {
    if (!id || !token) return;
    setLoadingStudentDetails(true);
    setStudentDetails(null);
    try {
      const studentReq = fetch(`${API_BASE_URL}/admin/students/${id}`, {
        headers,
        cache: "no-store",
      });
      const paymentsReq = email
        ? fetch(`${API_BASE_URL}/payments/history?search=${encodeURIComponent(email)}&status=completed`, {
          headers,
          cache: "no-store",
        }).catch(() => null)
        : Promise.resolve(null);

      const [sRes, pRes] = await Promise.all([studentReq, paymentsReq]);
      if (sRes.ok) {
        const data = await sRes.json();
        setStudentDetails(data);
        if (data?.id) {
          setStudents((prev) =>
            prev.map((s) =>
              s.id === id
                ? {
                  ...s,
                  membershipLevel: data.membershipLevel ?? s.membershipLevel,
                  name: data.name ?? s.name,
                  email: data.email ?? s.email,
                }
                : s
            )
          );
        }
      }
      if (pRes && pRes.ok) {
        const pData = await pRes.json();
        const txs = Array.isArray(pData?.transactions) ? pData.transactions : [];
        setPaymentTxs(txs);
      } else {
        setPaymentTxs([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStudentDetails(false);
    }
  };

  useEffect(() => {
    if (studentId && showModal) {
      const target = students.find((s) => s.id === studentId);
      fetchStudentDetails(studentId, target?.email);
    }
  }, [studentId, showModal]);

  const handleOpenModal = () => {
    if (students.length > 0 && !studentId) {
      setStudentId(students[0].id);
    }
    setErrorMsg("");
    setCourseSearch("");
    setStudentSearch("");
    setIsStudentDropdownOpen(false);
    setShowAllCourses(false);
    setIsTreeDropdownOpen(false);
    setShowModal(true);

    // Refresh student summaries in background so updated membership levels appear immediately
    if (token) {
      fetch(`${API_BASE_URL}/admin/students/summary`, { headers, cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (Array.isArray(data)) {
            setStudents(data);
          }
        })
        .catch(() => { });
    }
  };

  const LEVEL_HIERARCHY: Record<string, number> = {
    GENERAL: 0,
    L0: 1,
    L1: 2,
    L2: 3,
    L3: 4,
    "L3+": 5,
    L4: 6,
    L6: 7,
    L7: 8,
  };

  // Helper to extract clean Level code (e.g. L0, L1, L2, L3, L3+, L4, L6, L7)
  const extractLevelCode = (raw?: string): string => {
    if (!raw) return "";
    const str = String(raw).toUpperCase().trim();
    if (str.includes("GENERAL")) return "";
    if (str.includes("L3+")) return "L3+";
    if (str.includes("L4")) return "L4";
    if (str.includes("L6")) return "L6";
    if (str.includes("L7")) return "L7";
    if (str.includes("L3") || str.includes("DIAMOND")) return "L3";
    if (str.includes("L2") || str.includes("GOLD")) return "L2";
    if (str.includes("L1") || str.includes("SILVER")) return "L1";
    if (str.includes("L0") || str.includes("FAST") || str.includes("STARTER")) return "L0";
    const match = str.match(/L\d\+?/);
    return match ? match[0] : "";
  };

  const selectedStudent = students.find((s) => s.id === studentId) || studentDetails;
  const currentLevelRaw = studentDetails?.membershipLevel || selectedStudent?.membershipLevel || "";
  const studentLevelCode = extractLevelCode(currentLevelRaw);

  // Student enrolled courses (from /admin/students/:id)
  const studentEnrolledCourses: any[] = studentDetails?.courses || [];

  // Categorize courses into groups for tree rendering
  const isStandaloneCourse = (c: any) => {
    const lvl = String(c?.levelCode || "").toUpperCase().trim();
    return !lvl || lvl === "NONE" || lvl === "STANDALONE";
  };

  // Strictly filter payment transactions to the selected student's email
  const selectedEmail = String(selectedStudent?.email || "").toLowerCase().trim();
  const studentCompletedTxs = paymentTxs.filter(
    (tx: any) =>
      tx.status === "completed" &&
      (!selectedEmail || String(tx.customerEmail || "").toLowerCase().trim() === selectedEmail)
  );

  // 1. Collect ALL Membership Tier Codes the student has purchased or unlocked
  const purchasedTierCodes = new Set<string>();

  // A. From completed payment transactions
  studentCompletedTxs.forEach((tx: any) => {
    if (tx.tierCode && tx.tierCode !== "COURSE" && tx.tierCode !== "GENERAL") {
      const code = extractLevelCode(tx.tierCode) || tx.tierCode.toUpperCase().trim();
      if (code) purchasedTierCodes.add(code);
    }
  });

  // B. From student's assigned membership level (including cumulative level access)
  if (studentLevelCode && studentLevelCode !== "GENERAL") {
    purchasedTierCodes.add(studentLevelCode);

    const dynamicTargetLevel = liveLevels.find(
      (l) => String(l.code || "").toUpperCase().trim() === studentLevelCode
    );
    const dynamicRankNum =
      typeof dynamicTargetLevel?.order === "number" ? dynamicTargetLevel.order : null;

    if (dynamicRankNum !== null && liveLevels.length > 0) {
      liveLevels.forEach((lvl) => {
        const code = String(lvl.code || "").toUpperCase().trim();
        if (code && code !== "GENERAL" && typeof lvl.order === "number" && lvl.order <= dynamicRankNum) {
          purchasedTierCodes.add(code);
        }
      });
    }

    const studentRankNum = LEVEL_HIERARCHY[studentLevelCode] ?? 0;
    if (studentRankNum > 0) {
      Object.entries(LEVEL_HIERARCHY).forEach(([code, rank]) => {
        if (code !== "GENERAL" && rank <= studentRankNum && rank > 0) {
          purchasedTierCodes.add(code);
        }
      });
    }
  }

  // Sorted list of purchased membership tier objects
  const purchasedTiersList = Array.from(purchasedTierCodes)
    .map((code) => {
      const tierObj = liveLevels.find((l) => l.code === code);
      return {
        code,
        name:
          tierObj?.name ||
          (code === "L0"
            ? "Fast Track: Resin FastStart"
            : code === "L1"
              ? "Explore Membership"
              : code === "L2"
                ? "Master Membership"
                : code === "L3"
                  ? "Renaissance Certification"
                  : code === "L3+"
                    ? "Masters Club"
                    : `${code} Membership`),
        order: tierObj?.order ?? LEVEL_HIERARCHY[code] ?? 99,
      };
    })
    .sort((a, b) => a.order - b.order);

  // 2. Collect ALL standalone courses the student has purchased / enrolled in
  const purchasedStandaloneCourses: any[] = [];
  const seenCourseIds = new Set<string>();

  studentEnrolledCourses.forEach((sc: any) => {
    const full = courses.find((c) => c.id === sc.id) || sc;
    const uc = sc.UserCourse || sc.userCourse;
    const isExpired = uc?.expiresAt ? new Date(uc.expiresAt).getTime() < Date.now() : false;
    // Match student/courses visibility: hide unpublished courses unless actively unlocked (not expired)
    if (full.isPublished === false && isExpired) return;
    if (isStandaloneCourse(full) && !seenCourseIds.has(sc.id)) {
      seenCourseIds.add(sc.id);
      purchasedStandaloneCourses.push(full);
    }
  });

  studentCompletedTxs.forEach((tx: any) => {
    if (tx.courseId && !seenCourseIds.has(tx.courseId)) {
      const full = courses.find((c) => c.id === tx.courseId);
      if (full && full.isPublished !== false && isStandaloneCourse(full)) {
        seenCourseIds.add(tx.courseId);
        purchasedStandaloneCourses.push(full);
      }
    }
  });

  // 3. Unpurchased Standalone & Other Levels (for Admin Override toggle only)
  const unpurchasedStandaloneCourses = courses.filter(
    (c) => c.isPublished !== false && isStandaloneCourse(c) && !seenCourseIds.has(c.id)
  );
  const otherLevels = liveLevels.filter((l) => !purchasedTierCodes.has(l.code));

  const toggleFolder = (key: string) => {
    setExpandedFolders((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isFolderOpen = (key: string) => expandedFolders[key] !== false; // Open by default

  const hasPurchasedTargets = purchasedTiersList.length > 0 || purchasedStandaloneCourses.length > 0;

  // Reset target when student changes
  useEffect(() => {
    setSelectedTarget(null);
  }, [studentId]);

  // Auto-select membership level or standalone course when student changes or purchases load
  useEffect(() => {
    if (!showModal) return;
    if (showAllCourses && selectedTarget) return;

    const isLevelValid =
      selectedTarget?.type === "level" &&
      purchasedTiersList.some((t) => t.code === selectedTarget.code);
    const isCourseValid =
      selectedTarget?.type === "course" &&
      purchasedStandaloneCourses.some((c) => c.id === selectedTarget.id);

    if (isLevelValid || isCourseValid) return;

    if (purchasedTiersList.length > 0) {
      const primaryTier =
        purchasedTiersList.find((t) => t.code === studentLevelCode) ||
        purchasedTiersList[purchasedTiersList.length - 1];
      setSelectedTarget({ type: "level", code: primaryTier.code, name: primaryTier.name });
      setCertifyTab("memberships");
    } else if (purchasedStandaloneCourses.length > 0) {
      const firstCourse = purchasedStandaloneCourses[0];
      setSelectedTarget({ type: "course", id: firstCourse.id, title: firstCourse.title });
      setCertifyTab("standalone");
    } else {
      setSelectedTarget(null);
      setCertifyTab("memberships");
    }
  }, [
    studentId,
    studentDetails,
    paymentTxs,
    showModal,
    purchasedTiersList.length,
    purchasedStandaloneCourses.length,
  ]);

  // Helper to remove course numbering (e.g. "1. ", "2. ") from course names
  const cleanCourseTitle = (rawTitle?: string): string => {
    if (!rawTitle) return "";
    return rawTitle.replace(/^\s*\d+[\.\:\-\)\s]+\s*/, "").trim();
  };

  // Helper to format today's date as DD-MM-YYYY (e.g. 23-11-2026)
  const getFormattedTodayDate = (): string => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  };

  // Helper to dynamically draw text fitted within maxWidth on canvas
  const drawFittedText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    baseSize: number,
    fontFamily: string,
    maxWidth: number,
    style: string = ""
  ) => {
    let size = baseSize;
    ctx.font = `${style} ${size}px ${fontFamily}`.trim();
    while (ctx.measureText(text).width > maxWidth && size > 16) {
      size -= 2;
      ctx.font = `${style} ${size}px ${fontFamily}`.trim();
    }
    ctx.fillText(text, x, y);
  };

  // Generates the certificate image matching Reference Image 2
  const generateCertificateBlob = async (
    studentName: string,
    courseName: string,
    dateStr: string
  ): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 768;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return reject(new Error("Failed to get 2D canvas context"));
      }

      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = "/images/certificate-template.png";

      img.onload = async () => {
        try {
          // 1. Draw base certificate template (navy patterned frame, gold corners & double border, Ravishing Art butterfly logo, appreciation headings, signature)
          ctx.drawImage(img, 0, 0, 1024, 768);

          // 2. Preload fonts if available
          try {
            if (document.fonts) {
              await Promise.all([
                document.fonts.load("56px 'Alex Brush'"),
                document.fonts.load("bold 26px 'Montserrat'"),
              ]);
            }
          } catch (_) { }

          // 3. Draw Student Profile Name (in elegant cursive calligraphy)
          ctx.save();
          ctx.fillStyle = "#1a2b49";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          drawFittedText(
            ctx,
            studentName,
            512,
            365,
            56,
            "'Alex Brush', 'Dancing Script', 'Brush Script MT', 'Great Vibes', cursive",
            700,
            "italic"
          );
          ctx.restore();

          // 4. Draw Course Name (Bold deep navy - numbers stripped)
          ctx.save();
          ctx.fillStyle = "#14223d";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          drawFittedText(
            ctx,
            cleanCourseTitle(courseName),
            512,
            482,
            26,
            "'Montserrat', -apple-system, BlinkMacSystemFont, sans-serif",
            720,
            "bold"
          );
          ctx.restore();

          // 5. Draw Date (DD-MM-YYYY above the date line)
          ctx.save();
          ctx.fillStyle = "#14223d";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = "bold 17px 'Montserrat', sans-serif";
          ctx.fillText(dateStr, 305, 608);
          ctx.restore();

          // 6. Convert canvas to PNG Blob
          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve(blob);
              } else {
                reject(new Error("Canvas toBlob failed"));
              }
            },
            "image/png",
            1.0
          );
        } catch (renderErr) {
          reject(renderErr);
        }
      };

      img.onerror = () => {
        reject(new Error("Failed to load certificate template image (/images/certificate-template.png)"));
      };
    });
  };

  const handleAward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !selectedTarget) {
      setErrorMsg("Please select both a student and a membership level or standalone course.");
      return;
    }
    setIsSubmitting(true);
    setErrorMsg("");
    try {
      const studentName = selectedStudent?.name || "Student";
      // On the certificate itself, show ONLY the membership title (without level number/code) or standalone course title
      const certDisplayTitle =
        selectedTarget.type === "level"
          ? cleanCourseTitle(selectedTarget.name)
          : cleanCourseTitle(selectedTarget.title || "Resin Art Masterclass");
      const fileSlug = selectedTarget.type === "level" ? selectedTarget.code : selectedTarget.id;
      const todayDate = getFormattedTodayDate();

      // 1. Generate certificate matching Reference Image 2
      const certBlob = await generateCertificateBlob(studentName, certDisplayTitle, todayDate);

      // 2. Upload generated certificate image
      const formData = new FormData();
      formData.append("file", certBlob, `certificate_${studentId}_${fileSlug}_${Date.now()}.png`);

      let certUrl = "";
      try {
        const uploadRes = await fetch(`${API_BASE_URL}/upload/image`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          certUrl = uploadData.url;
        }
      } catch (uploadErr) {
        console.warn("Image upload fallback:", uploadErr);
      }

      // Fallback url if upload response is empty
      if (!certUrl) {
        certUrl = `/uploads/images/certificate_${studentId}_${fileSlug}.png`;
      }

      // 3. Award certificate in database
      const payload =
        selectedTarget.type === "level"
          ? {
            studentId,
            levelCode: selectedTarget.code,
            pdfUrl: certUrl,
            certificateUrl: certUrl,
            title: `${certDisplayTitle} Completion Certificate`,
          }
          : {
            studentId,
            courseId: selectedTarget.id,
            pdfUrl: certUrl,
            certificateUrl: certUrl,
            title: `${certDisplayTitle} Completion Certificate`,
          };

      const res = await fetch(`${API_BASE_URL}/certificates/award`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setShowModal(false);
        setPdfUrl("");
        await fetchData();
        setSuccessMsg(`Certificate successfully awarded to ${studentName}!`);
        setTimeout(() => setSuccessMsg(""), 4000);
      } else {
        setErrorMsg(data?.message || data?.error || "Failed to award certificate. Please try again.");
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.message || "Failed to generate certificate. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEditModal = (cert: any) => {
    const rawStudentName = cert.student?.name || cert.User?.name || "";
    const rawCourseName =
      cert.course?.title ||
      cert.Course?.title ||
      (cert.title ? cert.title.replace(/ Completion Certificate$/i, "") : "");
    setEditCert(cert);
    setEditStudentName(rawStudentName);
    setEditCourseName(cleanCourseTitle(rawCourseName));
    setEditErrorMsg("");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCert) return;
    if (!editStudentName.trim() || !editCourseName.trim()) {
      setEditErrorMsg("Please enter both student name and course name.");
      return;
    }

    setIsSavingEdit(true);
    setEditErrorMsg("");
    try {
      const studentName = editStudentName.trim();
      const courseName = cleanCourseTitle(editCourseName.trim());
      const todayDate = getFormattedTodayDate();

      // 1. Generate updated certificate image with today's date and clean course title
      const certBlob = await generateCertificateBlob(studentName, courseName, todayDate);

      // 2. Upload regenerated certificate image
      const formData = new FormData();
      formData.append(
        "file",
        certBlob,
        `certificate_${editCert.studentId || editCert.userId || "student"}_${editCert.courseId || "course"}_${Date.now()}.png`
      );

      let certUrl = "";
      try {
        const uploadRes = await fetch(`${API_BASE_URL}/upload/image`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          certUrl = uploadData.url;
        }
      } catch (uploadErr) {
        console.warn("Upload fallback on edit:", uploadErr);
      }

      if (!certUrl) {
        certUrl = `/uploads/images/certificate_${editCert.id}_${Date.now()}.png`;
      }

      // 3. Update certificate on backend (which also updates student name and sets updatedAt/createdAt to now)
      const res = await fetch(`${API_BASE_URL}/certificates/${editCert.id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          title: `${courseName} Completion Certificate`,
          certificateUrl: certUrl,
          pdfUrl: certUrl,
          studentName,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEditCert(null);
        await fetchData();
        setSuccessMsg(`Certificate updated successfully for ${studentName} with date ${todayDate}!`);
        setTimeout(() => setSuccessMsg(""), 4000);
      } else {
        setEditErrorMsg(data?.message || data?.error || "Failed to update certificate. Please try again.");
      }
    } catch (err: any) {
      console.error(err);
      setEditErrorMsg(err?.message || "Failed to update certificate. Please try again.");
    } finally {
      setIsSavingEdit(false);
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

      <main className="w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/* Actions Bar - Award Certificate on RIGHT side */}
        <div className="flex flex-wrap items-center justify-end gap-4 mb-6">
          {successMsg && (
            <span className="bg-green-500/10 border border-green-500/30 text-green-400 text-sm font-bold px-4 py-2 rounded-full flex items-center gap-2 mr-auto">
              <CheckCircle2 size={14} /> {successMsg}
            </span>
          )}
          <button
            onClick={handleOpenModal}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white font-bold transition-all shadow-md shadow-[#c4431d]/25 cursor-pointer ml-auto"
          >
            <Plus size={18} /> Award Certificate
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </div>
            <AdminTableSkeleton rows={5} cols={4} />
          </div>
        ) : (
          <>
            {/* Stats Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
              {[
                { label: "Total Awarded", value: certificates.length, color: "text-yellow-400" },
                {
                  label: "Students Certified",
                  value: new Set(certificates.map((c) => c.userId || c.studentId)).size,
                  color: "text-green-400",
                },
                {
                  label: "Courses / Levels Covered",
                  value: new Set(certificates.map((c) => c.courseId || c.levelCode || c.title)).size,
                  color: "text-blue-400",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white/95 border border-[#ecdccb] rounded-2xl p-5 shadow-[0_4px_16px_-4px_rgba(45,30,15,0.06)]"
                >
                  <p className="text-stone-500 text-xs sm:text-sm mb-1 font-bold">{stat.label}</p>
                  <p className={`text-2xl sm:text-3xl lg:text-4xl font-black ${stat.color}`}>{stat.value}</p>
                </div>
              ))}
            </div>

            {/* Certificates Table */}
            <div className="bg-white/95 border border-[#ecdccb] rounded-3xl overflow-hidden shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)]">
              <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-[#fcfaf7] border-b border-stone-200 text-xs font-bold text-stone-600 uppercase tracking-wider">
                <div className="col-span-4 sm:col-span-3">Student</div>
                <div className="col-span-4 sm:col-span-4">Course</div>
                <div className="col-span-2 sm:col-span-2">Issued</div>
                <div className="col-span-2 sm:col-span-3 text-right">Certificate & Actions</div>
              </div>

              {certificates.length === 0 ? (
                <div className="p-16 flex flex-col items-center justify-center text-center">
                  <Award size={48} className="text-stone-300 mb-4" />
                  <p className="text-stone-700 font-bold">No certificates issued yet</p>
                  <p className="text-stone-400 text-sm mt-1">Click &quot;Award Certificate&quot; to get started</p>
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {certificates.map((cert) => (
                    <div
                      key={cert.id}
                      className="grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-[#fff5ee]/60 transition-colors"
                    >
                      <div className="col-span-4 sm:col-span-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#942008] via-[#c4431d] to-[#ea580c] flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-xs">
                          {(cert.student?.name || cert.User?.name || "?").charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-stone-900 truncate">{cert.student?.name || cert.User?.name || "Student"}</p>
                          <p className="text-xs text-stone-400 truncate">{cert.student?.email || cert.User?.email || ""}</p>
                        </div>
                      </div>
                      <div className="col-span-4 sm:col-span-4">
                        <p className="font-semibold text-stone-800">
                          {cleanCourseTitle(cert.course?.title || cert.Course?.title || (cert.title ? cert.title.replace(/ Completion Certificate$/i, "") : "Course"))}
                        </p>
                        {cert.levelCode && (
                          <span className="inline-block mt-0.5 text-[10px] font-bold text-[#942008] bg-[#fde5d6] px-1.5 py-0.5 rounded">
                            {cert.levelCode} Membership
                          </span>
                        )}
                      </div>
                      <div className="col-span-2 sm:col-span-2 text-stone-500 text-sm">
                        {cert.createdAt
                          ? new Date(cert.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                          : "—"}
                      </div>
                      <div className="col-span-2 sm:col-span-3 flex items-center justify-end gap-2 flex-wrap sm:flex-nowrap">
                        {cert.pdfUrl || cert.certificateUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewCert({
                                url: getImageUrl(cert.pdfUrl || cert.certificateUrl),
                                title: cleanCourseTitle(cert.course?.title || cert.Course?.title || cert.title || "Certificate"),
                                studentName: cert.student?.name || cert.User?.name || "Student",
                              })
                            }
                            className="flex items-center gap-1.5 text-yellow-600 hover:text-yellow-700 text-xs sm:text-sm font-bold transition-colors bg-yellow-50 hover:bg-yellow-100/80 px-2.5 sm:px-3 py-1.5 rounded-lg border border-yellow-200 cursor-pointer shadow-2xs whitespace-nowrap"
                          >
                            <ExternalLink size={14} /> View Certificate
                          </button>
                        ) : (
                          <span className="text-stone-400 text-xs sm:text-sm">No Certificate</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(cert)}
                          className="flex items-center gap-1 text-stone-700 hover:text-[#942008] text-xs sm:text-sm font-bold transition-colors bg-stone-100 hover:bg-[#fff5ee] hover:border-[#f5ded0] px-2.5 sm:px-3 py-1.5 rounded-lg border border-stone-200 cursor-pointer shadow-2xs whitespace-nowrap"
                          title="Edit Student Name & Course Name"
                        >
                          <Edit2 size={13} className="text-[#c4431d]" /> Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Award Certificate Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4">
          <div className="bg-[#fcfaf7] border border-[#ecdccb] rounded-2xl sm:rounded-3xl p-4 sm:p-6 max-w-xl w-full shadow-[0_24px_60px_-15px_rgba(90,55,20,0.28)] text-stone-900 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex justify-between items-start gap-3 mb-4 sm:mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#fff5ee] to-[#f8dfd0] border border-[#ecdccb] flex items-center justify-center text-[#942008] shrink-0">
                  <Award size={20} />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-stone-900 leading-tight">
                    Award Certificate
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Recognize your student&apos;s achievement.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 hover:bg-[#f5ebe0] rounded-full text-stone-400 hover:text-[#942008] transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAward} className="space-y-4">
              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold leading-relaxed">
                  ⚠️ {errorMsg}
                </div>
              )}

              {/* 1. Select Student */}
              <div className="relative">
                <label className="block text-xs font-bold text-stone-800 mb-2">
                  Select student
                </label>
                <button
                  type="button"
                  onClick={() => setIsStudentDropdownOpen((prev) => !prev)}
                  className="w-full rounded-2xl border border-[#ecdccb] hover:border-[#d46534]/60 bg-white px-4 py-3 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#942008] via-[#c4431d] to-[#ea580c] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                      {(selectedStudent?.name || "S")
                        .split(" ")
                        .map((p: string) => p.charAt(0))
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {selectedStudent?.name || "Select a student"}
                      </p>
                      <p className="text-xs text-stone-500 truncate">
                        {selectedStudent?.email || ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-semibold text-[#b4532a]">
                      {studentLevelCode
                        ? `Level ${studentLevelCode.replace(/^L/i, "")}`
                        : "General"}
                    </span>
                    <ChevronDown
                      size={15}
                      className={`text-stone-400 transition-transform ${isStudentDropdownOpen ? "rotate-180" : ""
                        }`}
                    />
                  </div>
                </button>

                {isStudentDropdownOpen && (
                  <div className="absolute top-full left-0 right-0 mt-1.5 z-50 bg-white border border-stone-200 rounded-2xl shadow-xl p-2 max-h-64 overflow-y-auto">
                    <div className="pb-2">
                      <div className="flex items-center gap-2 bg-[#faf8f5] border border-stone-200 rounded-xl px-3 py-1.5">
                        <Search size={13} className="text-stone-400 shrink-0" />
                        <input
                          type="text"
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                          placeholder="Search student name or email..."
                          className="w-full bg-transparent text-xs text-stone-800 placeholder:text-stone-400 outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      {students
                        .filter(
                          (s) =>
                            !studentSearch.trim() ||
                            `${s.name} ${s.email}`.toLowerCase().includes(studentSearch.toLowerCase())
                        )
                        .map((s) => {
                          const isCurrent = s.id === studentId;
                          const lvl = extractLevelCode(s.membershipLevel);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setStudentId(s.id);
                                setIsStudentDropdownOpen(false);
                              }}
                              className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${isCurrent ? "bg-[#fff5ee]" : "hover:bg-stone-50"
                                }`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-stone-900 truncate">
                                  {s.name}
                                </p>
                                <p className="text-[11px] text-stone-500 truncate">{s.email}</p>
                              </div>
                              <span className="text-[11px] font-semibold text-[#b4532a] shrink-0">
                                {lvl ? `Level ${lvl.replace(/^L/i, "")}` : "General"}
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. What would you like to certify? */}
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  What would you like to certify?
                </h3>
                <p className="text-xs text-stone-500 mt-0.5 mb-3">
                  Select a purchased membership or standalone course.
                </p>

                {/* Segmented Tabs */}
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#f5ebe0]/70 border border-[#ecdccb] mb-3">
                  <button
                    type="button"
                    onClick={() => setCertifyTab("memberships")}
                    className={`py-2 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs transition-all cursor-pointer truncate ${certifyTab === "memberships"
                        ? "bg-white text-[#942008] font-bold shadow-2xs"
                        : "text-stone-600 hover:text-stone-900 font-medium"
                      }`}
                  >
                    Memberships ({purchasedTiersList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCertifyTab("standalone")}
                    className={`py-2 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs transition-all cursor-pointer truncate ${certifyTab === "standalone"
                        ? "bg-white text-[#942008] font-bold shadow-2xs"
                        : "text-stone-600 hover:text-stone-900 font-medium"
                      }`}
                  >
                    Standalone courses
                    {purchasedStandaloneCourses.length > 0
                      ? ` (${purchasedStandaloneCourses.length})`
                      : ""}
                  </button>
                </div>

                {/* Radio Cards List */}
                {loadingStudentDetails ? (
                  <div className="py-8 flex items-center justify-center gap-2 text-xs text-stone-400">
                    <Loader2 size={15} className="animate-spin text-[#c4431d]" />
                    <span>Checking student purchases...</span>
                  </div>
                ) : certifyTab === "memberships" ? (
                  <div className="space-y-2 sm:space-y-2.5 max-h-[324px] sm:max-h-[344px] overflow-y-auto pr-1">
                    {purchasedTiersList.map((tier) => {
                      const isSelected =
                        selectedTarget?.type === "level" && selectedTarget.code === tier.code;
                      return (
                        <button
                          key={tier.code}
                          type="button"
                          onClick={() =>
                            setSelectedTarget({ type: "level", code: tier.code, name: tier.name })
                          }
                          className={`w-full p-3 sm:p-3.5 rounded-2xl border text-left flex items-center justify-between gap-2.5 sm:gap-3 transition-all cursor-pointer ${isSelected
                              ? "border-[#d46534] bg-[#fff5ee]/70"
                              : "border-stone-200/90 bg-white hover:border-stone-300"
                            }`}
                        >
                          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            <span
                              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${isSelected
                                  ? "bg-[#f8dfd0] text-[#942008]"
                                  : "bg-[#f5f3ef] text-stone-700"
                                }`}
                            >
                              {tier.code}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-stone-900 truncate">
                                {tier.name}
                              </p>
                              <p className="text-xs text-stone-500">Purchased membership</p>
                            </div>
                          </div>
                          {isSelected ? (
                            <CheckCircle2 size={20} className="text-[#c4431d] shrink-0" />
                          ) : (
                            <span className="w-5 h-5 rounded-full bg-stone-300/80 shrink-0" />
                          )}
                        </button>
                      );
                    })}

                    {showAllCourses &&
                      otherLevels.map((lvl) => {
                        const isSelected =
                          selectedTarget?.type === "level" && selectedTarget.code === lvl.code;
                        return (
                          <button
                            key={lvl.code}
                            type="button"
                            onClick={() =>
                              setSelectedTarget({
                                type: "level",
                                code: lvl.code,
                                name: lvl.name || `${lvl.code} Membership`,
                              })
                            }
                            className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${isSelected
                                ? "border-[#d46534] bg-[#fff5ee]/70"
                                : "border-dashed border-stone-200 bg-white hover:border-stone-300"
                              }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${isSelected
                                    ? "bg-[#f8dfd0] text-[#942008]"
                                    : "bg-stone-100 text-stone-600"
                                  }`}
                              >
                                {lvl.code}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-stone-900 truncate">
                                  {lvl.name || lvl.code}
                                </p>
                                <p className="text-xs text-stone-400">Admin override</p>
                              </div>
                            </div>
                            {isSelected ? (
                              <CheckCircle2 size={20} className="text-[#c4431d] shrink-0" />
                            ) : (
                              <span className="w-5 h-5 rounded-full bg-stone-300/80 shrink-0" />
                            )}
                          </button>
                        );
                      })}

                    {purchasedTiersList.length === 0 && !showAllCourses && (
                      <div className="py-6 px-4 text-center rounded-2xl border border-dashed border-stone-200 bg-[#faf8f5]">
                        <p className="text-xs font-bold text-stone-700">No Purchased Memberships</p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          This student has not purchased a membership tier yet.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowAllCourses(true)}
                          className="mt-2 text-xs text-[#c4431d] font-bold hover:underline cursor-pointer"
                        >
                          Browse all memberships (Admin Override) →
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 sm:space-y-2.5 max-h-[324px] sm:max-h-[344px] overflow-y-auto pr-1">
                    {purchasedStandaloneCourses.map((c) => {
                      const isSelected =
                        selectedTarget?.type === "course" && selectedTarget.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setSelectedTarget({ type: "course", id: c.id, title: c.title })
                          }
                          className={`w-full p-3 sm:p-3.5 rounded-2xl border text-left flex items-center justify-between gap-2.5 sm:gap-3 transition-all cursor-pointer ${isSelected
                              ? "border-[#d46534] bg-[#fff5ee]/70"
                              : "border-stone-200/90 bg-white hover:border-stone-300"
                            }`}
                        >
                          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            <span
                              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${isSelected
                                  ? "bg-[#f8dfd0] text-[#942008]"
                                  : "bg-[#f5f3ef] text-stone-700"
                                }`}
                            >
                              <BookOpen size={16} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-stone-900 truncate">
                                {c.title}
                              </p>
                              <p className="text-xs text-stone-500">Purchased standalone course</p>
                            </div>
                          </div>
                          {isSelected ? (
                            <CheckCircle2 size={20} className="text-[#c4431d] shrink-0" />
                          ) : (
                            <span className="w-5 h-5 rounded-full bg-stone-300/80 shrink-0" />
                          )}
                        </button>
                      );
                    })}

                    {showAllCourses &&
                      unpurchasedStandaloneCourses.map((c) => {
                        const isSelected =
                          selectedTarget?.type === "course" && selectedTarget.id === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              setSelectedTarget({ type: "course", id: c.id, title: c.title })
                            }
                            className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${isSelected
                                ? "border-[#d46534] bg-[#fff5ee]/70"
                                : "border-dashed border-stone-200 bg-white hover:border-stone-300"
                              }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isSelected
                                    ? "bg-[#f8dfd0] text-[#942008]"
                                    : "bg-stone-100 text-stone-600"
                                  }`}
                              >
                                <BookOpen size={16} />
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-stone-900 truncate">
                                  {c.title}
                                </p>
                                <p className="text-xs text-stone-400">Admin override</p>
                              </div>
                            </div>
                            {isSelected ? (
                              <CheckCircle2 size={20} className="text-[#c4431d] shrink-0" />
                            ) : (
                              <span className="w-5 h-5 rounded-full bg-stone-300/80 shrink-0" />
                            )}
                          </button>
                        );
                      })}

                    {purchasedStandaloneCourses.length === 0 && !showAllCourses && (
                      <div className="py-6 px-4 text-center rounded-2xl border border-dashed border-stone-200 bg-[#faf8f5]">
                        <p className="text-xs font-bold text-stone-700">
                          No Purchased Standalone Courses
                        </p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          This student has not purchased any standalone course yet.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowAllCourses(true)}
                          className="mt-2 text-xs text-[#c4431d] font-bold hover:underline cursor-pointer"
                        >
                          Browse all standalone courses (Admin Override) →
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Admin Override Toggle (commented out per request)
                {(purchasedTiersList.length > 0 || purchasedStandaloneCourses.length > 0) && (
                  <div className="mt-2 text-right">
                    <button
                      type="button"
                      onClick={() => setShowAllCourses((prev) => !prev)}
                      className="text-[11px] text-stone-400 hover:text-[#c4431d] font-semibold transition-colors cursor-pointer"
                    >
                      {showAllCourses
                        ? "Hide unpurchased items"
                        : "+ Need to certify another level or course?"}
                    </button>
                  </div>
                )}
                */}
              </div>

              {/* 3. Certificate Summary Box (commented out per request)
              {selectedTarget && (
                <div className="rounded-2xl bg-[#faf7f4] border border-stone-200/80 px-4 py-3 flex items-center gap-3">
                  <FileText size={18} className="text-[#942008] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-stone-500">Certificate will be issued for</p>
                    <p className="text-sm font-bold text-stone-900 truncate">
                      {selectedTarget.type === "level"
                        ? cleanCourseTitle(selectedTarget.name)
                        : cleanCourseTitle(selectedTarget.title)}
                    </p>
                  </div>
                </div>
              )}
              */}

              {/* Modal Buttons */}
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 sm:gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-5 py-2.5 rounded-full bg-white hover:bg-[#fff5ee] text-stone-700 font-bold transition-colors border border-[#ecdccb] cursor-pointer text-xs sm:text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !studentId || !selectedTarget}
                  className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white disabled:opacity-50 font-bold transition-all shadow-md shadow-[#c4431d]/25 cursor-pointer inline-flex items-center justify-center gap-2 text-xs sm:text-sm"
                >
                  {isSubmitting ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Award size={15} />
                  )}
                  <span>{isSubmitting ? "Generating Certificate..." : "Award certificate"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Certificate Modal */}
      {editCert && (
        <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-[#ecdccb] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl text-stone-900 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-stone-100">
              <h2 className="text-xl sm:text-2xl font-black text-stone-900 flex items-center gap-2">
                <Edit2 className="text-[#c4431d]" size={22} /> Edit Certificate
              </h2>
              <button
                type="button"
                onClick={() => setEditCert(null)}
                className="p-2 hover:bg-stone-100 rounded-full text-stone-400 hover:text-stone-700 transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {editErrorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold leading-relaxed">
                  ⚠️ {editErrorMsg}
                </div>
              )}

              {/* Student Name */}
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <User size={14} className="text-[#c4431d]" /> Student Name
                </label>
                <input
                  type="text"
                  required
                  value={editStudentName}
                  onChange={(e) => setEditStudentName(e.target.value)}
                  placeholder="e.g. Shreya Shah"
                  className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-3 text-stone-900 outline-none focus:border-[#c4431d] focus:ring-2 focus:ring-[#c4431d]/20 transition-all font-medium text-xs sm:text-sm"
                />
              </div>

              {/* Course Name (No course number) */}
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <BookOpen size={14} className="text-[#c4431d]" /> Course Name (without course number)
                </label>
                <input
                  type="text"
                  required
                  value={editCourseName}
                  onChange={(e) => setEditCourseName(e.target.value)}
                  placeholder="e.g. Resin Fundamentals"
                  className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-3 text-stone-900 outline-none focus:border-[#c4431d] focus:ring-2 focus:ring-[#c4431d]/20 transition-all font-medium text-xs sm:text-sm"
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  Leading numbers (e.g. &quot;1.&quot;, &quot;2.&quot;) will automatically be stripped from the certificate.
                </p>
              </div>

              {/* Automatic Today's Date info box */}
              <div className="p-3.5 rounded-xl bg-[#fff8f3] border border-[#f5ded0] flex items-center gap-3">
                <Calendar size={18} className="text-[#c4431d] shrink-0" />
                <div className="text-xs">
                  <span className="font-bold text-stone-900">Certificate Issue Date: </span>
                  <span className="font-black text-[#942008] bg-white px-2 py-0.5 rounded border border-[#f5ded0]">
                    {getFormattedTodayDate()}
                  </span>
                  <p className="text-stone-500 text-[11px] mt-0.5">
                    Will update automatically to today&apos;s date upon saving.
                  </p>
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditCert(null)}
                  className="flex-1 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl transition-colors border border-stone-300 cursor-pointer text-xs sm:text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit || !editStudentName.trim() || !editCourseName.trim()}
                  className="flex-1 py-3 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white disabled:opacity-50 rounded-xl font-bold transition-all shadow-md shadow-[#c4431d]/25 cursor-pointer flex items-center justify-center gap-2 text-xs sm:text-sm"
                >
                  {isSavingEdit && <Loader2 size={16} className="animate-spin" />}
                  <span>{isSavingEdit ? "Updating & Regenerating..." : "Save & Update Certificate"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Certificate Preview Modal */}
      {previewCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl relative border border-stone-200">
            <div className="flex items-center justify-between pb-4 border-b border-stone-100 mb-4">
              <div>
                <h3 className="text-lg font-black text-stone-900">{previewCert.title}</h3>
                <p className="text-xs text-stone-500 font-medium">Awarded to {previewCert.studentName}</p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewCert.url}
                  download={`${previewCert.studentName}_${previewCert.title}_Certificate.png`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#fff5ee] text-[#942008] border border-[#f5ded0] rounded-xl text-xs font-bold hover:bg-[#fde5d6] transition-colors cursor-pointer shadow-2xs"
                >
                  <Download size={14} /> Download / Open
                </a>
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
