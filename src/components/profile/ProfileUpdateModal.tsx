"use client";

import React, { useState, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { API_BASE_URL } from "@/config/api";
import { uploadMediaFile } from "../../utils/uploadFile";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as Yup from "yup";
import { IndiaFlag } from "@/components/ui/IndiaFlag";
import {
  X,
  Camera,
  User,
  Mail,
  MapPin,
  Phone,
  FileText,
  Lock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Upload,
  Image as ImageIcon,
  LogOut,
  Loader2,
} from "lucide-react";

interface ProfileUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  onLogout?: () => void;
}

type ProfileFormData = {
  name: string;
  avatarUrl?: string;
  city?: string;
  phone?: string;
  bio?: string;
  password?: string;
};

const profileSchema: Yup.ObjectSchema<ProfileFormData> = Yup.object().shape({
  name: Yup.string()
    .trim()
    .required("Full name is required")
    .matches(/^[a-zA-Z\s]+$/, "Only alphabets are allowed in name")
    .min(2, "Name must be at least 2 characters"),
  avatarUrl: Yup.string().optional(),
  city: Yup.string().trim().optional(),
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
  bio: Yup.string().trim().max(500, "Bio must be under 500 characters").optional(),
  password: Yup.string()
    .optional()
    .test(
      "min-len-if-set",
      "Password must be at least 6 characters",
      (val) => !val || val.trim().length >= 6
    ),
});

const AVATAR_PRESETS = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=250&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=250&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=250&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=250&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=250&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?q=80&w=250&auto=format&fit=crop",
];

