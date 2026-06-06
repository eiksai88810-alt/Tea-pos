"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PlusIcon, TrashIcon, EditIcon } from "lucide-react";
import { useToast } from "@/components/providers";
import { AddAdminForm } from "./AddAdminForm";
import { EditWaiterForm } from "./EditWaiterForm";
import { EditAdminForm } from "./EditAdminForm";

type User = {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "MANAGER" | "COUNTER" | "WAITER";
  isActive: boolean;
  pin?: string;
  employeeId?: string;
  phoneNumber?: string;
  shift?: string;
  username?: string | null;
  image?: string | null;
  sessions?: { id: string; userAgent: string | null; ipAddress: string | null; createdAt: Date }[];
};

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<"admins" | "waiters" | "audit">("admins");
  const [isAddingWaiters, setIsAddingWaiters] = useState(false);
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);
  const [editingWaiter, setEditingWaiter] = useState<User | null>(null);
  const [editingAdmin, setEditingAdmin] = useState<User | null>(null);
  
  // Search and Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: authData } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      return res.json();
    },
  });

  const currentUserRole = authData?.user?.role;

  const { data: usersData, isLoading: isLoadingUsers } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await fetch("/api/users");
      if (!res.ok) throw new Error("Failed to fetch users");
      return res.json();
    },
  });

  const users: User[] = usersData?.data || [];
  
  // Filter admins
  const admins = users.filter((u) => u.role !== "WAITER").filter(admin => {
    const matchesSearch = admin.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          admin.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === "ALL" || admin.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const waiters = users.filter((u) => u.role === "WAITER");

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete user");
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast({ title: "User deleted successfully", tone: "success" });
    } catch {
      toast({ title: "Error deleting user", tone: "danger" });
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete session");
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast({ title: "Session deleted successfully", tone: "success" });
    } catch {
      toast({ title: "Error deleting session", tone: "danger" });
    }
  };

  const canManageAdmins = currentUserRole === "SUPER_ADMIN";
  const canManageWaiters = currentUserRole === "SUPER_ADMIN" || currentUserRole === "MANAGER";

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings & Management</h1>
          <p className="text-sm text-slate-500">Configure roles, access and view audit logs.</p>
        </div>
      </div>

      <div className="flex space-x-1 bg-slate-100 p-1 rounded-xl w-fit">
        <button
          onClick={() => setActiveTab("admins")}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
            activeTab === "admins" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
          }`}
        >
          Administrators
        </button>
        <button
          onClick={() => setActiveTab("waiters")}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
            activeTab === "waiters" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
          }`}
        >
          Waiters
        </button>
        <button
          onClick={() => setActiveTab("audit")}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
            activeTab === "audit" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
          }`}
        >
          Audit Logs
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/60 p-6">
        {activeTab === "admins" && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-semibold text-slate-900">Admin Roles</h2>
              {canManageAdmins && !isAddingAdmin && (
                <button 
                  onClick={() => setIsAddingAdmin(true)}
                  className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm"
                >
                  <PlusIcon className="w-4 h-4" /> Add Admin
                </button>
              )}
            </div>

            {isAddingAdmin ? (
              <AddAdminForm 
                onCancel={() => setIsAddingAdmin(false)}
                onSaved={() => {
                  setIsAddingAdmin(false);
                  queryClient.invalidateQueries({ queryKey: ["users"] });
                }}
              />
            ) : (
              <>
                <div className="flex flex-col sm:flex-row gap-4 mb-6">
                  <input 
                    type="text"
                    placeholder="Search by name or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="flex-1 px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  />
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="w-full sm:w-48 px-4 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all bg-white"
                  >
                    <option value="ALL">All Roles</option>
                    <option value="SUPER_ADMIN">Super Admin</option>
                    <option value="MANAGER">Manager</option>
                    <option value="COUNTER">Counter</option>
                  </select>
                </div>
                
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-sm min-w-[600px]">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-4 font-medium">Name</th>
                    <th className="px-6 py-4 font-medium">Email</th>
                    <th className="px-6 py-4 font-medium">Role</th>
                    <th className="px-6 py-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {admins.map((admin) => (
                    <tr key={admin.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 font-medium text-slate-900">{admin.name}</td>
                      <td className="px-6 py-4 text-slate-500">{admin.email}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {admin.role.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {canManageAdmins && (
                          <div className="flex justify-end gap-2">
                            <button 
                              onClick={() => setEditingAdmin(admin)}
                              className="p-2 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition-colors"
                            >
                              <EditIcon className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => {
                                if (confirm("Are you sure you want to delete this admin?")) {
                                  handleDelete(admin.id);
                                }
                              }}
                              className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {admins.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-slate-500">
                        No administrators found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            </>
            )}

            {editingAdmin && (
              <EditAdminForm
                admin={editingAdmin}
                onCancel={() => setEditingAdmin(null)}
                onSaved={() => {
                  setEditingAdmin(null);
                  queryClient.invalidateQueries({ queryKey: ["users"] });
                }}
              />
            )}
          </div>
        )}

        {activeTab === "waiters" && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-semibold text-slate-900">Waiters</h2>
              {canManageWaiters && !isAddingWaiters && (
                <button 
                  onClick={() => setIsAddingWaiters(true)}
                  className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors"
                >
                  <PlusIcon className="w-4 h-4" /> Add Waiter
                </button>
              )}
            </div>
            
            {isAddingWaiters ? (
              <AddWaitersForm 
                onCancel={() => setIsAddingWaiters(false)} 
                onSaved={() => {
                  setIsAddingWaiters(false);
                  queryClient.invalidateQueries({ queryKey: ["users"] });
                }} 
              />
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4 font-medium">Name</th>
                      <th className="px-6 py-4 font-medium">Details</th>
                      <th className="px-6 py-4 font-medium">PIN</th>
                      <th className="px-6 py-4 font-medium">Active Mobile Sessions</th>
                      <th className="px-6 py-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {waiters.map((waiter: any) => (
                      <tr key={waiter.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-slate-900">{waiter.name}</td>
                        <td className="px-6 py-4 text-slate-500">
                          <div className="text-xs">
                            {waiter.employeeId && <div><span className="font-medium">ID:</span> {waiter.employeeId}</div>}
                            {waiter.phoneNumber && <div><span className="font-medium">Phone:</span> {waiter.phoneNumber}</div>}
                            {waiter.shift && <div><span className="font-medium">Shift:</span> {waiter.shift}</div>}
                            {!waiter.employeeId && !waiter.phoneNumber && !waiter.shift && <span className="text-slate-400 italic">No extra details</span>}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                        <span className="font-mono bg-slate-100 px-2 py-1 rounded text-slate-700 tracking-widest">{waiter.pin || "N/A"}</span>
                      </td>
                      <td className="px-6 py-4">
                        {waiter.sessions && waiter.sessions.length > 0 ? (
                          <div className="space-y-2">
                            {waiter.sessions.map((session: any) => (
                              <div key={session.id} className="flex items-center justify-between bg-indigo-50/50 p-2 rounded-lg text-xs border border-indigo-100">
                                <div>
                                  <div className="font-medium text-indigo-900 truncate max-w-[150px]" title={session.userAgent || "Unknown Device"}>{session.userAgent || "Unknown Device"}</div>
                                  <div className="text-indigo-500/70">{session.ipAddress || "Unknown IP"}</div>
                                </div>
                                <button 
                                  onClick={() => handleDeleteSession(session.id)}
                                  className="text-red-600 hover:bg-red-100 p-1 rounded transition-colors"
                                  title="Force Logout"
                                >
                                  <TrashIcon className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs italic">No active sessions</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {canManageWaiters && (
                          <div className="flex justify-end gap-2">
                            <button 
                              onClick={() => setEditingWaiter(waiter)}
                              className="p-2 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition-colors"
                            >
                              <EditIcon className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => {
                                if (confirm("Are you sure you want to delete this waiter?")) {
                                  handleDelete(waiter.id);
                                }
                              }}
                              className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {waiters.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                        No waiters found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            )}

            {editingWaiter && (
              <EditWaiterForm
                waiter={editingWaiter}
                onCancel={() => setEditingWaiter(null)}
                onSaved={() => {
                  setEditingWaiter(null);
                  queryClient.invalidateQueries({ queryKey: ["users"] });
                }}
              />
            )}
          </div>
        )}

        {activeTab === "audit" && (
          <AuditLogsTab />
        )}
      </div>
    </div>
  );
}

function AuditLogsTab() {
  const { data, isLoading } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: async () => {
      const res = await fetch("/api/audit/logs");
      if (!res.ok) throw new Error("Failed to fetch logs");
      return res.json();
    },
  });

  const logs = data?.data || [];

  return (
    <div>
      <h2 className="text-lg font-semibold text-slate-900 mb-6">Audit Logs</h2>
      
      {isLoading ? (
        <div className="text-center py-8 text-slate-500">Loading logs...</div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 font-medium">Time</th>
                <th className="px-6 py-4 font-medium">User</th>
                <th className="px-6 py-4 font-medium">Action</th>
                <th className="px-6 py-4 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {logs.map((log: any) => (
                <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 text-slate-500 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">{log.user?.name}</div>
                    <div className="text-xs text-slate-500">{log.user?.role}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                      {log.action.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-500">
                    <pre className="text-xs bg-slate-50 p-2 rounded-lg max-w-xs overflow-x-auto">
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-500">
                    No audit logs found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AddWaitersForm({ onCancel, onSaved }: { onCancel: () => void, onSaved: () => void }) {
  const [waiters, setWaiters] = useState([{ id: Date.now().toString(), name: "", employeeId: "", phoneNumber: "", shift: "" }]);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const addWaiter = () => {
    setWaiters([...waiters, { id: Date.now().toString(), name: "", employeeId: "", phoneNumber: "", shift: "" }]);
  };

  const removeWaiter = (id: string) => {
    setWaiters(waiters.filter(w => w.id !== id));
  };

  const updateWaiter = (id: string, field: string, value: string) => {
    setWaiters(waiters.map(w => w.id === id ? { ...w, [field]: value } : w));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      
      // Basic validation
      const invalid = waiters.find(w => !w.name.trim());
      if (invalid) {
        toast({ title: "Please enter a name for all waiters", tone: "danger" });
        setIsSaving(false);
        return;
      }

      await Promise.all(waiters.map(async (w) => {
        const res = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: w.name,
            employeeId: w.employeeId,
            phoneNumber: w.phoneNumber,
            shift: w.shift,
            role: "WAITER"
          })
        });
        if (!res.ok) throw new Error("Failed to save waiter");
      }));

      toast({ title: "Waiters added successfully", tone: "success" });
      onSaved();
    } catch (e) {
      toast({ title: "Error saving waiters", tone: "danger" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 shadow-inner animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-lg font-semibold text-slate-800">Add New Waiters</h3>
        <button onClick={onCancel} className="text-slate-500 hover:text-slate-700 text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-slate-200 transition-colors">
          Cancel
        </button>
      </div>

      <div className="space-y-4 mb-6">
        {waiters.map((waiter, index) => (
          <div 
            key={waiter.id} 
            className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden transition-all duration-300 ease-in-out transform origin-top animate-in fade-in zoom-in-95"
          >
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <span className="font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md text-sm">
                Waiter {index + 1}
              </span>
              {waiters.length > 1 && (
                <button 
                  onClick={() => removeWaiter(waiter.id)}
                  className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-md transition-colors flex items-center gap-1 text-xs font-medium"
                >
                  <TrashIcon className="w-3.5 h-3.5" /> Remove
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Full Name *</label>
                <input 
                  type="text" 
                  value={waiter.name} 
                  onChange={(e) => updateWaiter(waiter.id, "name", e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                  placeholder="e.g. John Doe"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">ID / Number</label>
                <input 
                  type="text" 
                  value={waiter.employeeId} 
                  onChange={(e) => updateWaiter(waiter.id, "employeeId", e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                  placeholder="e.g. EMP-001"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Phone Number</label>
                <input 
                  type="text" 
                  value={waiter.phoneNumber} 
                  onChange={(e) => updateWaiter(waiter.id, "phoneNumber", e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                  placeholder="e.g. 555-0123"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Role or Shift</label>
                <input 
                  type="text" 
                  value={waiter.shift} 
                  onChange={(e) => updateWaiter(waiter.id, "shift", e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                  placeholder="e.g. Morning Shift"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 border-t border-slate-200 pt-5">
        <button 
          onClick={addWaiter}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 border border-dashed border-indigo-300 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 hover:border-indigo-400 rounded-xl font-medium text-sm transition-all"
        >
          <PlusIcon className="w-4 h-4" /> Add Another Waiter
        </button>

        <button 
          onClick={handleSave}
          disabled={isSaving}
          className="w-full sm:w-auto px-6 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white rounded-xl font-medium text-sm shadow-sm transition-all flex items-center justify-center"
        >
          {isSaving ? "Saving..." : "Save All Waiters"}
        </button>
      </div>
    </div>
  );
}

