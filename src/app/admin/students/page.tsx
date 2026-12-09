"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import { Pagination } from "@/components/ui/Pagination";
import { Shimmer } from "@/components/ui/SkeletonLoader";
import { API_BASE_URL } from "@/config/api";
import {
  Users, Search, SlidersHorizontal, ChevronDown, ChevronRight, X, Plus, Trash2, CheckCircle2,
  Circle, Star, Edit3, Trophy, Flame, IndianRupee, BookOpen, Save, UserPlus, Eye, EyeOff, Send, AlertTriangle, Loader2,
  ExternalLink, AlertCircle
} from "lucide-react";
import { useForm, type FieldErrors } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as Yup from "yup";

type AddStudentFormData = {
  name: string;
  city?: string;
  email: string;
  phone?: string;
  password: string;
};

const addStudentSchema: Yup.ObjectSchema<AddStudentFormData> = Yup.object().shape({
  name: Yup.string()
    .trim()
    .required("Full name is required")
    .matches(/^[a-zA-Z\s]+$/, "Only alphabets are allowed in name")
    .min(2, "Name must be at least 2 characters"),
  city: Yup.string().trim().optional(),
  email: Yup.string()
    .trim()
    .required("Email address is required")
    .matches(
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
      "Please enter a valid email address (e.g. name@example.com)"
    ),
  phone: Yup.string()
    .trim()
    .optional()
    .test(
      "digits-only",
      "Phone number must contain only numbers",
      (val) => !val || /^\d+$/.test(val.replace(/\s+/g, ""))
    )
    .test(
      "ten-digits",
      "Phone number must be exactly 10 digits",
      (val) => !val || val.replace(/\s+/g, "").length === 10
    ),
  password: Yup.string()
    .required("Password is required")
    .min(6, "Password must be at least 6 characters"),
});

interface Student {
  id: string;
  name: string;
  email: string;
  points: number;
  xpPoints: number;
  streak: number;
  membershipLevel: string;
  city?: string;
  lastLoginAt?: string | null;
  membershipExpiresAt?: string | null;
  skills?: any;
  badges?: any[];
  portfolios?: any[];
  milestones?: any[];
  salesRecords?: any[];
  courses?: any[];
}