export const ProfileUpdateModal = ({ isOpen, onClose, onSuccess, onLogout }: ProfileUpdateModalProps) => {
  const { user, token, updateUser, logout } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLogout = () => {
    onClose();
    if (onLogout) {
      onLogout();
    } else if (logout) {
      logout();
    }
  };

  const [previewAvatar, setPreviewAvatar] = useState<string>(user?.avatarUrl || "");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const sanitizeInitialPhone = (ph?: string) => {
    if (!ph) return "";
    return ph.replace(/\D/g, "").slice(-10);
  };

  const {
    register,
    handleSubmit: handleFormSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ProfileFormData>({
    resolver: yupResolver(profileSchema),
    mode: "onTouched",
    defaultValues: {
      name: (user?.name && user.name !== "Admin") ? user.name : "Yug",
      avatarUrl: user?.avatarUrl || "",
      city: user?.city || "",
      phone: sanitizeInitialPhone(user?.phone),
      bio: user?.bio || "",
      password: "",
    },
  });

  const watchName = watch("name");
  const watchPhone = watch("phone");

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/[^a-zA-Z\s]/g, "");
    setValue("name", cleaned, { shouldValidate: true, shouldTouch: true });
  };

  const handlePhoneKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      ["Backspace", "Tab", "Delete", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", "Home", "End"].includes(e.key) ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      return;
    }
    const target = e.target as HTMLInputElement;
    const selectedLength = (target.selectionEnd ?? 0) - (target.selectionStart ?? 0);
    if (target.value.length >= 10 && selectedLength === 0) {
      e.preventDefault();
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 10);
    setValue("phone", digitsOnly, { shouldValidate: true, shouldTouch: true });
  };

  // Sync if user data changes
  React.useEffect(() => {
    if (user) {
      reset({
        name: (user.name && user.name !== "Admin") ? user.name : "Yug",
        avatarUrl: user.avatarUrl || "",
        city: user.city || "",
        phone: sanitizeInitialPhone(user.phone),
        bio: user.bio || "",
        password: "",
      });
      setPreviewAvatar(user.avatarUrl || "");
      setErrorMsg("");
      setSuccessMsg("");
    }
  }, [user, isOpen, reset]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg("Image must be smaller than 10MB");
      return;
    }

    setIsUploadingAvatar(true);
    setErrorMsg("");
    try {
      const storedToken = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const { url } = await uploadMediaFile(file, storedToken);
      setPreviewAvatar(url);
      setValue("avatarUrl", url);
    } catch (err: any) {
      setErrorMsg(`Avatar upload failed: ${err.message || "Unknown error"}`);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handlePresetSelect = (url: string) => {
    setPreviewAvatar(url);
    setValue("avatarUrl", url);
  };

  const onSubmitProfile = async (values: ProfileFormData) => {
    setIsSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const bodyPayload: any = {
        name: values.name.trim(),
        avatarUrl: values.avatarUrl || "",
        city: (values.city || "").trim(),
        phone: (values.phone || "").trim(),
        bio: (values.bio || "").trim(),
      };

      if (values.password && values.password.trim().length >= 6) {
        bodyPayload.password = values.password.trim();
      }

      const res = await fetch(`${API_BASE_URL}/auth/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update profile");

      // Update AuthContext & localStorage reactively
      updateUser(data.user);

      setSuccessMsg("Profile updated successfully!");
      if (onSuccess) onSuccess();

      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      console.error("Profile update error:", err);
      setErrorMsg(err.message || "Error updating profile");
    } finally {
      setIsSaving(false);
    }
  };

  return (
        <div className="fixed inset-0 z-[100] bg-stone-900/50 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#ecdccb] rounded-3xl max-w-xl w-full p-6 md:p-8 shadow-2xl relative my-8 animate-scale-up">

            {/* Header */}
              <div className="flex justify-between items-center pb-4 mb-6 border-b border-stone-200">
                <div>
                    <h2 className="text-xl font-black text-stone-900 flex items-center gap-2">
                      <User className="text-[#c4431d]" size={22} />
                      Edit Profile & Photo
                    </h2>
                      <p className="text-stone-500 text-xs mt-0.5 font-medium">
                        Update your personal details, profile picture, and account settings
                      </p>
                    </div>
                    <button
                      onClick={onClose}
                      className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 hover:text-stone-800 flex items-center justify-center transition-colors"
                    >
                      <X size={16} />
                    </button>
                </div>

                {/* Alerts */}
                {successMsg && (
                    <div className="p-3.5 mb-4 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold rounded-2xl flex items-center gap-2">
                      <CheckCircle2 size={16} /> {successMsg}
                    </div>
        )}
                    {errorMsg && (
                        <div className="p-3.5 mb-4 bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold rounded-2xl flex items-center gap-2">
                          <AlertCircle size={16} /> {errorMsg}
                        </div>
        )}

                        <form onSubmit={handleFormSubmit(onSubmitProfile)} noValidate className="space-y-5">

                          {/* Avatar Upload Section */}
                            <div className="flex flex-col sm:flex-row items-center gap-6 p-4 bg-[#fcfaf7] border border-stone-200 rounded-2xl">

                              {/* Avatar Preview + Upload Trigger */}
                              <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                                  <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-[#f5ded0] shadow-md bg-[#fde5d6] flex items-center justify-center text-3xl font-black text-[#942008]">
                                    {previewAvatar ? (
                                      <img src={previewAvatar} alt="Profile" className="w-full h-full object-cover" />
                                    ) : (
                                      <span>{((watchName || user?.name || "Y").trim().charAt(0) || "Y").toUpperCase()}</span>
                                    )}
                                  </div>

                                  {/* Camera Overlay */}
                                    <div className="absolute inset-0 rounded-full bg-stone-900/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-opacity backdrop-blur-xs">
                                      <Camera size={20} className="text-white mb-0.5" />
                                      <span className="text-xs text-white font-bold">Change</span>
                                    </div>
                                  </div>

                                  {/* Hidden File Input */}
                                  <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleFileChange}
                                    accept="image/*"
                                    className="hidden"
                                  />

                                  {/* Buttons & Presets */}
                                  <div className="flex-1 space-y-2 text-center sm:text-left">
                                    <div>
                                      <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="px-4 py-2 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-[#c4431d]/20 inline-flex items-center gap-1.5 cursor-pointer"
                                      >
                                        <Upload size={14} className="stroke-[2.5]" /> Upload Photo from Computer
                                      </button>
                                      <p className="text-xs text-stone-500 mt-1">PNG, JPG, WEBP up to 4MB</p>
                                    </div>

                                    {/* Quick Preset Avatars */}
                                    <div>
                                      <span className="text-xs text-stone-600 font-bold block mb-1.5">Or choose an artistic avatar:</span>
                                      <div className="flex gap-2 justify-center sm:justify-start flex-wrap">
                                        {AVATAR_PRESETS.map((preset, idx) => (
                                          <button
                                            key={idx}
                                            type="button"
                                            onClick={() => handlePresetSelect(preset)}
                      className={`w-8 h-8 rounded-full overflow-hidden border-2 transition-all hover:scale-110 cursor-pointer ${previewAvatar === preset ? "border-[#c4431d] scale-110 shadow-md" : "border-stone-300 opacity-70 hover:opacity-100"
                                              }`}
                                          >
                                            <img src={preset} alt={`preset-${idx}`} className="w-full h-full object-cover" />
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  </div>

                                </div>

                                {/* Form Fields */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                                  {/* Full Name */}
                                  <div>
                                    <label className="block text-xs font-bold text-stone-700 mb-1.5">Full Name *</label>
                                    <div className="relative">
                                      <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                                      <input
                                        type="text"
                                        placeholder="Your Name"
                                        value={watchName || ""}
                                        onKeyDown={handleNameKeyDown}
                                        onChange={handleNameChange}
                                        className={`w-full bg-[#fcfaf7] border rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-stone-900 font-medium focus:outline-none focus:border-[#c4431d] transition-colors ${
                                          errors.name ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                                        }`}
                                      />
                                    </div>
                                    {errors.name && (
                                      <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1" role="alert">
                                        <AlertCircle size={12} className="shrink-0" />
                                        <span>{errors.name.message}</span>
                                      </p>
                                    )}
                                  </div>

                                  {/* Email (Read only) */}
                                  <div>
                                    <label className="block text-xs font-bold text-stone-700 mb-1.5">Email Address</label>
                                    <div className="relative">
                                      <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                                      <input
                                        type="email"
                                        value={user?.email || ""}
                                        disabled
                                        className="w-full bg-stone-100 border border-stone-200 rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-stone-500 font-medium cursor-not-allowed"
                                      />
                                    </div>
                                  </div>

                                  {/* City */}
                                  <div>
                                    <label className="block text-xs font-bold text-stone-700 mb-1.5">City / Location</label>
                                    <div className="relative">
                                      <MapPin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                                      <input
                                        type="text"
                                        placeholder="e.g. Mumbai, Delhi"
                                        {...register("city")}
                                        className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-stone-900 font-medium focus:outline-none focus:border-[#c4431d] transition-colors"
                                      />
                                    </div>
                                  </div>

                                  {/* Phone */}
                                  <div>
                                    <label className="block text-xs font-bold text-stone-700 mb-1.5">Phone Number</label>
                                    <div className="relative">
                                      <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 z-10 select-none">
                                        <IndiaFlag className="w-5 h-3.5" />
                                        <span className="text-xs font-bold text-stone-700 tracking-tight">+91</span>
                                        <span className="h-4 w-px bg-stone-300 ml-0.5" />
                                      </div>
                                      <input
                                        type="tel"
                                        inputMode="numeric"
                                        maxLength={10}
                                        value={watchPhone || ""}
                                        onKeyDown={handlePhoneKeyDown}
                                        onChange={handlePhoneChange}
                                        placeholder="9876543210"
                                        className={`w-full bg-[#fcfaf7] border rounded-xl pl-[76px] pr-3.5 py-2.5 text-sm text-stone-900 font-medium focus:outline-none focus:border-[#c4431d] transition-colors ${
                                          errors.phone ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                                        }`}
                                      />
                                    </div>
                                    {errors.phone && (
                                      <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1" role="alert">
                                        <AlertCircle size={12} className="shrink-0" />
                                        <span>{errors.phone.message}</span>
                                      </p>
                                    )}
                                  </div>

                                </div>

                                {/* Bio */}
                                <div>
                                  <label className="block text-xs font-bold text-stone-700 mb-1.5">Bio / Artist Statement</label>
                                  <div className="relative">
                                    <FileText size={15} className="absolute left-3.5 top-3 text-stone-400" />
                                    <textarea
                                      rows={2}
                                      placeholder="Share your resin art journey, business goals, or artistic specialty..."
                                      {...register("bio")}
                                      className={`w-full bg-[#fcfaf7] border rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-stone-900 font-medium focus:outline-none focus:border-[#c4431d] transition-colors resize-none ${
                                        errors.bio ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                                      }`}
                                    />
                                  </div>
                                  {errors.bio && (
                                    <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1" role="alert">
                                      <AlertCircle size={12} className="shrink-0" />
                                      <span>{errors.bio.message}</span>
                                    </p>
                                  )}
                                </div>

                                {/* Change Password (Optional) */}
                                <div>
                                    <label className="block text-xs font-bold text-stone-700 mb-1.5">
                                      Change Password <span className="text-stone-400 font-normal">(Leave blank to keep current)</span>
                                    </label>
                                    <div className="relative">
                                      <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                                      <input
                                        type="password"
                                        placeholder="New password (min 6 chars)"
                                        {...register("password")}
                                        className={`w-full bg-[#fcfaf7] border rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-stone-900 font-medium focus:outline-none focus:border-[#c4431d] transition-colors ${
                                          errors.password ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                                        }`}
                                      />
                                    </div>
                                    {errors.password && (
                                      <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1" role="alert">
                                        <AlertCircle size={12} className="shrink-0" />
                                        <span>{errors.password.message}</span>
                                      </p>
                                    )}
                                </div>

                                {/* Footer Actions */}
                                  <div className="flex items-center justify-between gap-3 pt-4 border-t border-stone-200">
                                    <button
                                      type="button"
                                      onClick={handleLogout}
                                      className="px-4 py-2.5 rounded-xl border border-stone-200/90 hover:border-rose-300 bg-white hover:bg-rose-50 text-stone-700 hover:text-rose-600 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-2xs group"
                                      title="Logout"
                                    >
                                      <LogOut size={15} className="text-stone-500 group-hover:text-rose-600 transition-colors" />
                                      <span>Logout</span>
                                    </button>

                                    <div className="flex items-center gap-2 sm:gap-3">
                                      <button
                                        type="button"
                                        onClick={onClose}
                                        className="px-4 sm:px-5 py-2.5 text-xs font-bold text-stone-600 hover:text-stone-900 transition-colors cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="submit"
                                        disabled={isSaving}
                                        className="px-5 sm:px-6 py-2.5 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-[#c4431d]/20 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                                      >
                                        {isSaving && <Loader2 size={13} className="animate-spin" />}
                                        {isSaving ? "Saving..." : "Save Changes"}
                                      </button>
                                    </div>
                                  </div>

                                </form>

                              </div>
                            </div>
                            );
};
