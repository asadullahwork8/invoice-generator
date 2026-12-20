"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  CreditCard,
  Users,
  LayoutGrid,
  Sliders,
  Wallet,
  FileText,
  LogOut,
  Shield,
  RefreshCw,
  Check,
  X,
  Ban,
  CheckCircle2,
  ExternalLink,
  Search,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  Lock,
} from "lucide-react";
import {
  AdminOverviewStats,
  AdminSubscriptionRequestRecord,
  AdminUserRecord,
  BlockedIpRecord,
  PaymentAccountConfig,
  SystemSettings,
} from "@/types/admin";
import { INVOICE_TEMPLATES } from "@/lib/templates";
import { getPlanDisplayName, PlanId } from "@/lib/plans";
import { formatMoney } from "@/lib/calculations";
import { CurrencyCode, TemplateId } from "@/types/invoice";

type AdminSection =
  | "overview"
  | "subscriptions"
  | "users"
  | "templates"
  | "quotas"
  | "payments"
  | "invoices";

interface AdminInvoiceRow {
  id: string;
  invoiceNumber: string;
  templateId: string;
  clientIp: string;
  planAtGeneration?: string;
  total: number;
  currency: CurrencyCode;
  senderCompany: string;
  clientCompany: string;
  createdAt: string;
}

const inputCls =
  "w-full border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#111827] placeholder:text-[#9CA3AF] rounded focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15";