export default function AdminStudents() {
  const { token, user, logout } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'milestones' | 'sales' | 'skills' | 'courses' | 'badges' | 'portfolio'>('profile');
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [lastActivityFilter, setLastActivityFilter] = useState<'any' | '24h' | '7d' | '30d' | '30d_plus' | 'never'>('any');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [draftLevelFilter, setDraftLevelFilter] = useState<string>('all');
  const [draftStatusFilter, setDraftStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [draftLastActivityFilter, setDraftLastActivityFilter] = useState<'any' | '24h' | '7d' | '30d' | '30d_plus' | 'never'>('any');
  const filterPopoverRef = useRef<HTMLDivElement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [reEngageSending, setReEngageSending] = useState(false);

  // Pagination state
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const LIMIT = 20;

  // Add Student Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', email: '', password: '', city: '', phone: '' });
  const [addError, setAddError] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [showAddPwd, setShowAddPwd] = useState(false);

  // Form states
  const [editProfile, setEditProfile] = useState<any>({});
  const [newMilestone, setNewMilestone] = useState({ name: "", completed: false });
  const [isAddingMilestone, setIsAddingMilestone] = useState(false);
  const [milestoneError, setMilestoneError] = useState("");
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [editingMilestoneName, setEditingMilestoneName] = useState("");
  const [newSale, setNewSale] = useState({ amount: "", productName: "", date: "" });
  const [skillsForm, setSkillsForm] = useState<any>({});
  const [allCourses, setAllCourses] = useState<any[]>([]);
  const [allBadges, setAllBadges] = useState<any[]>([]);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletingMilestoneId, setDeletingMilestoneId] = useState<string | null>(null);
  const [togglingMilestoneId, setTogglingMilestoneId] = useState<string | null>(null);
  const [isAddingSale, setIsAddingSale] = useState(false);
  const [deletingSaleId, setDeletingSaleId] = useState<string | null>(null);
  const [enrollingCourseId, setEnrollingCourseId] = useState<string | null>(null);
  const [awardingBadgeId, setAwardingBadgeId] = useState<string | null>(null);
  const [revokingBadgeId, setRevokingBadgeId] = useState<string | null>(null);

  const API = API_BASE_URL;
  const effectiveToken = token || (typeof window !== 'undefined' ? localStorage.getItem('token') : null);
  const headers = { Authorization: `Bearer ${effectiveToken}`, "Content-Type": "application/json" };

  // Debounce ref for search
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchStudents = useCallback(async (pg = 1, search = searchQuery, level = levelFilter) => {
    if (!effectiveToken) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const baseOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ravishingarthub.com';
      const url = new URL(`${API}/admin/students`, baseOrigin);
      url.searchParams.set('page', String(pg));
      url.searchParams.set('limit', String(LIMIT));
      if (search.trim()) url.searchParams.set('search', search.trim());
      if (level && level !== 'all') url.searchParams.set('level', level);
      // statusFilter & lastActivityFilter are client-side via lastLoginAt since backend
      // doesn't have those columns; search + level are server-side
      const res = await fetch(url.toString(), { headers });
      if (!res.ok) {
        setIsLoading(false);
        return;
      }
      const data = await res.json();
      if (data && Array.isArray(data.data)) {
        setStudents(data.data);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        setPage(pg);
      }
    } catch (err) {
      console.warn('Unable to reach students API:', err);
    }
    setIsLoading(false);
  }, [API, token, effectiveToken, searchQuery, levelFilter]); // eslint-disable-line

  const fetchAllCourses = async () => {
    if (!effectiveToken) return;
    try {
      const res = await fetch(`${API}/courses`, { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) setAllCourses(data);
    } catch (err) {
      console.warn('Unable to reach courses API:', err);
    }
  };

  const fetchAllBadges = async () => {
    if (!effectiveToken) return;
    try {
      const res = await fetch(`${API}/admin/badges`, { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) setAllBadges(data);
    } catch (err) {
      console.warn('Unable to reach badges API:', err);
    }
  };

  const [levelTiers, setLevelTiers] = useState<any[]>([]);

  const fetchLevelTiers = async () => {
    if (!effectiveToken) return;
    try {
      const res = await fetch(`${API}/admin/levels`, { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) setLevelTiers(data);
    } catch (err) {
      console.warn('Unable to reach levels API:', err);
    }
  };

  useEffect(() => {
    if (token) {
      fetchStudents(1, searchQuery);
      fetchAllCourses();
      fetchAllBadges();
      fetchLevelTiers();
    }
  }, [token]); // eslint-disable-line

  useEffect(() => {
    if (!isFilterOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsFilterOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFilterOpen]);

  // Debounced search — wait 400ms after typing before hitting API
  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      fetchStudents(1, val, levelFilter);
    }, 400);
  };

  const handlePageChange = (newPage: number) => {
    fetchStudents(newPage, searchQuery, levelFilter);
    // Scroll the list back to top
    document.getElementById('student-list-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleFilterPopover = () => {
    if (!isFilterOpen) {
      setDraftLevelFilter(levelFilter);
      setDraftStatusFilter(statusFilter);
      setDraftLastActivityFilter(lastActivityFilter);
    }
    setIsFilterOpen(prev => !prev);
  };

  const handleApplyFilters = () => {
    const levelChanged = draftLevelFilter !== levelFilter;
    setLevelFilter(draftLevelFilter);
    setStatusFilter(draftStatusFilter);
    setLastActivityFilter(draftLastActivityFilter);
    setIsFilterOpen(false);
    if (levelChanged) {
      fetchStudents(1, searchQuery, draftLevelFilter);
    }
  };

  const handleClearFilters = () => {
    const hadLevelFilter = levelFilter !== 'all';
    setDraftLevelFilter('all');
    setDraftStatusFilter('all');
    setDraftLastActivityFilter('any');
    setLevelFilter('all');
    setStatusFilter('all');
    setLastActivityFilter('any');
    if (hadLevelFilter) {
      fetchStudents(1, searchQuery, 'all');
    }
  };


  const {
    register: registerAddField,
    handleSubmit: handleAddSubmit,
    reset: resetAddForm,
    setValue: setAddValue,
    setFocus: setAddFocus,
    formState: { errors: addErrors },
  } = useForm<AddStudentFormData>({
    resolver: yupResolver(addStudentSchema),
    mode: "onTouched",
    shouldFocusError: true,
    defaultValues: {
      name: "",
      city: "",
      email: "",
      phone: "",
      password: "",
    },
  });

  const handleAddNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      ["Backspace", "Tab", "Delete", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", "Home", "End"].includes(e.key) ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    if (!/^[a-zA-Z\s]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleAddNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/[^a-zA-Z\s]/g, "");
    setAddValue("name", cleaned, { shouldValidate: true, shouldTouch: true });
  };

  const handleAddPhoneKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      ["Backspace", "Tab", "Delete", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", "Home", "End"].includes(e.key) ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    if (!/^\d$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleAddPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/\D/g, "").slice(0, 10);
    setAddValue("phone", cleaned, { shouldValidate: true, shouldTouch: true });
  };

  const onAddStudentInvalid = (errors: FieldErrors<AddStudentFormData>) => {
    const fieldOrder: (keyof AddStudentFormData)[] = ["name", "city", "email", "phone", "password"];
    const firstInvalid = fieldOrder.find((field) => Boolean(errors[field]));
    if (firstInvalid) {
      setAddFocus(firstInvalid);
    }
  };

  const handleAddStudent = async (formData: AddStudentFormData) => {
    setIsAdding(true);
    setAddError('');
    try {
      const cleanedPhone = (formData.phone || '').replace(/\D/g, '');
      const payload = {
        name: formData.name.trim(),
        city: (formData.city || '').trim(),
        email: formData.email.trim(),
        phone: cleanedPhone ? `+91${cleanedPhone}` : '',
        password: formData.password,
        role: 'student',
      };
      const res = await fetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create student');
      setShowAddModal(false);
      setAddForm({ name: '', email: '', password: '', city: '', phone: '' });
      resetAddForm({ name: '', city: '', email: '', phone: '', password: '' });
      await fetchStudents();
      showSuccess('Student added successfully!');
    } catch (err: any) {
      setAddError(err.message);
    } finally {
      setIsAdding(false);
    }
  };

  const openStudent = async (s: Student) => {
    setActiveTab('profile');
    // If basic data already has skills/milestones (full detail), use it directly
    if (s.milestones) {
      setSelectedStudent(s);
      setEditProfile({ name: s.name, points: s.points, xpPoints: s.xpPoints, streak: s.streak, membershipLevel: s.membershipLevel || 'GENERAL', city: s.city || '' });
      setSkillsForm(s.skills || { resinBasics: 0, mixing: 0, colourTheory: 0, finishing: 0, creativity: 0, professionalQuality: 0 });
      return;
    }
    // Otherwise fetch full detail (list only has lean fields now)
    try {
      const res = await fetch(`${API}/admin/students/${s.id}`, { headers });
      const full = await res.json().catch(() => null);
      if (!res.ok || !full || !full.id) {
        // Fallback safely to the lean student object instead of crashing React render on an API error payload
        setSelectedStudent(s);
        setEditProfile({ name: s.name, points: s.points, xpPoints: s.xpPoints, streak: s.streak, membershipLevel: s.membershipLevel || 'GENERAL', city: s.city || '' });
        setSkillsForm(s.skills || { resinBasics: 0, mixing: 0, colourTheory: 0, finishing: 0, creativity: 0, professionalQuality: 0 });
        return;
      }
      setSelectedStudent(full);
      setEditProfile({ name: full.name, points: full.points, xpPoints: full.xpPoints, streak: full.streak, membershipLevel: full.membershipLevel || 'GENERAL', city: full.city || '' });
      setSkillsForm(full.skills || { resinBasics: 0, mixing: 0, colourTheory: 0, finishing: 0, creativity: 0, professionalQuality: 0 });
    } catch (e) {
      console.error(e);
      setSelectedStudent(s);
      setEditProfile({ name: s.name, points: s.points, xpPoints: s.xpPoints, streak: s.streak, membershipLevel: s.membershipLevel || 'GENERAL', city: s.city || '' });
      setSkillsForm(s.skills || { resinBasics: 0, mixing: 0, colourTheory: 0, finishing: 0, creativity: 0, professionalQuality: 0 });
    }
  };

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 3000);
  };

  // Refresh selected student data
  const refreshStudent = async (id: string) => {
    try {
      const res = await fetch(`${API}/admin/students/${id}`, { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.id) {
        setSelectedStudent(data);
        setStudents(prev => prev.map(s => s.id === id ? data : s));
      }
    } catch (err) {
      console.error('Error refreshing student:', err);
    }
  };

  // Save profile
  const saveProfile = async () => {
    if (!selectedStudent) return;
    setIsSaving(true);
    try {
      await fetch(`${API}/admin/students/${selectedStudent.id}`, {
        method: 'PUT', headers,
        body: JSON.stringify(editProfile)
      });
      await refreshStudent(selectedStudent.id);
      showSuccess("Profile updated!");
    } catch (err) { console.error(err); }
    setIsSaving(false);
  };

  // Delete / Soft-delete student
  const handleDeleteStudent = async () => {
    if (!selectedStudent) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`${API}/admin/students/${selectedStudent.id}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json();
      if (res.ok) {
        showSuccess(data.message || "Student removed successfully!");
        setDeleteConfirmOpen(false);
        setSelectedStudent(null);
        await fetchStudents();
      } else {
        alert(data.message || "Failed to delete student");
      }
    } catch (err: any) {
      console.error(err);
      alert("Error deleting student: " + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  // Toggle milestone complete
  const toggleMilestone = async (milestoneId: string, currentStatus: boolean) => {
    if (!selectedStudent || togglingMilestoneId) return;
    setTogglingMilestoneId(milestoneId);
    try {
      const newStatus = !currentStatus;
      const res = await fetch(`${API}/admin/milestones/${milestoneId}`, {
        method: 'PUT', headers,
        body: JSON.stringify({ completed: newStatus, completedAt: newStatus ? new Date().toISOString() : null })
      });
      if (res.ok) {
        setSelectedStudent(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            milestones: (prev.milestones || []).map((m: any) =>
              m.id === milestoneId ? { ...m, completed: newStatus, completedAt: newStatus ? new Date().toISOString() : null } : m
            )
          };
        });
        showSuccess("Milestone updated!");
        await refreshStudent(selectedStudent.id);
      }
    } catch (err) {
      console.error('Error updating milestone:', err);
    } finally {
      setTogglingMilestoneId(null);
    }
  };

  // Update milestone name
  const updateMilestoneName = async (milestoneId: string) => {
    if (!selectedStudent || !editingMilestoneName.trim()) return;
    try {
      const trimmed = editingMilestoneName.trim();
      const res = await fetch(`${API}/admin/milestones/${milestoneId}`, {
        method: 'PUT', headers,
        body: JSON.stringify({ name: trimmed })
      });
      if (res.ok) {
        setSelectedStudent(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            milestones: (prev.milestones || []).map((m: any) =>
              m.id === milestoneId ? { ...m, name: trimmed } : m
            )
          };
        });
        setEditingMilestoneId(null);
        setEditingMilestoneName("");
        showSuccess("Milestone title updated!");
        await refreshStudent(selectedStudent.id);
      }
    } catch (err) {
      console.error('Error updating milestone title:', err);
    }
  };

  // Add milestone
  const addMilestone = async () => {
    if (!selectedStudent) return;
    const trimmed = newMilestone.name.trim();
    if (!trimmed) {
      setMilestoneError("Please enter a milestone name");
      return;
    }
    setMilestoneError("");
    setIsAddingMilestone(true);
    try {
      const res = await fetch(`${API}/admin/students/${selectedStudent.id}/milestones`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: trimmed,
          completed: newMilestone.completed,
          completedAt: newMilestone.completed ? new Date().toISOString() : null,
          order: (selectedStudent.milestones?.length || 0) + 1
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setMilestoneError(data.message || "Failed to add milestone");
        return;
      }
      setNewMilestone({ name: "", completed: false });
      setSelectedStudent(prev => {
        if (!prev) return prev;
        const currentList = prev.milestones || [];
        if (currentList.some((m: any) => m.id === data.id)) return prev;
        return {
          ...prev,
          milestones: [...currentList, data]
        };
      });
      await refreshStudent(selectedStudent.id);
      showSuccess("Milestone added!");
    } catch (err: any) {
      console.error('Error adding milestone:', err);
      setMilestoneError(err.message || "Failed to add milestone");
    } finally {
      setIsAddingMilestone(false);
    }
  };

  // Delete milestone
  const deleteMilestone = async (milestoneId: string) => {
    if (!selectedStudent || deletingMilestoneId) return;
    setDeletingMilestoneId(milestoneId);
    try {
      const res = await fetch(`${API}/admin/milestones/${milestoneId}`, { method: 'DELETE', headers });
      if (res.ok) {
        setSelectedStudent(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            milestones: (prev.milestones || []).filter((m: any) => m.id !== milestoneId)
          };
        });
        showSuccess("Milestone removed!");
        await refreshStudent(selectedStudent.id);
      }
    } catch (err) {
      console.error('Error deleting milestone:', err);
    } finally {
      setDeletingMilestoneId(null);
    }
  };

  // Add sales record
  const addSaleRecord = async () => {
    if (!selectedStudent || !newSale.amount || !newSale.productName || isAddingSale) return;
    setIsAddingSale(true);
    try {
      await fetch(`${API}/admin/students/${selectedStudent.id}/sales`, {
        method: 'POST', headers,
        body: JSON.stringify({ amount: parseFloat(newSale.amount), productName: newSale.productName, date: newSale.date || new Date().toISOString() })
      });
      setNewSale({ amount: "", productName: "", date: "" });
      await refreshStudent(selectedStudent.id);
      showSuccess("Sale record added!");
    } catch (err) {
      console.error('Error adding sale record:', err);
    } finally {
      setIsAddingSale(false);
    }
  };

  // Delete sale record
  const deleteSaleRecord = async (recordId: string) => {
    if (!selectedStudent || deletingSaleId) return;
    setDeletingSaleId(recordId);
    try {
      await fetch(`${API}/admin/sales/${recordId}`, { method: 'DELETE', headers });
      await refreshStudent(selectedStudent.id);
      showSuccess("Sale record removed!");
    } catch (err) {
      console.error('Error deleting sale record:', err);
    } finally {
      setDeletingSaleId(null);
    }
  };

  // Save skills
  const saveSkills = async () => {
    if (!selectedStudent || isSaving) return;
    setIsSaving(true);
    try {
      await fetch(`${API}/admin/students/${selectedStudent.id}/skills`, {
        method: 'PUT', headers,
        body: JSON.stringify(skillsForm)
      });
      await refreshStudent(selectedStudent.id);
      showSuccess("Skills updated!");
    } catch (err) {
      console.error('Error saving skills:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Enroll in course
  const enrollCourse = async (courseId: string) => {
    if (!selectedStudent || enrollingCourseId) return;
    setEnrollingCourseId(courseId);
    try {
      await fetch(`${API}/admin/students/${selectedStudent.id}/courses`, {
        method: 'POST', headers,
        body: JSON.stringify({ courseId, status: 'enrolled', progress: 0 })
      });
      await refreshStudent(selectedStudent.id);
      showSuccess("Student enrolled!");
    } catch (err) {
      console.error('Error enrolling course:', err);
    } finally {
      setEnrollingCourseId(null);
    }
  };

  // Award badge to student
  const awardBadgeToStudent = async (badgeId: string) => {
    if (!selectedStudent || awardingBadgeId) return;
    setAwardingBadgeId(badgeId);
    try {
      const res = await fetch(`${API}/admin/students/${selectedStudent.id}/badges`, {
        method: 'POST', headers,
        body: JSON.stringify({ badgeId })
      });
      const data = await res.json();
      if (res.status === 409) { showSuccess('Badge already awarded!'); return; }
      await refreshStudent(selectedStudent.id);
      showSuccess('Badge awarded! 🎖️');
    } catch (err) {
      console.error('Error awarding badge:', err);
    } finally {
      setAwardingBadgeId(null);
    }
  };

  // Revoke badge from student
  const revokeBadgeFromStudent = async (badgeId: string) => {
    if (!selectedStudent || revokingBadgeId) return;
    setRevokingBadgeId(badgeId);
    try {
      await fetch(`${API}/admin/students/${selectedStudent.id}/badges/${badgeId}`, {
        method: 'DELETE', headers
      });
      await refreshStudent(selectedStudent.id);
      showSuccess('Badge removed.');
    } catch (err) {
      console.error('Error revoking badge:', err);
    } finally {
      setRevokingBadgeId(null);
    }
  };

  const formatLastLogin = (dateStr?: string | null) => {
    if (!dateStr) return { text: "Never logged in", color: "text-stone-400", dot: "bg-stone-300", isInactive: true };
    const date = new Date(dateStr);
    const now = new Date();
    const diffHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 1) return { text: "Active just now", color: "text-emerald-400", dot: "bg-emerald-400 animate-pulse", isInactive: false };
    if (diffHours < 24) return { text: `Active ${diffHours}h ago`, color: "text-emerald-400", dot: "bg-emerald-400", isInactive: false };
    if (diffDays < 7) return { text: `Active ${diffDays}d ago`, color: "text-teal-400", dot: "bg-teal-400", isInactive: false };
    return { text: `Inactive ${diffDays}d ago`, color: "text-amber-400", dot: "bg-amber-400", isInactive: true };
  };

  const handleSendReengagement = async (studentId: string, studentName: string) => {
    setReEngageSending(true);
    try {
      await fetch(`${API}/admin/students/${studentId}/notifications`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "🔥 We miss you at Ravishing Art Hub!",
          message: `Hello ${studentName}, your resin journey awaits! New masterclasses and community challenges are live in your portal. Jump back in today!`
        }),
      });
      showSuccess(`Re-engagement notification sent to ${studentName}! 🚀`);
    } catch (e) {
      console.error(e);
    } finally {
      setReEngageSending(false);
    }
  };

  const matchesLastActivity = (dateStr?: string | null, filter = lastActivityFilter) => {
    if (filter === 'any') return true;
    if (filter === 'never') return !dateStr;
    if (!dateStr) return false;
    const now = new Date();
    const diffHours = Math.floor((now.getTime() - new Date(dateStr).getTime()) / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    if (filter === '24h') return diffHours < 24;
    if (filter === '7d') return diffDays < 7;
    if (filter === '30d') return diffDays < 30;
    if (filter === '30d_plus') return diffDays >= 30;
    return true;
  };

  // Client-side status & last-activity filter on current page (based on lastLoginAt)
  const filteredStudents = students.filter(s => {
    if (statusFilter !== 'all') {
      const loginStatus = formatLastLogin(s.lastLoginAt);
      if (statusFilter === 'active' && loginStatus.isInactive) return false;
      if (statusFilter === 'inactive' && !loginStatus.isInactive) return false;
    }
    return matchesLastActivity(s.lastLoginAt, lastActivityFilter);
  });

  const availableLevelTiers: Array<{ code: string; name: string; price?: string }> = levelTiers.length > 0
    ? levelTiers
    : [
        { code: 'L0', name: 'Fast Start', price: '₹499' },
        { code: 'L1', name: 'Silver', price: '₹4,999' },
        { code: 'L2', name: 'Gold', price: '₹19,999' },
        { code: 'L3', name: 'Diamond/Masters', price: '₹59,999' },
      ];

  const hasActiveFilters = levelFilter !== 'all' || statusFilter !== 'all' || lastActivityFilter !== 'any';

  const TABS = [
    { key: 'profile', label: 'Profile & XP' },
    { key: 'milestones', label: 'Milestones' },
    { key: 'sales', label: 'Sales Records' },
    { key: 'skills', label: 'Skills' },
    { key: 'courses', label: 'Courses' },
    { key: 'badges', label: '🎖️ Badges' },
    { key: 'portfolio', label: '🎨 Portfolio' },
  ];

  const skillKeys = ['resinBasics', 'mixing', 'colourTheory', 'finishing', 'creativity', 'professionalQuality'];
  const skillLabels: Record<string, string> = {
    resinBasics: 'Resin Basics', mixing: 'Mixing', colourTheory: 'Colour Theory',
    finishing: 'Finishing', creativity: 'Creativity', professionalQuality: 'Prof. Quality'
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
        <div className="flex flex-col lg:flex-row gap-4 md:gap-6 min-h-[600px] lg:h-[calc(100vh-140px)]">
          
          {/* Student List */}
          <div className="w-full lg:w-80 xl:w-[22.5rem] lg:shrink-0 bg-white border border-[#ecdccb] rounded-3xl flex flex-col relative shadow-[0_12px_32px_-12px_rgba(90,55,20,0.1)] max-h-[28rem] lg:max-h-none">
            <div className="px-4 pt-4 pb-3.5 border-b border-stone-100 space-y-3 shrink-0 rounded-t-3xl bg-white">
              <div className="flex items-center justify-between gap-2 px-0.5 relative" ref={filterPopoverRef}>
                <h2 className="text-base sm:text-lg font-black text-stone-900 tracking-tight shrink-0">
                  Students ({total})
                </h2>

                <div className="flex items-center gap-2 shrink-0">
                  <div>
                    <button
                      type="button"
                      onClick={toggleFilterPopover}
                      aria-label="Filter students"
                      aria-expanded={isFilterOpen}
                      className={`w-9 h-9 sm:w-9.5 sm:h-9.5 rounded-xl border flex items-center justify-center transition-all cursor-pointer relative ${
                        isFilterOpen || hasActiveFilters
                          ? 'bg-[#fdeee2] border-[#c4431d]/40 text-[#942008] shadow-xs'
                          : 'bg-[#fff5ee] border-[#f5ded0] text-[#c4431d] hover:bg-[#fdeee2] hover:border-[#c4431d]/40'
                      }`}
                      title="Filter students"
                    >
                      <SlidersHorizontal size={16} />
                      {hasActiveFilters && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#c4431d] ring-2 ring-white"
                        />
                      )}
                    </button>

                    {isFilterOpen && (
                      <div
                        role="dialog"
                        aria-label="Filter Students"
                        className="absolute left-0 right-0 sm:left-auto sm:right-0 top-full mt-2.5 z-50 sm:w-72 bg-white border border-[#ecdccb] rounded-2xl p-4 shadow-[0_18px_40px_-12px_rgba(90,55,20,0.22)]"
                      >
                      <div
                        aria-hidden="true"
                        className="hidden sm:block absolute -top-1.5 right-[7.35rem] w-3 h-3 rotate-45 bg-white border-l border-t border-[#ecdccb]"
                      />

                      <div className="flex items-center justify-between gap-2 mb-3.5 relative z-10">
                        <h3 className="text-sm font-black text-stone-900">Filter Students</h3>
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          className="text-xs font-bold text-[#c4431d] hover:text-[#942008] transition-colors cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>

                      <div className="space-y-3 relative z-10">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 mb-1">
                            Membership Level
                          </label>
                          <div className="relative">
                            <select
                              value={draftLevelFilter}
                              onChange={e => setDraftLevelFilter(e.target.value)}
                              className="w-full appearance-none bg-[#fcfaf7] border border-stone-200 rounded-xl pl-3 pr-8 py-2 text-xs sm:text-sm font-semibold text-stone-800 outline-none focus:bg-white focus:border-[#c4431d] focus:ring-2 focus:ring-[#c4431d]/15 transition-all cursor-pointer"
                            >
                              <option value="all">All Levels</option>
                              <option value="GENERAL">GENERAL - General Member</option>
                              {availableLevelTiers.map((lt) => (
                                <option key={lt.code} value={lt.code}>
                                  {lt.code} - {lt.name}
                                </option>
                              ))}
                            </select>
                            <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-stone-700 mb-1">
                            Activity Status
                          </label>
                          <div className="relative">
                            <select
                              value={draftStatusFilter}
                              onChange={e => setDraftStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                              className="w-full appearance-none bg-[#fcfaf7] border border-stone-200 rounded-xl pl-3 pr-8 py-2 text-xs sm:text-sm font-semibold text-stone-800 outline-none focus:bg-white focus:border-[#c4431d] focus:ring-2 focus:ring-[#c4431d]/15 transition-all cursor-pointer"
                            >
                              <option value="all">All Status</option>
                              <option value="active">Active</option>
                              <option value="inactive">Inactive</option>
                            </select>
                            <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-stone-700 mb-1">
                            Last Activity
                          </label>
                          <div className="relative">
                            <select
                              value={draftLastActivityFilter}
                              onChange={e => setDraftLastActivityFilter(e.target.value as 'any' | '24h' | '7d' | '30d' | '30d_plus' | 'never')}
                              className="w-full appearance-none bg-[#fcfaf7] border border-stone-200 rounded-xl pl-3 pr-8 py-2 text-xs sm:text-sm font-semibold text-stone-800 outline-none focus:bg-white focus:border-[#c4431d] focus:ring-2 focus:ring-[#c4431d]/15 transition-all cursor-pointer"
                            >
                              <option value="any">Any Time</option>
                              <option value="24h">Last 24 Hours</option>
                              <option value="7d">Last 7 Days</option>
                              <option value="30d">Last 30 Days</option>
                              <option value="30d_plus">30+ Days Ago</option>
                              <option value="never">Never Logged In</option>
                            </select>
                            <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none" />
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleApplyFilters}
                        className="w-full mt-4 py-2.5 px-4 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white rounded-xl text-sm font-bold shadow-md shadow-[#c4431d]/25 transition-all cursor-pointer relative z-10"
                      >
                        Apply Filters
                      </button>
                    </div>
                  )}
                </div>

                {/* Add Student Button on Filter option right side */}
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(true);
                    setAddError('');
                    resetAddForm({ name: '', city: '', email: '', phone: '', password: '' });
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 rounded-xl font-bold text-white text-xs transition-all shadow-sm shadow-[#c4431d]/20 shrink-0 cursor-pointer"
                  title="Add new student"
                >
                  <UserPlus size={14} />
                  <span>Add Student</span>
                </button>
              </div>
            </div>

              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search students..."
                  value={searchQuery}
                  onChange={e => handleSearchChange(e.target.value)}
                  className="w-full bg-[#fcfaf7] border border-stone-200 rounded-full pl-10 pr-4 py-2 text-stone-900 placeholder:text-stone-400 text-sm outline-none focus:bg-white focus:border-[#c4431d] focus:ring-2 focus:ring-[#c4431d]/15 transition-all"
                />
              </div>

              {/* Inactivity & Status Filter Tabs */}
              <div className="flex items-center flex-wrap gap-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-3.5 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                    statusFilter === 'all'
                      ? 'bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white border-transparent shadow-sm shadow-[#c4431d]/25'
                      : 'bg-[#fcfaf7] border-stone-200 text-stone-600 hover:bg-[#fff5ee] hover:border-[#f5ded0] hover:text-[#942008]'
                  }`}
                >
                  All ({total})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('active')}
                  className={`px-3.5 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                    statusFilter === 'active'
                      ? 'bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white border-transparent shadow-sm shadow-[#c4431d]/25'
                      : 'bg-[#fcfaf7] border-stone-200 text-stone-600 hover:bg-[#fff5ee] hover:border-[#f5ded0] hover:text-[#942008]'
                  }`}
                >
                  Active
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('inactive')}
                  className={`px-3.5 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                    statusFilter === 'inactive'
                      ? 'bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white border-transparent shadow-sm shadow-[#c4431d]/25'
                      : 'bg-[#fcfaf7] border-stone-200 text-stone-600 hover:bg-[#fff5ee] hover:border-[#f5ded0] hover:text-[#942008]'
                  }`}
                >
                  Inactive
                </button>
              </div>
            </div>

            <div
              id="student-list-scroll"
              className={`flex-1 overflow-y-auto divide-y divide-stone-100 [scrollbar-width:thin] [scrollbar-color:#d6d3d1_transparent] ${totalPages <= 1 ? 'rounded-b-3xl' : ''}`}
            >
              {isLoading ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="flex items-center gap-3 py-2 border-b border-stone-100 last:border-0">
                      <Shimmer className="w-10 h-10 rounded-full shrink-0" />
                      <div className="flex-1 space-y-2">
                        <Shimmer className="h-4 w-32" />
                        <Shimmer className="h-3 w-48" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="p-8 text-center text-sm text-stone-400 font-medium">No students match filter</div>
              ) : (
                filteredStudents.map(student => {
                  const lastLog = formatLastLogin(student.lastLoginAt);
                  const isSelected = selectedStudent?.id === student.id;

                  return (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => openStudent(student)}
                      className={`relative w-full text-left px-4 py-3 flex items-center gap-3 transition-colors group cursor-pointer ${
                        isSelected ? 'bg-[#fff5ee]' : 'bg-white hover:bg-[#fcfaf7]'
                      }`}
                    >
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1 bottom-1 w-1 rounded-r-full bg-[#c4431d]"
                        />
                      )}
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#942008] via-[#c4431d] to-[#ea580c] flex items-center justify-center font-bold text-sm text-white shrink-0 shadow-xs">
                        {student.name?.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-stone-900 text-sm truncate leading-snug">{student.name}</p>
                        <p className="text-xs flex items-center gap-1.5 font-medium mt-0.5 text-stone-600 truncate">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${lastLog.dot}`} />
                          <span className="truncate">{lastLog.text}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-bold uppercase tracking-wide text-[#942008] bg-[#fdeee2] border border-[#f5ded0]/80 px-2 py-0.5 rounded-md">
                          {student.membershipLevel || 'L0'}
                        </span>
                        <ChevronRight
                          size={16}
                          className={`shrink-0 transition-colors ${
                            isSelected ? 'text-[#c4431d]' : 'text-stone-400 group-hover:text-[#c4431d]'
                          }`}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="p-3 border-t border-stone-100 bg-[#fcfaf7]/80 rounded-b-3xl">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  total={total}
                  limit={LIMIT}
                  onPageChange={handlePageChange}
                  itemLabel="students"
                />
              </div>
            )}
          </div>

          {/* Main Content Area */}
          <div className="flex-1 bg-white/95 border border-[#ecdccb] rounded-3xl flex flex-col overflow-hidden shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)] min-h-[500px]">
            {!selectedStudent ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                <Users size={48} className="text-stone-300 mb-4" />
                <p className="text-stone-700 font-bold text-lg">Select a student</p>
                <p className="text-stone-400 text-sm mt-1 font-medium">Choose a student from the left to manage their data</p>
              </div>
            ) : (
              <>
                {/* Student Header */}
                <div className="p-5 sm:p-6 border-b border-stone-200/80 flex items-center justify-between flex-wrap gap-4">
                  <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-[#942008] via-[#c4431d] to-[#ea580c] flex items-center justify-center font-black text-lg sm:text-xl text-white shadow-md shrink-0">
                      {selectedStudent.name?.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg sm:text-xl font-black text-stone-900 truncate">{selectedStudent.name}</h2>
                        {(() => {
                          const logInfo = formatLastLogin(selectedStudent.lastLoginAt);
                          return (
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0 ${
                              logInfo.isInactive
                                ? 'bg-amber-50 text-amber-700 border border-amber-200/80'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${logInfo.dot}`} />
                              <span>{logInfo.text}</span>
                            </span>
                          );
                        })()}
                        <span className="text-[0.6875rem] text-stone-500 font-mono bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200/80 shrink-0">
                          ID: {selectedStudent?.id ? selectedStudent.id.slice(0, 8) : 'N/A'}...
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-stone-500 text-xs sm:text-sm font-medium mt-1 flex-wrap">
                        <span className="truncate">{selectedStudent.email}</span>
                        {selectedStudent.lastLoginAt && (
                          <>
                            <span className="text-stone-300">•</span>
                            <span className="text-stone-400 text-xs font-normal">
                              Last login: {new Date(selectedStudent.lastLoginAt).toLocaleString('en-IN')}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4 flex-wrap shrink-0">
                    {successMsg && (
                      <span className="bg-green-500/10 border border-green-500/30 text-green-400 text-sm font-bold px-4 py-2 rounded-full flex items-center gap-2">
                        <CheckCircle2 size={14} /> {successMsg}
                      </span>
                    )}

                    {/* Re-engagement Quick Action */}
                    <button
                      type="button"
                      onClick={() => handleSendReengagement(selectedStudent.id, selectedStudent.name)}
                      disabled={reEngageSending}
                      className="px-3.5 py-2 bg-[#fff5ee] hover:bg-[#fde5d6] text-[#942008] border border-[#f5ded0] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs disabled:opacity-50"
                      title="Send re-engagement push notification"
                    >
                      {reEngageSending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                      <span>{reEngageSending ? 'Sending...' : 'Send Reminder'}</span>
                    </button>

                    {/* Delete Student Quick Action */}
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmOpen(true)}
                      className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                      title="Soft delete student from software"
                    >
                      <Trash2 size={13} /> Delete Student
                    </button>

                    <div className="text-right pl-1">
                      <p className="text-[#c4431d] font-black text-base sm:text-lg font-mono">{(selectedStudent.points || 0).toLocaleString()} XP</p>
                      <p className="text-stone-500 text-xs font-semibold">🔥 {selectedStudent.streak || 0} day streak</p>
                    </div>
                  </div>
                </div>

                {/* Tabs - scrollable on mobile */}
                <div className="flex gap-1 px-4 md:px-6 pt-4 border-b border-stone-200/80 pb-0 overflow-x-auto scrollbar-none">
                  {TABS.map(tab => (
                    <button
                      key={tab.key}
                      onClick={() => setActiveTab(tab.key as any)}
                      className={`px-4 py-2.5 text-sm font-bold rounded-t-xl border-b-2 transition-all -mb-px ${
                        activeTab === tab.key
                          ? 'text-[#c4431d] border-[#c4431d] bg-[#fff5ee]'
                          : 'text-stone-600 border-transparent hover:text-stone-900 hover:bg-stone-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Tab Content */}
                <div className="flex-1 overflow-y-auto p-6">

                  {/* Profile Tab */}
                  {activeTab === 'profile' && (
                    <div className="space-y-6 max-w-xl">
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          { label: 'Full Name', key: 'name', type: 'text' },
                          { label: 'City', key: 'city', type: 'text' },
                          { label: 'Points (XP)', key: 'points', type: 'number' },
                          { label: 'XP Points', key: 'xpPoints', type: 'number' },
                          { label: 'Streak (days)', key: 'streak', type: 'number' },
                        ].map(field => (
                          <div key={field.key}>
                            <label className="block text-xs text-stone-600 mb-1.5 uppercase tracking-wider font-bold">{field.label}</label>
                            <input
                              type={field.type}
                              value={editProfile[field.key] || ''}
                              onChange={e => {
                                const val = field.type === 'number' ? Number(e.target.value) : e.target.value;
                                if (field.key === 'points' || field.key === 'xpPoints') {
                                  setEditProfile({ ...editProfile, points: Number(val), xpPoints: Number(val) });
                                } else {
                                  setEditProfile({ ...editProfile, [field.key]: val });
                                }
                              }}
                              className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-3 text-stone-900 outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors"
                            />
                          </div>
                        ))}
                        <div>
                          <label className="block text-xs text-stone-600 mb-1.5 uppercase tracking-wider font-bold">Membership Level</label>
                          <select
                            value={editProfile.membershipLevel || 'GENERAL'}
                            onChange={e => setEditProfile({ ...editProfile, membershipLevel: e.target.value })}
                            className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-3 text-stone-900 outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors"
                          >
                            <option value="GENERAL">GENERAL - General Member (Preview / Free)</option>
                            {availableLevelTiers.map((lt) => (
                              <option key={lt.code} value={lt.code}>
                                {lt.code} - {lt.name} ({lt.price || '₹499'})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <button
                          onClick={saveProfile}
                          disabled={isSaving}
                          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 disabled:opacity-50 text-white rounded-xl font-bold transition-all shadow-md shadow-[#c4431d]/25 cursor-pointer"
                        >
                          {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                          <span>{isSaving ? 'Saving...' : 'Save Profile'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteConfirmOpen(true)}
                          disabled={isDeleting}
                          className="flex items-center gap-2 px-4 py-3 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 hover:text-rose-800 disabled:opacity-50 rounded-xl font-bold text-xs transition-all cursor-pointer"
                        >
                          <Trash2 size={16} /> Delete Student
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Milestones Tab */}
                  {activeTab === 'milestones' && (
                    <div className="space-y-4">
                      <div>
                        <div className="flex gap-3">
                          <input
                            type="text"
                            placeholder="New milestone name..."
                            value={newMilestone.name}
                            onChange={e => {
                              setNewMilestone({ ...newMilestone, name: e.target.value });
                              if (milestoneError) setMilestoneError("");
                            }}
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addMilestone();
                              }
                            }}
                            className={`flex-1 bg-[#fcfaf7] border ${milestoneError ? 'border-red-400 focus:border-red-500' : 'border-stone-300 focus:border-[#c4431d]'} rounded-xl px-4 py-3 text-stone-900 placeholder:text-stone-400 outline-none focus:ring-1 focus:ring-[#c4431d]/30 transition-colors`}
                          />
                          <label className="flex items-center gap-2 text-sm text-stone-600 px-3 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newMilestone.completed}
                              onChange={e => setNewMilestone({ ...newMilestone, completed: e.target.checked })}
                              className="accent-[#c4431d]"
                            />
                            Done
                          </label>
                          <button
                            type="button"
                            onClick={addMilestone}
                            disabled={isAddingMilestone}
                            className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 disabled:opacity-50 text-white rounded-xl font-bold transition-all shadow-md shadow-[#c4431d]/25 shrink-0 cursor-pointer"
                          >
                            {isAddingMilestone ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                            <span>{isAddingMilestone ? 'Adding...' : 'Add'}</span>
                          </button>
                        </div>
                        {milestoneError && (
                          <p className="text-red-500 text-xs font-medium mt-1.5 pl-1">{milestoneError}</p>
                        )}
                      </div>

                      {(selectedStudent.milestones || []).length === 0 ? (
                        <div className="text-center text-stone-400 font-medium py-8">No milestones yet. Add one above!</div>
                      ) : (
                        <div className="space-y-2">
                          {(selectedStudent.milestones || []).map((m: any) => (
                            <div key={m.id} className={`flex items-center gap-3 p-3.5 rounded-2xl border transition-colors ${m.completed ? 'bg-emerald-50/60 border-emerald-200' : 'bg-[#fcfaf7] border-stone-200'}`}>
                              <button onClick={() => toggleMilestone(m.id, m.completed)} disabled={togglingMilestoneId === m.id} className="shrink-0 cursor-pointer disabled:opacity-50" title={m.completed ? "Mark incomplete" : "Mark complete"}>
                                {togglingMilestoneId === m.id ? (
                                  <Loader2 size={22} className="animate-spin text-[#c4431d]" />
                                ) : m.completed ? (
                                  <CheckCircle2 size={22} className="text-emerald-400" />
                                ) : (
                                  <Circle size={22} className="text-stone-400 hover:text-[#c4431d] transition-colors" />
                                )}
                              </button>

                              {editingMilestoneId === m.id ? (
                                <div className="flex-1 flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={editingMilestoneName}
                                    onChange={e => setEditingMilestoneName(e.target.value)}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') updateMilestoneName(m.id);
                                      if (e.key === 'Escape') setEditingMilestoneId(null);
                                    }}
                                    autoFocus
                                    className="flex-1 bg-white border border-[#c4431d] rounded-xl px-3 py-1.5 text-sm text-stone-900 focus:outline-none"
                                  />
                                  <button onClick={() => updateMilestoneName(m.id)} className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer">
                                    Save
                                  </button>
                                  <button onClick={() => setEditingMilestoneId(null)} className="bg-stone-200 hover:bg-stone-300 text-stone-700 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer">
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="flex-1 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className={`font-medium text-sm ${m.completed ? 'text-stone-900 line-through' : 'text-stone-900 font-medium'}`}>{m.name}</span>
                                    <button
                                      onClick={() => {
                                        setEditingMilestoneId(m.id);
                                        setEditingMilestoneName(m.name);
                                      }}
                                      className="text-stone-400 hover:text-[#c4431d] p-1 transition-colors text-xs"
                                      title="Edit Name"
                                    >
                                      ✎
                                    </button>
                                  </div>
                                  {m.completedAt && (
                                    <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-mono">
                                      {new Date(m.completedAt).toLocaleDateString('en-IN')}
                                    </span>
                                  )}
                                </div>
                              )}

                              <button onClick={() => deleteMilestone(m.id)} disabled={deletingMilestoneId === m.id} className="text-stone-400 hover:text-rose-600 transition-colors p-1 shrink-0 disabled:opacity-50 cursor-pointer" title="Delete">
                                {deletingMilestoneId === m.id ? <Loader2 size={16} className="animate-spin text-rose-500" /> : <Trash2 size={16} />}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Sales Records Tab */}
                  {activeTab === 'sales' && (
                    <div className="space-y-4">
                      <div className="flex gap-3 flex-wrap">
                        <input type="text" placeholder="Product name" value={newSale.productName} onChange={e => setNewSale({ ...newSale, productName: e.target.value })}
                          className="flex-1 min-w-[150px] bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-3 text-stone-900 placeholder:text-stone-400 outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors" />
                        <input type="number" placeholder="Amount (₹)" value={newSale.amount} onChange={e => setNewSale({ ...newSale, amount: e.target.value })}
                          className="w-36 bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-3 text-stone-900 placeholder:text-stone-400 outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors" />
                        <input type="date" value={newSale.date} onChange={e => setNewSale({ ...newSale, date: e.target.value })}
                          className="bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-3 text-stone-900 placeholder:text-stone-400 outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors" />
                        <button
                          onClick={addSaleRecord}
                          disabled={isAddingSale}
                          className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 disabled:opacity-50 text-white rounded-xl font-bold transition-all shadow-md shadow-[#c4431d]/25 shrink-0 cursor-pointer"
                        >
                          {isAddingSale ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                          <span>{isAddingSale ? 'Adding...' : 'Add Sale'}</span>
                        </button>
                      </div>

                      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs">
                        <div className="grid grid-cols-4 gap-4 px-4 py-3 bg-stone-50 text-xs font-bold text-stone-600 uppercase tracking-wider border-b border-stone-200">
                          <div>Product</div>
                          <div className="text-right">Amount</div>
                          <div>Date</div>
                          <div className="text-right">Action</div>
                        </div>
                        {(selectedStudent.salesRecords || []).length === 0 ? (
                          <div className="p-8 text-center text-stone-400 font-medium">No sales records yet.</div>
                        ) : (
                          (selectedStudent.salesRecords || []).map((s: any) => (
                            <div key={s.id} className="grid grid-cols-4 gap-4 px-4 py-4 items-center border-b border-stone-100 last:border-0 hover:bg-[#fff5ee]/60 transition-colors">
                              <div className="font-bold text-stone-900">{s.productName}</div>
                              <div className="text-right font-bold text-emerald-700 font-mono">₹{s.amount?.toLocaleString('en-IN')}</div>
                              <div className="text-stone-500 text-sm">{s.date ? new Date(s.date).toLocaleDateString('en-IN') : '-'}</div>
                              <div className="text-right">
                                <button onClick={() => deleteSaleRecord(s.id)} disabled={deletingSaleId === s.id} className="text-stone-400 hover:text-rose-600 transition-colors cursor-pointer disabled:opacity-50">
                                  {deletingSaleId === s.id ? <Loader2 size={16} className="animate-spin text-rose-500" /> : <Trash2 size={16} />}
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                        {(selectedStudent.salesRecords || []).length > 0 && (
                          <div className="px-4 py-3 bg-stone-50 flex justify-between items-center border-t border-stone-200">
                            <span className="text-stone-600 text-sm font-bold">Total Revenue</span>
                            <span className="font-black text-emerald-700 font-mono text-base">
                              ₹{(selectedStudent.salesRecords || []).reduce((s: number, r: any) => s + (r.amount || 0), 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Skills Tab */}
                  {activeTab === 'skills' && (
                    <div className="space-y-4 max-w-xl">
                      <p className="text-stone-500 text-sm font-medium">Set skill scores (0–100) that appear on the student's radar chart.</p>
                      {skillKeys.map(key => (
                        <div key={key} className="flex items-center gap-4">
                          <label className="w-36 text-sm font-bold text-stone-700 shrink-0">{skillLabels[key]}</label>
                          <input
                            type="range" min={0} max={100}
                            value={skillsForm[key] || 0}
                            onChange={e => setSkillsForm({ ...skillsForm, [key]: parseInt(e.target.value) })}
                            className="flex-1 accent-[#c4431d]"
                          />
                          <span className="w-10 text-right font-black text-[#c4431d] font-mono">{skillsForm[key] || 0}</span>
                        </div>
                      ))}
                      <button
                        onClick={saveSkills}
                        disabled={isSaving}
                        className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 disabled:opacity-50 text-white rounded-xl font-bold transition-all shadow-md shadow-[#c4431d]/25 cursor-pointer"
                      >
                        {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                        <span>{isSaving ? 'Saving...' : 'Save Skills'}</span>
                      </button>
                    </div>
                  )}

                  {/* Courses Tab */}
                  {activeTab === 'courses' && (
                    <div className="space-y-4">
                      <h3 className="text-stone-600 text-sm font-bold uppercase tracking-wider">Enrolled Courses</h3>
                      {(selectedStudent.courses || []).length === 0 ? (
                        <p className="text-stone-400 text-sm font-medium">No courses enrolled yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {(selectedStudent.courses || []).map((c: any) => (
                            <div key={c.id} className="flex items-center gap-4 p-4 bg-[#fcfaf7] border border-stone-200 rounded-2xl shadow-xs">
                              <BookOpen size={18} className="text-[#c4431d] shrink-0" />
                              <div className="flex-1">
                                <p className="font-bold text-stone-900">{c.title}</p>
                                <div className="flex items-center gap-2 mt-1">
                                  <div className="flex-1 bg-stone-200 rounded-full h-1.5">
                                    <div className="bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] h-1.5 rounded-full" style={{ width: `${c.UserCourse?.progress || 0}%` }} />
                                  </div>
                                  <span className="text-xs text-stone-500 font-medium">{c.UserCourse?.progress || 0}%</span>
                                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                                    c.UserCourse?.status === 'completed' ? 'bg-green-500/10 text-green-400' :
                                    c.UserCourse?.status === 'enrolled' ? 'bg-[#fde5d6] text-[#942008] border border-[#f5ded0]' :
                                    'bg-stone-100 text-stone-600'
                                  }`}>{c.UserCourse?.status}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <h3 className="text-stone-600 text-sm font-bold uppercase tracking-wider mt-6">Enroll in Course</h3>
                      <div className="grid grid-cols-2 gap-3">
                        {allCourses
                          .filter(c => !(selectedStudent.courses || []).find((sc: any) => sc.id === c.id))
                          .map(course => (
                            <button
                              key={course.id}
                              onClick={() => enrollCourse(course.id)}
                              disabled={enrollingCourseId === course.id}
                              className="flex items-center gap-3 p-4 bg-[#fcfaf7] border border-stone-200 hover:border-[#c4431d]/40 hover:bg-[#fff5ee]/60 rounded-2xl text-left transition-all group disabled:opacity-50 cursor-pointer"
                            >
                              {enrollingCourseId === course.id ? (
                                <Loader2 size={16} className="animate-spin text-[#c4431d] shrink-0" />
                              ) : (
                                <Plus size={16} className="text-stone-400 group-hover:text-[#c4431d] transition-colors shrink-0" />
                              )}
                              <span className="font-bold text-stone-800 group-hover:text-[#942008] transition-colors text-sm">{course.title}</span>
                            </button>
                          ))
                        }
                        {allCourses.filter(c => !(selectedStudent.courses || []).find((sc: any) => sc.id === c.id)).length === 0 && (
                          <p className="text-stone-400 text-sm col-span-2 font-medium">Student is enrolled in all available courses!</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ===== BADGES TAB ===== */}
                  {activeTab === 'badges' && (
                    <div className="space-y-6">
                      {/* Earned Badges */}
                      <div>
                        <h3 className="text-stone-900 font-bold text-base mb-3 flex items-center gap-2">
                          🎖️ Badges Earned
                          <span className="ml-1 text-xs font-bold bg-[#fde5d6] text-[#942008] border border-[#f5ded0] px-2.5 py-0.5 rounded-full">
                            {(selectedStudent.badges || []).length} badge{(selectedStudent.badges || []).length !== 1 ? 's' : ''}
                          </span>
                        </h3>
                        {(selectedStudent.badges || []).length === 0 ? (
                          <div className="p-6 bg-[#fcfaf7] border border-stone-200 rounded-2xl text-center">
                            <p className="text-stone-500 text-sm font-medium">No badges awarded yet.</p>
                            <p className="text-stone-400 text-xs mt-1 font-medium">Award badges from the list below.</p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                            {(selectedStudent.badges || []).map((badge: any) => (
                              <div
                                key={badge.id}
                                className="flex flex-col items-center p-4 bg-[#fff5ee] border border-[#f5ded0] rounded-2xl text-center relative group shadow-xs"
                              >
                                <span className="text-3xl mb-2">{badge.icon || '🏅'}</span>
                                <p className="text-stone-900 text-xs font-bold leading-tight">{badge.name}</p>
                                {badge.description && (
                                  <p className="text-stone-500 text-xs mt-1 leading-snug">{badge.description}</p>
                                )}
                                <button
                                  onClick={() => revokeBadgeFromStudent(badge.id)}
                                  disabled={revokingBadgeId === badge.id}
                                  className="mt-3 text-xs px-2.5 py-1 bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100 font-bold shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1"
                                >
                                  {revokingBadgeId === badge.id && <Loader2 size={12} className="animate-spin text-rose-600" />}
                                  <span>Revoke</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-stone-900 font-bold text-base flex items-center gap-2">
                            ➕ Award a Badge
                          </h3>
                          <Link
                            href="/admin/badges"
                            className="text-xs font-bold text-[#c4431d] hover:text-[#942008] flex items-center gap-1"
                          >
                            ⚙️ Add / Edit Master Badges →
                          </Link>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                          {allBadges
                            .filter(b => !(selectedStudent.badges || []).find((sb: any) => sb.id === b.id))
                            .map((badge: any) => (
                              <button
                                key={badge.id}
                                onClick={() => awardBadgeToStudent(badge.id)}
                                disabled={awardingBadgeId === badge.id}
                                className="flex flex-col items-center p-4 bg-[#fcfaf7] border border-stone-200 hover:border-[#c4431d]/40 hover:bg-[#fff5ee]/60 rounded-2xl text-center transition-all group shadow-xs disabled:opacity-50 cursor-pointer"
                              >
                                <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">{badge.icon || '🏅'}</span>
                                <p className="text-stone-800 text-xs font-bold leading-tight group-hover:text-[#942008] transition-colors">{badge.name}</p>
                                {badge.description && (
                                  <p className="text-stone-500 text-xs mt-1 leading-snug">{badge.description}</p>
                                )}
                                <span className="mt-2 text-xs px-2.5 py-0.5 bg-[#fde5d6] text-[#942008] border border-[#f5ded0] rounded-full opacity-0 group-hover:opacity-100 transition-opacity font-bold flex items-center gap-1">
                                  {awardingBadgeId === badge.id ? (
                                    <>
                                      <Loader2 size={11} className="animate-spin text-[#942008]" />
                                      <span>Awarding...</span>
                                    </>
                                  ) : (
                                    'Click to Award'
                                  )}
                                </span>
                              </button>
                            ))}
                          {allBadges.filter(b => !(selectedStudent.badges || []).find((sb: any) => sb.id === b.id)).length === 0 && (
                            <p className="text-stone-400 text-sm col-span-3 font-medium">🎉 Student has all available badges!</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ===== PORTFOLIO TAB ===== */}
                  {activeTab === 'portfolio' && (
                    <div className="space-y-6">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-stone-900 font-bold text-base flex items-center gap-2">
                          🎨 Student Portfolio Artworks
                          <span className="ml-1 text-xs font-bold bg-[#fde5d6] text-[#942008] border border-[#f5ded0] px-2.5 py-0.5 rounded-full">
                            {(selectedStudent.portfolios || []).length} project{(selectedStudent.portfolios || []).length !== 1 ? 's' : ''}
                          </span>
                        </h3>
                        <Link
                          href="/admin/mentoring"
                          className="text-xs font-bold text-[#c4431d] hover:text-[#942008] flex items-center gap-1"
                        >
                          Go to Mentoring Review Center →
                        </Link>
                      </div>

                      {(selectedStudent.portfolios || []).length === 0 ? (
                        <div className="p-8 bg-[#fcfaf7] border border-stone-200 rounded-2xl text-center">
                          <p className="text-stone-500 text-sm font-medium">No portfolio artworks uploaded by this student yet.</p>
                          <p className="text-stone-400 text-xs mt-1 font-medium">Artworks submitted by the student will show up here and in the Mentoring Center.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {(selectedStudent.portfolios || []).map((item: any) => (
                            <div
                              key={item.id}
                              className="bg-[#fcfaf7] border border-stone-200/90 rounded-2xl overflow-hidden shadow-xs hover:border-[#c4431d]/40 transition-all flex flex-col"
                            >
                              <div className="h-44 w-full bg-stone-100 relative overflow-hidden flex items-center justify-center">
                                {item.imageUrl?.toLowerCase().includes('.mp4') || item.imageUrl?.toLowerCase().includes('/video/') ? (
                                  <video src={item.imageUrl} controls className="w-full h-full object-cover" />
                                ) : (
                                  <img
                                    src={item.imageUrl}
                                    alt={item.title}
                                    className="w-full h-full object-cover"
                                  />
                                )}
                                <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/90 backdrop-blur-xs text-[#942008] shadow-2xs">
                                  {item.technique || "Resin Artwork"}
                                </span>
                              </div>
                              <div className="p-4 flex-1 flex flex-col justify-between">
                                <div>
                                  <h4 className="font-bold text-stone-900 text-sm truncate">{item.title}</h4>
                                  <p className="text-xs text-stone-400 mt-0.5">
                                    Submitted {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'recently'}
                                  </p>
                                  {item.feedback && (
                                    <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50/80 border border-amber-200/70 text-xs text-amber-900">
                                      <span className="font-bold block text-[11px] text-amber-800 uppercase tracking-wide">Mentor Feedback:</span>
                                      <p className="mt-0.5">{item.feedback}</p>
                                    </div>
                                  )}
                                </div>
                                <div className="mt-3 pt-3 border-t border-stone-200/70 flex items-center justify-between">
                                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                                    item.feedback ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                                  }`}>
                                    {item.feedback ? '✓ Reviewed' : '⏳ Pending Review'}
                                  </span>
                                  <a
                                    href={item.imageUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs font-bold text-[#c4431d] hover:text-[#942008] flex items-center gap-1 cursor-pointer"
                                  >
                                    <span>View Media</span>
                                    <ExternalLink size={12} />
                                  </a>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-[#ecdccb] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl text-stone-900 max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl sm:text-2xl font-black text-stone-900 flex items-center gap-3">
                <UserPlus className="text-[#c4431d]" /> Add New Student
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-full bg-stone-100 text-stone-500 hover:bg-stone-200 hover:text-stone-900 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {addError && (
              <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0 text-rose-500" />
                <span>{addError}</span>
              </div>
            )}

            <form onSubmit={handleAddSubmit(handleAddStudent, onAddStudentInvalid)} noValidate>
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Student Name"
                      {...registerAddField("name")}
                      onKeyDown={handleAddNameKeyDown}
                      onChange={handleAddNameChange}
                      className={`w-full bg-[#fcfaf7] border rounded-xl px-4 py-3 text-stone-900 outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors text-sm ${
                        addErrors.name ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                      }`}
                    />
                    {addErrors.name && (
                      <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1.5" role="alert">
                        <AlertCircle size={13} className="shrink-0 text-rose-500" />
                        <span>{addErrors.name.message}</span>
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">
                      City
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Mumbai"
                      {...registerAddField("city")}
                      className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-3 text-stone-900 outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      placeholder="student@example.com"
                      {...registerAddField("email")}
                      className={`w-full bg-[#fcfaf7] border rounded-xl px-4 py-3 text-stone-900 outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors text-sm ${
                        addErrors.email ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                      }`}
                    />
                    {addErrors.email && (
                      <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1.5" role="alert">
                        <AlertCircle size={13} className="shrink-0 text-rose-500" />
                        <span>{addErrors.email.message}</span>
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">
                      Phone
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="9876543210"
                      {...registerAddField("phone")}
                      onKeyDown={handleAddPhoneKeyDown}
                      onChange={handleAddPhoneChange}
                      className={`w-full bg-[#fcfaf7] border rounded-xl px-4 py-3 text-stone-900 outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors text-sm ${
                        addErrors.phone ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                      }`}
                    />
                    {addErrors.phone && (
                      <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1.5" role="alert">
                        <AlertCircle size={13} className="shrink-0 text-rose-500" />
                        <span>{addErrors.phone.message}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showAddPwd ? 'text' : 'password'}
                      placeholder="Min. 6 characters"
                      {...registerAddField("password")}
                      className={`w-full bg-[#fcfaf7] border rounded-xl px-4 py-3 pr-12 text-stone-900 outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors text-sm ${
                        addErrors.password ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowAddPwd(v => !v)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 transition-colors"
                    >
                      {showAddPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {addErrors.password && (
                    <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1.5" role="alert">
                      <AlertCircle size={13} className="shrink-0 text-rose-500" />
                      <span>{addErrors.password.message}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-4 mt-6">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAdding}
                  className="flex-1 py-3 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 disabled:opacity-50 text-white rounded-xl font-bold transition-all shadow-md shadow-[#c4431d]/25 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isAdding ? <><Loader2 size={16} className="animate-spin" /> Creating...</> : <><UserPlus size={16} /> Create Student</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmOpen && selectedStudent && (
        <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-rose-200 rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl space-y-4 animate-in zoom-in-95 duration-150 text-stone-900">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 mx-auto">
              <Trash2 size={24} />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-xl font-black text-stone-900">Delete Student Account?</h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Are you sure you want to soft delete <strong className="text-stone-900">{selectedStudent.name}</strong> (<span className="text-[#c4431d] font-mono font-bold">{selectedStudent.email}</span>)?
              </p>
              <p className="text-xs text-rose-400/90 bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-xl text-left">
                ⚠️ Soft-deleting will remove this student from active student lists, leaderboards, feeds, attendance, and all software modules while preserving safe data audit history.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteStudent}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs transition-colors cursor-pointer shadow-lg shadow-rose-600/30 flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isDeleting ? <><Loader2 size={14} className="animate-spin" /> Deleting...</> : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
