"use client";

import { useState } from "react";
import { useToast } from "@/components/providers";

export function AddAdminForm({ onCancel, onSaved }: { onCancel: () => void, onSaved: () => void }) {
  const [formData, setFormData] = useState({
    name: "",
    username: "",
    email: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
    role: "MANAGER",
    image: ""
  });
  
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const getPasswordStrength = (pass: string) => {
    let strength = 0;
    if (pass.length > 7) strength += 1;
    if (pass.match(/[A-Z]/)) strength += 1;
    if (pass.match(/[0-9]/)) strength += 1;
    if (pass.match(/[^A-Za-z0-9]/)) strength += 1;
    return strength;
  };

  const strength = getPasswordStrength(formData.password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      toast({ title: "Passwords do not match", tone: "danger" });
      return;
    }

    if (strength < 3) {
      toast({ title: "Please choose a stronger password", tone: "danger" });
      return;
    }

    try {
      setIsSaving(true);
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          username: formData.username,
          email: formData.email,
          phoneNumber: formData.phoneNumber,
          password: formData.password,
          role: formData.role,
          image: formData.image
        })
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to save admin");
      }

      toast({ title: "Admin added successfully", tone: "success" });
      
      // Reset form so they can add another
      setFormData({
        name: "",
        username: "",
        email: "",
        phoneNumber: "",
        password: "",
        confirmPassword: "",
        role: "MANAGER",
        image: ""
      });

      onSaved();
    } catch (e: any) {
      toast({ title: e.message || "Error adding admin", tone: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300">
      <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
        <h3 className="text-xl font-bold text-slate-800">Add New Admin</h3>
        <button type="button" onClick={onCancel} className="text-slate-500 hover:text-slate-700 text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors">
          Close
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Full Name *</label>
            <input 
              required
              type="text" 
              value={formData.name} 
              onChange={e => setFormData({...formData, name: e.target.value})}
              className="w-full px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Username *</label>
            <input 
              required
              type="text" 
              value={formData.username} 
              onChange={e => setFormData({...formData, username: e.target.value})}
              className="w-full px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Email Address *</label>
            <input 
              required
              type="email" 
              value={formData.email} 
              onChange={e => setFormData({...formData, email: e.target.value})}
              className="w-full px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Phone Number</label>
            <input 
              type="text" 
              value={formData.phoneNumber} 
              onChange={e => setFormData({...formData, phoneNumber: e.target.value})}
              className="w-full px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Role / Permission *</label>
            <select 
              required
              value={formData.role} 
              onChange={e => setFormData({...formData, role: e.target.value})}
              className="w-full px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all bg-white"
            >
              <option value="MANAGER">Manager (Cannot manage admins)</option>
              <option value="COUNTER">Counter (Cannot manage admins/waiters)</option>
              <option value="SUPER_ADMIN">Super Admin (Full Access)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Profile Image URL (Optional)</label>
            <input 
              type="url" 
              value={formData.image} 
              onChange={e => setFormData({...formData, image: e.target.value})}
              placeholder="https://..."
              className="w-full px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Password *</label>
            <input 
              required
              type="password" 
              value={formData.password} 
              onChange={e => setFormData({...formData, password: e.target.value})}
              className="w-full px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
            />
            {formData.password && (
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden flex">
                  <div className={`h-full ${strength >= 1 ? 'bg-red-500' : 'bg-transparent'} flex-1 border-r border-white/50`} />
                  <div className={`h-full ${strength >= 2 ? 'bg-orange-500' : 'bg-transparent'} flex-1 border-r border-white/50`} />
                  <div className={`h-full ${strength >= 3 ? 'bg-yellow-500' : 'bg-transparent'} flex-1 border-r border-white/50`} />
                  <div className={`h-full ${strength >= 4 ? 'bg-green-500' : 'bg-transparent'} flex-1`} />
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  {strength < 2 ? "Weak" : strength === 2 ? "Fair" : strength === 3 ? "Good" : "Strong"}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Confirm Password *</label>
            <input 
              required
              type="password" 
              value={formData.confirmPassword} 
              onChange={e => setFormData({...formData, confirmPassword: e.target.value})}
              className={`w-full px-4 py-2 text-sm border rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all ${
                formData.confirmPassword && formData.password !== formData.confirmPassword 
                ? 'border-red-400 bg-red-50' 
                : 'border-slate-300'
              }`}
            />
            {formData.confirmPassword && formData.password !== formData.confirmPassword && (
              <p className="text-xs text-red-500">Passwords do not match</p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
          <button 
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button 
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2"
          >
            {isSaving ? "Saving..." : "Add Admin"}
          </button>
        </div>
      </form>
    </div>
  );
}