export const AdminDashboard: React.FC = () => {
  const [authChecked, setAuthChecked] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [adminConfigured, setAdminConfigured] = useState(true);

  const [loginEmail, setLoginEmail] = useState("asadullahwork8@gmail.com");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [section, setSection] = useState<AdminSection>("overview");
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [requests, setRequests] = useState<AdminSubscriptionRequestRecord[]>([]);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [blockedIps, setBlockedIps] = useState<BlockedIpRecord[]>([]);
  const [invoices, setInvoices] = useState<AdminInvoiceRow[]>([]);

  const [reqFilter, setReqFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [userSearch, setUserSearch] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [newBlockIp, setNewBlockIp] = useState("");
  const [newBlockReason, setNewBlockReason] = useState("");
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setBanner({ type, text });
  }, []);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 5000);
    return () => clearTimeout(t);
  }, [banner]);

  const loadAllAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [ovRes, subRes, usrRes, ipRes, invRes] = await Promise.all([
        fetch("/api/admin/overview", { cache: "no-store" }),
        fetch("/api/admin/subscriptions", { cache: "no-store" }),
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/admin/blocked-ips", { cache: "no-store" }),
        fetch("/api/admin/invoices?limit=120", { cache: "no-store" }),
      ]);

      if (ovRes.status === 401) {
        setAdminEmail(null);
        return;
      }

      if (ovRes.ok) {
        const d = await ovRes.json();
        setStats(d.stats);
        setSettings(d.settings);
      }
      if (subRes.ok) {
        const d = await subRes.json();
        setRequests(d.requests || []);
      }
      if (usrRes.ok) {
        const d = await usrRes.json();
        setUsers(d.users || []);
      }
      if (ipRes.ok) {
        const d = await ipRes.json();
        setBlockedIps(d.blockedIps || []);
      }
      if (invRes.ok) {
        const d = await invRes.json();
        setInvoices(d.invoices || []);
      }
    } catch {
      showNotice("error", "Could not refresh admin data.");
    } finally {
      setLoadingData(false);
    }
  }, [showNotice]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/auth/me", { cache: "no-store" });
        if (res.ok && !cancelled) {
          const data = await res.json();
          setAdminConfigured(Boolean(data.configured));
          if (data.authenticated && data.admin?.email) {
            setAdminEmail(data.admin.email);
          }
        }
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!adminEmail) return;
    let cancelled = false;
    (async () => {
      try {
        const [ovRes, subRes, usrRes, ipRes, invRes] = await Promise.all([
          fetch("/api/admin/overview", { cache: "no-store" }),
          fetch("/api/admin/subscriptions", { cache: "no-store" }),
          fetch("/api/admin/users", { cache: "no-store" }),
          fetch("/api/admin/blocked-ips", { cache: "no-store" }),
          fetch("/api/admin/invoices?limit=120", { cache: "no-store" }),
        ]);
        if (cancelled) return;
        if (ovRes.status === 401) {
          setAdminEmail(null);
          return;
        }
        if (ovRes.ok) {
          const d = await ovRes.json();
          setStats(d.stats);
          setSettings(d.settings);
        }
        if (subRes.ok) {
          const d = await subRes.json();
          setRequests(d.requests || []);
        }
        if (usrRes.ok) {
          const d = await usrRes.json();
          setUsers(d.users || []);
        }
        if (ipRes.ok) {
          const d = await ipRes.json();
          setBlockedIps(d.blockedIps || []);
        }
        if (invRes.ok) {
          const d = await invRes.json();
          setInvoices(d.invoices || []);
        }
      } catch {
        if (!cancelled) showNotice("error", "Could not load admin data.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [adminEmail, showNotice]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Sign in failed.");
        return;
      }
      setAdminEmail(data.admin?.email || loginEmail);
      setLoginPassword("");
    } catch {
      setLoginError("Network error while signing in.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleAdminLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    setAdminEmail(null);
  };

  const handleReviewRequest = async (
    requestId: string,
    action: "approve" | "reject"
  ) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to update request.");
        return;
      }
      showNotice(
        "success",
        action === "approve"
          ? "Subscription approved and user plan upgraded immediately."
          : "Subscription request rejected."
      );
      await loadAllAdminData();
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateUser = async (
    userId: string,
    patch: { plan?: PlanId; isBlocked?: boolean; blockedReason?: string }
  ) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Failed to update user.");
        return;
      }
      showNotice("success", "User account updated.");
      await loadAllAdminData();
    } finally {
      setSaving(false);
    }
  };

  const handleAddBlockedIp = async (ip: string, reason: string) => {
    const cleaned = ip.trim();
    if (!cleaned) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/blocked-ips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: cleaned, reason }),
      });
      if (!res.ok) {
        const d = await res.json();
        showNotice("error", d.error || "Unable to block IP.");
        return;
      }
      setNewBlockIp("");
      setNewBlockReason("");
      showNotice("success", `IP ${cleaned} has been blocked.`);
      await loadAllAdminData();
    } finally {
      setSaving(false);
    }
  };

  const handleUnblockIp = async (idOrIp: string) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/blocked-ips", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idOrIp }),
      });
      if (res.ok) {
        showNotice("success", "IP address unblocked.");
        await loadAllAdminData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTemplate = async (templateId: TemplateId) => {
    if (!settings) return;
    const isCurrentlyDisabled = settings.disabledTemplates.includes(templateId);
    let nextDisabled: TemplateId[];

    if (isCurrentlyDisabled) {
      nextDisabled = settings.disabledTemplates.filter((id) => id !== templateId);
    } else {
      if (settings.disabledTemplates.length >= INVOICE_TEMPLATES.length - 1) {
        showNotice(
          "error",
          "At least one built-in template must remain enabled for public users."
        );
        return;
      }
      nextDisabled = [...settings.disabledTemplates, templateId];
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ disabledTemplates: nextDisabled }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Unable to update template status.");
        return;
      }
      setSettings(data.settings);
      showNotice(
        "success",
        isCurrentlyDisabled
          ? "Template enabled for public users."
          : "Template disabled from public usage."
      );
      await loadAllAdminData();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (patch: Partial<SystemSettings>, msg: string) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice("error", data.error || "Unable to save settings.");
        return;
      }
      setSettings(data.settings);
      showNotice("success", msg);
    } finally {
      setSaving(false);
    }
  };

  const updatePaymentAccountField = (
    id: PaymentAccountConfig["id"],
    field: keyof PaymentAccountConfig,
    value: string | boolean
  ) => {
    setSettings((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        paymentAccounts: prev.paymentAccounts.map((acc) =>
          acc.id === id ? { ...acc, [field]: value } : acc
        ),
      };
    });
  };

  const filteredRequests = useMemo(() => {
    if (reqFilter === "all") return requests;
    return requests.filter((r) => r.status === reqFilter);
  }, [requests, reqFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.plan.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (inv) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.clientIp.toLowerCase().includes(q) ||
        inv.clientCompany.toLowerCase().includes(q) ||
        inv.senderCompany.toLowerCase().includes(q) ||
        inv.templateId.toLowerCase().includes(q)
    );
  }, [invoices, invoiceSearch]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7] text-[#374151]">
        <div className="flex items-center gap-2 text-xs font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
          <span>Checking admin session...</span>
        </div>
      </div>
    );
  }

  // ADMIN LOGIN GATE
  if (!adminEmail) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4F5F7] p-4">
        <div className="w-full max-w-md border border-[#D1D5DB] bg-white rounded-md shadow-sm overflow-hidden">
          <div className="border-b border-[#E5E7EB] bg-[#111827] text-white px-6 py-5 flex items-center gap-3">
            <div className="h-9 w-9 bg-[#1D4ED8] rounded flex items-center justify-center shrink-0">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight">
                InvoiceDesk Admin Console
              </h1>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                Restricted administrator access only
              </p>
            </div>
          </div>

          <form onSubmit={handleAdminLogin} className="p-6 space-y-4">
            {!adminConfigured && (
              <div className="border border-[#FECACA] bg-[#FEF2F2] p-3 rounded text-xs text-[#991B1B]">
                Set <code>ADMIN_EMAIL</code> and <code>ADMIN_PASSWORD</code> in
                Vercel Environment Variables to enable admin sign-in.
              </div>
            )}

            {loginError && (
              <div className="border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 rounded text-xs text-[#991B1B] flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="asadullahwork8@gmail.com"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                Admin Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter administrator password"
                className={inputCls}
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-2.5 px-4 bg-[#1D4ED8] text-white text-xs font-semibold rounded hover:bg-[#1E40AF] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              {loginLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              <span>Sign In to Admin Dashboard</span>
            </button>

            <div className="pt-3 border-t border-[#E5E7EB] text-center">
              <Link
                href="/"
                className="text-xs font-medium text-[#4B5563] hover:text-[#1D4ED8]"
              >
                Return to InvoiceDesk Public App
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      id: "overview",
      label: "Overview",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: "subscriptions",
      label: "Subscriptions",
      icon: <CreditCard className="h-4 w-4" />,
      count: stats?.pendingRequests || 0,
    },
    {
      id: "users",
      label: "Users & Blocking",
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "templates",
      label: "Templates (12)",
      icon: <LayoutGrid className="h-4 w-4" />,
    },
    {
      id: "quotas",
      label: "Quotas & Pricing",
      icon: <Sliders className="h-4 w-4" />,
    },
    {
      id: "payments",
      label: "Payment Accounts",
      icon: <Wallet className="h-4 w-4" />,
    },
    {
      id: "invoices",
      label: "All Invoices",
      icon: <FileText className="h-4 w-4" />,
    },
  ];

  const blockedIpSet = new Set(blockedIps.map((b) => b.ip));

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#111827]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#D1D5DB] bg-white px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 bg-[#111827] text-white rounded flex items-center justify-center">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold leading-none text-[#111827]">
              InvoiceDesk Admin
            </div>
            <div className="text-[11px] text-[#6B7280] mt-0.5 leading-none">
              {adminEmail}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAllAdminData()}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] rounded cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F3F4F6] rounded"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Public App</span>
          </Link>

          <button
            type="button"
            onClick={handleAdminLogout}
            className="inline-flex items-center gap-1.5 border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Banner */}
      {banner && (
        <div
          className={`border-b px-4 sm:px-6 py-2.5 text-xs font-medium flex items-center justify-between ${
            banner.type === "success"
              ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]"
              : "bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="underline ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Body Layout */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-[1600px] w-full mx-auto">
        {/* Sidebar Navigation */}
        <aside className="lg:w-60 shrink-0 border-b lg:border-b-0 lg:border-r border-[#D1D5DB] bg-white p-3">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold rounded transition-colors shrink-0 cursor-pointer ${
                    active
                      ? "bg-[#1D4ED8] text-white"
                      : "text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                        active
                          ? "bg-white text-[#1D4ED8]"
                          : "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 space-y-6 overflow-x-hidden">
          {/* 1. OVERVIEW */}
          {section === "overview" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-lg font-bold text-[#111827]">
                  Platform Overview
                </h1>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Real-time summary from MongoDB Atlas across users, subscriptions, templates, and daily usage.
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {[
                  { label: "Invoices (24h)", value: stats?.invoicesLast24h ?? 0 },
                  { label: "Total Invoices", value: stats?.totalInvoices ?? 0 },
                  { label: "Total Users", value: stats?.totalUsers ?? 0 },
                  { label: "Paid Subscribers", value: stats?.paidSubscribers ?? 0 },
                  {
                    label: "Pending Payments",
                    value: stats?.pendingRequests ?? 0,
                    highlight: (stats?.pendingRequests ?? 0) > 0,
                  },
                  {
                    label: "Active Templates",
                    value: `${stats?.enabledTemplatesCount ?? 12}/${stats?.totalTemplatesCount ?? 12}`,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className={`border rounded-md p-4 bg-white ${
                      kpi.highlight ? "border-[#1D4ED8]" : "border-[#D1D5DB]"
                    }`}
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      {kpi.label}
                    </div>
                    <div
                      className={`text-2xl font-extrabold mt-1.5 tabular-nums ${
                        kpi.highlight ? "text-[#1D4ED8]" : "text-[#111827]"
                      }`}
                    >
                      {kpi.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                {/* Pending Payments Quick Card */}
                <div className="border border-[#D1D5DB] bg-white rounded-md overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                      Pending Subscription Requests
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection("subscriptions")}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Manage All
                    </button>
                  </div>
                  <div className="divide-y divide-[#E5E7EB]">
                    {requests.filter((r) => r.status === "pending").slice(0, 5)
                      .length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#6B7280]">
                        No pending payment requests right now.
                      </div>
                    ) : (
                      requests
                        .filter((r) => r.status === "pending")
                        .slice(0, 5)
                        .map((req) => (
                          <div
                            key={req.id}
                            className="p-3.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-[#111827] truncate">
                                {req.userName} ({req.userEmail})
                              </div>
                              <div className="text-[#6B7280] mt-0.5">
                                {getPlanDisplayName(req.planId)} ·{" "}
                                <strong>{req.pricePkr} PKR</strong> ·{" "}
                                {req.paymentMethod} · TID:{" "}
                                <code className="text-[#111827]">
                                  {req.transactionRef}
                                </code>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  void handleReviewRequest(req.id, "approve")
                                }
                                className="px-2.5 py-1 bg-[#1D4ED8] text-white text-[11px] font-semibold rounded hover:bg-[#1E40AF] cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  void handleReviewRequest(req.id, "reject")
                                }
                                className="px-2.5 py-1 border border-[#D1D5DB] bg-white text-[#B91C1C] text-[11px] font-semibold rounded hover:bg-[#FEF2F2] cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </div>

                {/* Recent Invoices Quick Card */}
                <div className="border border-[#D1D5DB] bg-white rounded-md overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                      Recent Generated Invoices
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection("invoices")}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      View All
                    </button>
                  </div>
                  <div className="divide-y divide-[#E5E7EB]">
                    {invoices.slice(0, 6).length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#6B7280]">
                        No invoices generated yet.
                      </div>
                    ) : (
                      invoices.slice(0, 6).map((inv) => (
                        <div
                          key={inv.id}
                          className="p-3.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#111827] truncate">
                              {inv.invoiceNumber} — {inv.clientCompany || "Client"}
                            </div>
                            <div className="text-[#6B7280] mt-0.5">
                              IP: <code className="text-[#374151]">{inv.clientIp}</code>{" "}
                              · {inv.templateId}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-semibold text-[#111827] tabular-nums">
                              {formatMoney(inv.total, inv.currency)}
                            </div>
                            <div className="text-[10.5px] text-[#6B7280]">
                              {new Date(inv.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. SUBSCRIPTIONS */}
          {section === "subscriptions" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-[#111827]">
                    Subscription Payment Queries
                  </h1>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    Review transaction IDs and optional payment screenshots, then approve or reject plans.
                  </p>
                </div>

                <div className="flex border border-[#D1D5DB] rounded overflow-hidden bg-white">
                  {(["pending", "approved", "rejected", "all"] as const).map(
                    (tab, idx) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setReqFilter(tab)}
                        className={`px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                          idx > 0 ? "border-l border-[#D1D5DB]" : ""
                        } ${
                          reqFilter === tab
                            ? "bg-[#1D4ED8] text-white"
                            : "bg-white text-[#374151] hover:bg-[#F3F4F6]"
                        }`}
                      >
                        {tab}
                      </button>
                    )
                  )}
                </div>
              </div>

              {filteredRequests.length === 0 ? (
                <div className="border border-[#D1D5DB] bg-white rounded-md p-8 text-center text-xs text-[#6B7280]">
                  No {reqFilter === "all" ? "" : reqFilter} subscription requests found.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredRequests.map((req) => (
                    <div
                      key={req.id}
                      className="border border-[#D1D5DB] bg-white rounded-md p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        {req.receiptImageDataUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxImage(req.receiptImageDataUrl)
                            }
                            className="shrink-0 border border-[#D1D5DB] rounded overflow-hidden hover:border-[#1D4ED8] cursor-pointer"
                            title="Click to inspect receipt screenshot"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={req.receiptImageDataUrl}
                              alt="Receipt screenshot"
                              className="h-20 w-20 object-cover bg-[#F9FAFB]"
                            />
                          </button>
                        ) : (
                          <div className="h-20 w-20 shrink-0 border border-dashed border-[#D1D5DB] bg-[#F9FAFB] rounded flex flex-col items-center justify-center text-[10px] text-[#6B7280] text-center px-1">
                            <ImageIcon className="h-4 w-4 mb-1 text-[#9CA3AF]" />
                            No Image
                          </div>
                        )}

                        <div className="text-xs space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#111827]">
                              {req.userName}
                            </span>
                            <span className="text-[#4B5563]">({req.userEmail})</span>
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${
                                req.status === "approved"
                                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                  : req.status === "rejected"
                                  ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                                  : "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]"
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>

                          <div className="text-[#374151]">
                            Plan:{" "}
                            <strong className="text-[#111827]">
                              {getPlanDisplayName(req.planId)} ({req.pricePkr} PKR)
                            </strong>{" "}
                            · Method: <strong>{req.paymentMethod}</strong>
                          </div>

                          <div className="text-[#374151]">
                            Transaction ID:{" "}
                            <code className="bg-[#F3F4F6] border border-[#E5E7EB] px-1.5 py-0.5 rounded font-semibold text-[#111827]">
                              {req.transactionRef}
                            </code>
                            {req.phone && (
                              <span className="ml-3">
                                Phone: <strong>{req.phone}</strong>
                              </span>
                            )}
                          </div>

                          <div className="text-[11px] text-[#6B7280]">
                            Submitted: {new Date(req.createdAt).toLocaleString()}
                            {req.receiptImageDataUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage(req.receiptImageDataUrl)
                                }
                                className="ml-3 text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                              >
                                View Full Receipt Image
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {req.status === "pending" && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void handleReviewRequest(req.id, "approve")
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1D4ED8] text-white text-xs font-semibold rounded hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve & Activate
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void handleReviewRequest(req.id, "reject")
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D1D5DB] bg-white text-[#B91C1C] text-xs font-semibold rounded hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. USERS & BLOCKING */}
          {section === "users" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-lg font-bold text-[#111827]">
                  Users & IP Access Control
                </h1>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Manage user subscription tiers, block or unblock accounts, and restrict abusive IP addresses.
                </p>
              </div>

              {/* Users Table */}
              <div className="border border-[#D1D5DB] bg-white rounded-md overflow-hidden">
                <div className="p-4 border-b border-[#E5E7EB] bg-[#F9FAFB] flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                    Registered Users ({filteredUsers.length})
                  </h2>
                  <div className="relative w-full sm:w-64">
                    <Search className="h-3.5 w-3.5 text-[#9CA3AF] absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search name, email, plan..."
                      className={`${inputCls} pl-8`}
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#4B5563]">
                        <th className="py-2.5 px-4 font-semibold">User</th>
                        <th className="py-2.5 px-4 font-semibold">Active Plan</th>
                        <th className="py-2.5 px-4 font-semibold">Invoices</th>
                        <th className="py-2.5 px-4 font-semibold">Status</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-8 text-center text-[#6B7280]"
                          >
                            No registered users found.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-[#F9FAFB]">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-[#111827]">
                                {u.name}
                              </div>
                              <div className="text-[11px] text-[#6B7280]">
                                {u.email}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <select
                                value={u.plan}
                                disabled={saving}
                                onChange={(e) =>
                                  void handleUpdateUser(u.id, {
                                    plan: e.target.value as PlanId,
                                  })
                                }
                                className="border border-[#D1D5DB] bg-white px-2 py-1 text-xs font-semibold text-[#111827] rounded focus:border-[#1D4ED8] focus:outline-none"
                              >
                                <option value="free">Free</option>
                                <option value="basic">Basic</option>
                                <option value="pro">Pro</option>
                                <option value="premium">Premium</option>
                              </select>
                            </td>
                            <td className="py-3 px-4 tabular-nums font-medium text-[#374151]">
                              {u.invoiceCount}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 text-[10.5px] font-bold uppercase rounded border ${
                                  u.isBlocked
                                    ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                                    : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                }`}
                              >
                                {u.isBlocked ? "Blocked" : "Active"}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  void handleUpdateUser(u.id, {
                                    isBlocked: !u.isBlocked,
                                    blockedReason: !u.isBlocked
                                      ? "Suspended by administrator"
                                      : "",
                                  })
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                                  u.isBlocked
                                    ? "bg-white text-[#065F46] border-[#A7F3D0] hover:bg-[#ECFDF5]"
                                    : "bg-white text-[#B91C1C] border-[#FECACA] hover:bg-[#FEF2F2]"
                                }`}
                              >
                                {u.isBlocked ? (
                                  <>
                                    <CheckCircle2 className="h-3 w-3" />
                                    Unblock
                                  </>
                                ) : (
                                  <>
                                    <Ban className="h-3 w-3" />
                                    Block User
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Blocked IP Addresses */}
              <div className="border border-[#D1D5DB] bg-white rounded-md overflow-hidden">
                <div className="p-4 border-b border-[#E5E7EB] bg-[#F9FAFB]">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                    Blocked IP Addresses ({blockedIps.length})
                  </h2>
                </div>
                <div className="p-4 space-y-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleAddBlockedIp(newBlockIp, newBlockReason);
                    }}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={newBlockIp}
                      onChange={(e) => setNewBlockIp(e.target.value)}
                      placeholder="IP address (e.g. 203.0.113.42)"
                      className={inputCls}
                    />
                    <input
                      type="text"
                      value={newBlockReason}
                      onChange={(e) => setNewBlockReason(e.target.value)}
                      placeholder="Reason (optional)"
                      className={inputCls}
                    />
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 bg-[#B91C1C] text-white text-xs font-semibold rounded hover:bg-[#991B1B] cursor-pointer"
                    >
                      Block IP
                    </button>
                  </form>

                  {blockedIps.length === 0 ? (
                    <p className="text-xs text-[#6B7280]">
                      No IP addresses are currently blocked.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded">
                      {blockedIps.map((rec) => (
                        <div
                          key={rec.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <code className="font-bold text-[#111827]">
                              {rec.ip}
                            </code>
                            <span className="text-[#6B7280] ml-2.5">
                              {rec.reason}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleUnblockIp(rec.id)}
                            className="px-2.5 py-1 border border-[#D1D5DB] bg-white text-[11px] font-semibold text-[#374151] hover:bg-[#F3F4F6] rounded cursor-pointer"
                          >
                            Unblock
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 4. TEMPLATES MANAGER */}
          {section === "templates" && settings && (
            <div className="space-y-4">
              <div>
                <h1 className="text-lg font-bold text-[#111827]">
                  Built-in Templates Control ({INVOICE_TEMPLATES.length})
                </h1>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Enable or disable any template for public users. Disabled templates are hidden immediately across the gallery, editor, and API.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {INVOICE_TEMPLATES.map((tpl) => {
                  const disabled = settings.disabledTemplates.includes(tpl.id);
                  return (
                    <div
                      key={tpl.id}
                      className={`border rounded-md p-4 bg-white flex flex-col justify-between gap-4 ${
                        disabled
                          ? "border-[#E5E7EB] bg-[#F9FAFB] opacity-75"
                          : "border-[#D1D5DB]"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-[#111827]">
                            {tpl.name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${
                              disabled
                                ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                                : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                            }`}
                          >
                            {disabled ? "Disabled" : "Public"}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-[#1D4ED8] mt-0.5">
                          {tpl.category} · <code>{tpl.id}</code>
                        </div>
                        <p className="text-xs text-[#6B7280] mt-2 leading-relaxed">
                          {tpl.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleToggleTemplate(tpl.id)}
                        className={`w-full py-2 px-3 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                          disabled
                            ? "bg-[#1D4ED8] text-white border-[#1D4ED8] hover:bg-[#1E40AF]"
                            : "bg-white text-[#B91C1C] border-[#D1D5DB] hover:bg-[#FEF2F2] hover:border-[#FECACA]"
                        }`}
                      >
                        {disabled ? "Enable for Public" : "Disable from Public"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. QUOTAS & PRICING */}
          {section === "quotas" && settings && (
            <div className="space-y-4 max-w-3xl">
              <div>
                <h1 className="text-lg font-bold text-[#111827]">
                  Invoice Quotas & Plan Pricing
                </h1>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Control daily IP invoice limits and PKR subscription pricing in real time without redeploying.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSaveSettings(
                    {
                      freeDailyLimit: settings.freeDailyLimit,
                      plans: settings.plans,
                    },
                    "Daily quotas and plan pricing updated live."
                  );
                }}
                className="border border-[#D1D5DB] bg-white rounded-md p-5 space-y-5"
              >
                {/* Free Tier */}
                <div className="pb-4 border-b border-[#E5E7EB]">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827] mb-3">
                    Free Tier (Anonymous & Free Users)
                  </h2>
                  <div className="max-w-xs">
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      Daily Invoice Limit per IP (24h window)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={settings.freeDailyLimit}
                      onChange={(e) =>
                        setSettings((p) =>
                          p
                            ? {
                                ...p,
                                freeDailyLimit: Math.max(
                                  1,
                                  parseInt(e.target.value, 10) || 1
                                ),
                              }
                            : p
                        )
                      }
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Paid Plans */}
                <div className="space-y-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                    Paid Subscription Plans
                  </h2>

                  {(["basic", "pro", "premium"] as const).map((planKey) => {
                    const planCfg = settings.plans[planKey];
                    const isUnlimited = planCfg.dailyLimit === null;

                    return (
                      <div
                        key={planKey}
                        className="border border-[#E5E7EB] bg-[#F9FAFB] p-4 rounded grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
                      >
                        <div>
                          <div className="text-xs font-bold uppercase text-[#1D4ED8] mb-1">
                            {planKey} Plan
                          </div>
                          <label className="block text-[11px] font-medium text-[#374151] mb-1">
                            Monthly Price (PKR)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={planCfg.pricePkr}
                            onChange={(e) =>
                              setSettings((p) =>
                                p
                                  ? {
                                      ...p,
                                      plans: {
                                        ...p.plans,
                                        [planKey]: {
                                          ...p.plans[planKey],
                                          pricePkr: Math.max(
                                            0,
                                            parseInt(e.target.value, 10) || 0
                                          ),
                                        },
                                      },
                                    }
                                  : p
                              )
                            }
                            className={inputCls}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-[#374151] mb-1">
                            Daily Limit (per IP)
                          </label>
                          <input
                            type="number"
                            min={1}
                            disabled={isUnlimited}
                            value={isUnlimited ? "" : planCfg.dailyLimit ?? 15}
                            placeholder={isUnlimited ? "Unlimited" : "15"}
                            onChange={(e) =>
                              setSettings((p) =>
                                p
                                  ? {
                                      ...p,
                                      plans: {
                                        ...p.plans,
                                        [planKey]: {
                                          ...p.plans[planKey],
                                          dailyLimit: Math.max(
                                            1,
                                            parseInt(e.target.value, 10) || 1
                                          ),
                                        },
                                      },
                                    }
                                  : p
                              )
                            }
                            className={`${inputCls} disabled:bg-[#E5E7EB]`}
                          />
                        </div>

                        <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] pb-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isUnlimited}
                            onChange={(e) =>
                              setSettings((p) =>
                                p
                                  ? {
                                      ...p,
                                      plans: {
                                        ...p.plans,
                                        [planKey]: {
                                          ...p.plans[planKey],
                                          dailyLimit: e.target.checked
                                            ? null
                                            : planKey === "basic"
                                            ? 15
                                            : planKey === "pro"
                                            ? 25
                                            : 100,
                                        },
                                      },
                                    }
                                  : p
                              )
                            }
                            className="h-4 w-4 accent-[#1D4ED8]"
                          />
                          <span>Unlimited / day</span>
                        </label>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 bg-[#1D4ED8] text-white text-xs font-semibold rounded hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? "Saving..." : "Save Quotas & Pricing"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 6. COMPANY PAYMENT ACCOUNTS */}
          {section === "payments" && settings && (
            <div className="space-y-4">
              <div>
                <h1 className="text-lg font-bold text-[#111827]">
                  Company Payment Accounts
                </h1>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Configure the EasyPaisa, JazzCash, Bank Transfer, and Credit Card details displayed to users in the subscription modal.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSaveSettings(
                    { paymentAccounts: settings.paymentAccounts },
                    "Company payment accounts saved and live for users."
                  );
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {settings.paymentAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="border border-[#D1D5DB] bg-white rounded-md p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2.5">
                        <h3 className="text-sm font-bold text-[#111827]">
                          {acc.label}
                        </h3>
                        <label className="flex items-center gap-2 text-xs font-semibold text-[#374151] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={acc.enabled}
                            onChange={(e) =>
                              updatePaymentAccountField(
                                acc.id,
                                "enabled",
                                e.target.checked
                              )
                            }
                            className="h-3.5 w-3.5 accent-[#1D4ED8]"
                          />
                          <span>Show to Users</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-[#374151] mb-1">
                            Account / Card Holder Name
                          </label>
                          <input
                            type="text"
                            value={acc.accountTitle}
                            onChange={(e) =>
                              updatePaymentAccountField(
                                acc.id,
                                "accountTitle",
                                e.target.value
                              )
                            }
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#374151] mb-1">
                            Account / Mobile / Card Number
                          </label>
                          <input
                            type="text"
                            value={acc.accountNumber}
                            onChange={(e) =>
                              updatePaymentAccountField(
                                acc.id,
                                "accountNumber",
                                e.target.value
                              )
                            }
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#374151] mb-1">
                          Bank Name / IBAN / Network Note
                        </label>
                        <input
                          type="text"
                          value={acc.secondaryDetail}
                          onChange={(e) =>
                            updatePaymentAccountField(
                              acc.id,
                              "secondaryDetail",
                              e.target.value
                            )
                          }
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#374151] mb-1">
                          Instructions for Customer
                        </label>
                        <textarea
                          rows={2}
                          value={acc.instructions}
                          onChange={(e) =>
                            updatePaymentAccountField(
                              acc.id,
                              "instructions",
                              e.target.value
                            )
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 bg-[#1D4ED8] text-white text-xs font-semibold rounded hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? "Saving..." : "Save All Payment Accounts"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 7. ALL INVOICES LOG */}
          {section === "invoices" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-[#111827]">
                    All Generated Invoices ({filteredInvoices.length})
                  </h1>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    Every invoice saved in MongoDB across free and subscribed users.
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="h-3.5 w-3.5 text-[#9CA3AF] absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    placeholder="Filter by invoice #, IP, client..."
                    className={`${inputCls} pl-8`}
                  />
                </div>
              </div>

              <div className="border border-[#D1D5DB] bg-white rounded-md overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[#4B5563]">
                        <th className="py-2.5 px-4 font-semibold">Invoice #</th>
                        <th className="py-2.5 px-4 font-semibold">From / Client</th>
                        <th className="py-2.5 px-4 font-semibold">Template</th>
                        <th className="py-2.5 px-4 font-semibold">Plan</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Total
                        </th>
                        <th className="py-2.5 px-4 font-semibold">Client IP</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          IP Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredInvoices.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 text-center text-[#6B7280]"
                          >
                            No invoices match your filter.
                          </td>
                        </tr>
                      ) : (
                        filteredInvoices.map((inv) => {
                          const isIpBlocked = blockedIpSet.has(inv.clientIp);
                          return (
                            <tr key={inv.id} className="hover:bg-[#F9FAFB]">
                              <td className="py-2.5 px-4">
                                <div className="font-semibold text-[#111827]">
                                  {inv.invoiceNumber}
                                </div>
                                <div className="text-[10.5px] text-[#6B7280]">
                                  {new Date(inv.createdAt).toLocaleString()}
                                </div>
                              </td>
                              <td className="py-2.5 px-4">
                                <div className="text-[#111827] font-medium">
                                  {inv.senderCompany || "—"}
                                </div>
                                <div className="text-[11px] text-[#6B7280]">
                                  To: {inv.clientCompany || "—"}
                                </div>
                              </td>
                              <td className="py-2.5 px-4 text-[#4B5563]">
                                {inv.templateId}
                              </td>
                              <td className="py-2.5 px-4 uppercase text-[10.5px] font-semibold text-[#374151]">
                                {inv.planAtGeneration || "free"}
                              </td>
                              <td className="py-2.5 px-4 text-right font-semibold text-[#111827] tabular-nums">
                                {formatMoney(inv.total, inv.currency)}
                              </td>
                              <td className="py-2.5 px-4">
                                <code className="text-[11px] text-[#111827]">
                                  {inv.clientIp}
                                </code>
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                {isIpBlocked ? (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() =>
                                      void handleUnblockIp(inv.clientIp)
                                    }
                                    className="px-2 py-1 border border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] text-[11px] font-semibold rounded cursor-pointer"
                                  >
                                    Unblock IP
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() =>
                                      void handleAddBlockedIp(
                                        inv.clientIp,
                                        `Blocked from invoice ${inv.invoiceNumber}`
                                      )
                                    }
                                    className="px-2 py-1 border border-[#FECACA] bg-white text-[#B91C1C] hover:bg-[#FEF2F2] text-[11px] font-semibold rounded cursor-pointer"
                                  >
                                    Block IP
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Receipt Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="bg-white border border-[#D1D5DB] rounded-md max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F9FAFB]">
              <span className="text-xs font-bold text-[#111827]">
                Payment Receipt Screenshot
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1 border border-[#D1D5DB] bg-white rounded hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 bg-[#111827] flex justify-center max-h-[78vh] overflow-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxImage}
                alt="Full payment receipt"
                className="max-w-full h-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
