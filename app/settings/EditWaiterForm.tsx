"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/components/providers";
import { RefreshCwIcon, XIcon } from "lucide-react";

interface Waiter {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "MANAGER" | "COUNTER" | "WAITER";
  isActive: boolean;
  pin?: string;
  employeeId?: string;
  phoneNumber?: string;
  shift?: string;
}

interface EditWaiterFormProps {
  waiter: Waiter;
  onCancel: () => void;
  onSaved: () => void;
}

export function EditWaiterForm({ waiter, onCancel, onSaved }: EditWaiterFormProps) {
  const [formData, setFormData] = useState({
    name: waiter.name || "",
    employeeId: waiter.employeeId || "",
    phoneNumber: waiter.phoneNumber || "",
    shift: waiter.shift || "",
    pin: waiter.pin || "",
    isActive: waiter.isActive ?? true,
  });

  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  // Escape key closes the modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  const handleGeneratePin = () => {
    const randomPin = Math.floor(1000 + Math.random() * 9000).toString();
    setFormData((prev) => ({ ...prev, pin: randomPin }));
    toast({ title: "New 4-digit PIN generated!", tone: "success" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast({ title: "Full Name is required", tone: "danger" });
      return;
    }

    if (formData.pin && (formData.pin.replace(/\D/g, "").length !== 4)) {
      toast({ title: "PIN must be exactly 4 digits", tone: "danger" });
      return;
    }

    try {
      setIsSaving(true);
      const res = await fetch(`/api/users/${waiter.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          employeeId: formData.employeeId || null,
          phoneNumber: formData.phoneNumber || null,
          shift: formData.shift || null,
          pin: formData.pin ? formData.pin.replace(/\D/g, "") : null,
          isActive: formData.isActive,
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to update waiter");
      }

      toast({ title: "Waiter updated successfully", tone: "success" });
      onSaved();
    } catch (err: any) {
      toast({ title: err.message || "Error updating waiter", tone: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div>
            <h3 className="text-lg font-bold text-slate-800">Edit Waiter: <span className="text-indigo-600 font-semibold">{waiter.name}</span></h3>
            <p className="text-xs text-slate-500 mt-0.5">Manage permissions, shifts, and sign-in credentials.</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
            aria-label="Close modal"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Full Name *</label>
                <input
                  required
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm border border-slate-200 bg-slate-50/50 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  placeholder="e.g. John Doe"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Employee ID / Number</label>
                <input
                  type="text"
                  value={formData.employeeId}
                  onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm border border-slate-200 bg-slate-50/50 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  placeholder="e.g. EMP-005"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Phone Number</label>
                <input
                  type="text"
                  value={formData.phoneNumber}
                  onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm border border-slate-200 bg-slate-50/50 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  placeholder="e.g. 555-0123"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Shift / Role</label>
                <input
                  type="text"
                  value={formData.shift}
                  onChange={(e) => setFormData({ ...formData, shift: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm border border-slate-200 bg-slate-50/50 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                  placeholder="e.g. Evening Shift"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Login PIN (4-Digits)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={formData.pin}
                    onChange={(e) => setFormData({ ...formData, pin: e.target.value.replace(/\D/g, "") })}
                    className="flex-1 px-4 py-2.5 text-sm font-mono tracking-widest border border-slate-200 bg-slate-50/50 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                    placeholder="e.g. 1234"
                  />
                  <button
                    type="button"
                    onClick={handleGeneratePin}
                    className="flex items-center justify-center gap-2 px-3.5 border border-slate-200 hover:border-indigo-500 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/50 rounded-xl text-sm transition-all"
                    title="Generate Random PIN"
                  >
                    <RefreshCwIcon className="w-4 h-4" />
                    <span className="hidden sm:inline font-medium">Generate</span>
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">Waiters use this PIN to sign in to the mobile order-taking app.</p>
              </div>

              <div className="space-y-1.5 flex flex-col justify-end pb-1">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Account Status</label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                      formData.isActive ? "bg-emerald-500" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        formData.isActive ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                  <span className={`text-sm font-medium ${formData.isActive ? "text-emerald-600 font-semibold" : "text-slate-500 font-medium"}`}>
                    {formData.isActive ? "Active (Can access system)" : "Inactive (Access blocked)"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-100">
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 bg-slate-900 hover:bg-slate-850 hover:shadow-md disabled:bg-slate-400 text-white text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-2"
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
