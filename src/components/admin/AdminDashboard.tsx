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
  Monitor,
  Smartphone,
  Tablet,
  Eye,
  Clock,
  TrendingUp,
} from "lucide-react";
import {
  AdminOverviewStats,
  AdminSubscriptionRequestRecord,
  AdminUserDetail,
  AdminUserRecord,
  BlockedIpRecord,
  PaymentAccountConfig,
  SystemSettings,
} from "@/types/admin";
import { INVOICE_TEMPLATES } from "@/lib/templates";
import { getPlanDisplayName, PlanId } from "@/lib/plans";
import { formatMoney } from "@/lib/calculations";
import { CurrencyCode, TemplateId } from "@/types/invoice";
import { DeviceCategory, parseUserAgent } from "@/lib/device";
import { UserDetailDrawer } from "@/components/admin/UserDetailDrawer";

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
  userAgent?: string;
  planAtGeneration?: string;
  total: number;
  currency: CurrencyCode;
  senderCompany: string;
  clientCompany: string;
  createdAt: string;
}

const inputCls =
  "w-full border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 rounded focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors";

function DeviceIcon({
  type,
  className = "h-3.5 w-3.5",
}: {
  type: DeviceCategory;
  className?: string;
}) {
  if (type === "Mobile") return <Smartphone className={className} />;
  if (type === "Tablet") return <Tablet className={className} />;
  return <Monitor className={className} />;
}

function getInitials(name: string, email: string): string {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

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

  const [reqFilter, setReqFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("pending");
  const [userSearch, setUserSearch] = useState("");
  const [userPlanFilter, setUserPlanFilter] = useState<"all" | PlanId>("all");
  const [userDeviceFilter, setUserDeviceFilter] = useState<
    "all" | "Desktop" | "Mobile" | "Tablet"
  >("all");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [newBlockIp, setNewBlockIp] = useState("");
  const [newBlockReason, setNewBlockReason] = useState("");
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Slide-over User Detail Dossier
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetail, setUserDetail] = useState<AdminUserDetail | null>(null);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setBanner({ type, text });
  }, []);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 5000);
    return () => clearTimeout(t);
  }, [banner]);

  const loadUserDetail = useCallback(
    async (userId: string) => {
      setDrawerLoading(true);
      try {
        const res = await fetch(
          `/api/admin/users?id=${encodeURIComponent(userId)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const d = await res.json();
          setUserDetail(d.detail ?? null);
        } else {
          showNotice("error", "Unable to load user telemetry.");
        }
      } catch {
        showNotice("error", "Network error loading user details.");
      } finally {
        setDrawerLoading(false);
      }
    },
    [showNotice]
  );

  const openUserDrawer = (userId: string) => {
    setSelectedUserId(userId);
    setUserDetail(null);
    setDrawerOpen(true);
    void loadUserDetail(userId);
  };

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
      if (drawerOpen && selectedUserId) {
        await loadUserDetail(selectedUserId);
      }
    } catch {
      showNotice("error", "Could not refresh admin data.");
    } finally {
      setLoadingData(false);
    }
  }, [drawerOpen, selectedUserId, loadUserDetail, showNotice]);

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

  const handleSaveSettings = async (
    patch: Partial<SystemSettings>,
    msg: string
  ) => {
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
    return users.filter((u) => {
      if (userPlanFilter !== "all" && u.plan !== userPlanFilter) return false;
      if (userDeviceFilter !== "all" && u.primaryDevice !== userDeviceFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.lastIp.toLowerCase().includes(q) ||
        u.lastOs.toLowerCase().includes(q) ||
        u.lastBrowser.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userPlanFilter, userDeviceFilter]);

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
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-slate-600">
        <div className="flex items-center gap-2 text-xs font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
          <span>Verifying admin session...</span>
        </div>
      </div>
    );
  }

  // MODERN EXECUTIVE ADMIN LOGIN
  if (!adminEmail) {
    return (
      <div className="min-h-screen flex bg-[#F8FAFC]">
        <div className="hidden lg:flex lg:w-[440px] bg-[#0F172A] text-white p-10 flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 bg-[#1D4ED8] rounded-md flex items-center justify-center">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <div className="text-base font-bold tracking-tight">
                  InvoiceDesk
                </div>
                <div className="text-[11px] text-slate-400">
                  Operations & Control Console
                </div>
              </div>
            </div>

            <h1 className="text-2xl font-bold tracking-tight mt-14 leading-snug">
              Centralized control over users, subscriptions, templates, and quotas.
            </h1>
            <p className="text-xs text-slate-400 mt-3 leading-relaxed">
              Monitor daily invoice volume, inspect user device telemetry and account tenure, approve payment receipts, and manage public templates in real time.
            </p>
          </div>

          <div className="border-t border-white/10 pt-5 text-[11px] text-slate-400">
            Protected with signed HttpOnly administrator sessions.
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-md shadow-sm p-8">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-slate-900">
                Administrator Sign In
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your authorized admin credentials to access the console.
              </p>
            </div>

            <form onSubmit={handleAdminLogin} className="space-y-4">
              {!adminConfigured && (
                <div className="border border-red-200 bg-red-50 p-3 rounded text-xs text-red-800">
                  Set <code>ADMIN_EMAIL</code> and <code>ADMIN_PASSWORD</code> in
                  Vercel Environment Variables to enable admin sign-in.
                </div>
              )}

              {loginError && (
                <div className="border border-red-200 bg-red-50 px-3 py-2.5 rounded text-xs text-red-800 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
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
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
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
                <span>Sign In to Console</span>
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-slate-100 text-center">
              <Link
                href="/"
                className="text-xs font-medium text-slate-500 hover:text-[#1D4ED8]"
              >
                Return to InvoiceDesk Public App
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const navGroups: {
    group: string;
    items: {
      id: AdminSection;
      label: string;
      icon: React.ReactNode;
      badge?: number;
    }[];
  }[] = [
    {
      group: "Monitoring",
      items: [
        {
          id: "overview",
          label: "Overview",
          icon: <LayoutDashboard className="h-4 w-4" />,
        },
        {
          id: "users",
          label: "Users & Analytics",
          icon: <Users className="h-4 w-4" />,
          badge: stats?.totalUsers || undefined,
        },
        {
          id: "invoices",
          label: "All Invoices",
          icon: <FileText className="h-4 w-4" />,
        },
      ],
    },
    {
      group: "Billing & Access",
      items: [
        {
          id: "subscriptions",
          label: "Subscriptions",
          icon: <CreditCard className="h-4 w-4" />,
          badge: stats?.pendingRequests || undefined,
        },
        {
          id: "payments",
          label: "Payment Accounts",
          icon: <Wallet className="h-4 w-4" />,
        },
      ],
    },
    {
      group: "System Control",
      items: [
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
      ],
    },
  ];

  const sectionMeta: Record<AdminSection, { title: string; subtitle: string }> = {
    overview: {
      title: "Executive Overview",
      subtitle:
        "Live platform volume, device split, user growth, and pending actions.",
    },
    users: {
      title: "Registered Users & Telemetry",
      subtitle:
        "Inspect account age, daily invoice usage, Mobile vs Desktop breakdown, IPs, and access control.",
    },
    subscriptions: {
      title: "Subscription Payment Queries",
      subtitle:
        "Verify transaction references and receipt screenshots to activate plans.",
    },
    templates: {
      title: "Built-in Templates Control",
      subtitle:
        "Enable or disable any of the 12 templates for public users in real time.",
    },
    quotas: {
      title: "Invoice Quotas & PKR Pricing",
      subtitle:
        "Adjust daily IP generation limits and monthly PKR pricing without redeploying.",
    },
    payments: {
      title: "Company Payment Accounts",
      subtitle:
        "Manage EasyPaisa, JazzCash, Bank Transfer, and Credit Card transfer details.",
    },
    invoices: {
      title: "All Generated Invoices",
      subtitle:
        "Complete audit trail of invoices generated across all IPs and devices.",
    },
  };

  const blockedIpSet = new Set(blockedIps.map((b) => b.ip));
  const series14d = stats?.dailySeries14d ?? [];
  const maxOverviewDaily = Math.max(1, ...series14d.map((d) => d.count));
  const totalDeviceInv =
    (stats?.desktopInvoicesCount ?? 0) +
    (stats?.mobileInvoicesCount ?? 0) +
    (stats?.tabletInvoicesCount ?? 0);
  const desktopPct =
    totalDeviceInv > 0
      ? Math.round(((stats?.desktopInvoicesCount ?? 0) / totalDeviceInv) * 100)
      : 0;
  const mobilePct =
    totalDeviceInv > 0
      ? Math.round(((stats?.mobileInvoicesCount ?? 0) / totalDeviceInv) * 100)
      : 0;
  const tabletPct =
    totalDeviceInv > 0 ? Math.max(0, 100 - desktopPct - mobilePct) : 0;

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Executive Dark Obsidian Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 shrink-0 bg-[#0F172A] text-slate-200 flex-col border-r border-slate-800 sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-white/10 flex items-center gap-3">
          <div className="h-8 w-8 bg-[#1D4ED8] text-white rounded flex items-center justify-center shrink-0">
            <Shield className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white tracking-tight leading-none">
              InvoiceDesk
            </div>
            <div className="text-[11px] text-slate-400 mt-1 leading-none">
              Admin Console
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {navGroups.map((grp) => (
            <div key={grp.group}>
              <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                {grp.group}
              </div>
              <div className="space-y-0.5">
                {grp.items.map((item) => {
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSection(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold rounded transition-colors cursor-pointer ${
                        active
                          ? "bg-[#1D4ED8] text-white"
                          : "text-slate-300 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold rounded tabular-nums ${
                            active
                              ? "bg-white/20 text-white"
                              : item.id === "subscriptions"
                              ? "bg-red-500/20 text-red-300 border border-red-500/30"
                              : "bg-white/10 text-slate-300"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5">
          <div className="px-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Signed in as
            </div>
            <div className="text-xs font-medium text-slate-200 truncate mt-0.5">
              {adminEmail}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/"
              className="flex items-center justify-center gap-1.5 py-1.5 px-2 bg-white/5 hover:bg-white/10 text-slate-200 text-[11px] font-semibold rounded border border-white/10"
            >
              <ExternalLink className="h-3 w-3" />
              Public
            </Link>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="flex items-center justify-center gap-1.5 py-1.5 px-2 bg-white/5 hover:bg-red-500/20 text-slate-200 hover:text-red-200 text-[11px] font-semibold rounded border border-white/10 cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Context Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
          <div className="px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
                {sectionMeta[section].title}
              </h1>
              <p className="text-xs text-slate-500 truncate hidden sm:block">
                {sectionMeta[section].subtitle}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void loadAllAdminData()}
                disabled={loadingData}
                className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={handleAdminLogout}
                className="lg:hidden inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 rounded cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Mobile Nav Bar */}
          <div className="flex lg:hidden gap-1 overflow-x-auto px-4 pb-2.5 border-t border-slate-100 pt-2">
            {navGroups
              .flatMap((g) => g.items)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded shrink-0 cursor-pointer ${
                    section === item.id
                      ? "bg-[#1D4ED8] text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
          </div>
        </header>

        {/* Feedback Banner */}
        {banner && (
          <div
            className={`border-b px-5 sm:px-8 py-2.5 text-xs font-medium flex items-center justify-between ${
              banner.type === "success"
                ? "bg-blue-50 border-blue-200 text-blue-900"
                : "bg-red-50 border-red-200 text-red-900"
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

        {/* Workspace Content */}
        <main className="flex-1 p-5 sm:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {/* ==================== 1. OVERVIEW ==================== */}
          {section === "overview" && (
            <div className="space-y-6">
              {/* Primary 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-md p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Invoices (Last 24h)
                    </span>
                    <TrendingUp className="h-4 w-4 text-[#1D4ED8]" />
                  </div>
                  <div className="text-3xl font-extrabold text-slate-900 mt-2 tabular-nums">
                    {stats?.invoicesLast24h ?? 0}
                  </div>
                  <div className="text-xs text-slate-500 mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                    <span>Last 7 days: {stats?.invoicesLast7d ?? 0}</span>
                    <span className="font-semibold text-slate-700">
                      Total: {stats?.totalInvoices ?? 0}
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setSection("users")}
                  className="bg-white border border-slate-200 hover:border-[#1D4ED8] rounded-md p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Registered Users
                    </span>
                    <Users className="h-4 w-4 text-[#1D4ED8]" />
                  </div>
                  <div className="text-3xl font-extrabold text-slate-900 mt-2 tabular-nums">
                    {stats?.totalUsers ?? 0}
                  </div>
                  <div className="text-xs text-slate-500 mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                    <span>New (7d): +{stats?.newUsers7d ?? 0}</span>
                    <span className="font-semibold text-slate-700">
                      Active (7d): {stats?.activeUsers7d ?? 0}
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setSection("subscriptions")}
                  className={`bg-white border rounded-md p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors cursor-pointer ${
                    (stats?.pendingRequests ?? 0) > 0
                      ? "border-[#1D4ED8]"
                      : "border-slate-200 hover:border-[#1D4ED8]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Paid Subscribers
                    </span>
                    <CreditCard className="h-4 w-4 text-[#1D4ED8]" />
                  </div>
                  <div className="text-3xl font-extrabold text-slate-900 mt-2 tabular-nums">
                    {stats?.paidSubscribers ?? 0}
                  </div>
                  <div className="text-xs mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                    <span
                      className={
                        (stats?.pendingRequests ?? 0) > 0
                          ? "font-semibold text-[#1D4ED8]"
                          : "text-slate-500"
                      }
                    >
                      Pending queries: {stats?.pendingRequests ?? 0}
                    </span>
                    <span className="text-slate-500">
                      Blocked: {(stats?.blockedUsers ?? 0) + (stats?.blockedIps ?? 0)}
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-md p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Device Traffic Split
                    </span>
                    <Monitor className="h-4 w-4 text-slate-500" />
                  </div>
                  <div className="flex items-baseline gap-3 mt-2">
                    <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                      {desktopPct}%{" "}
                      <span className="text-xs font-medium text-slate-500">
                        Desktop
                      </span>
                    </span>
                    <span className="text-lg font-bold text-[#1D4ED8] tabular-nums">
                      {mobilePct}%{" "}
                      <span className="text-xs font-medium text-slate-500">
                        Mobile
                      </span>
                    </span>
                  </div>
                  <div className="mt-3 h-2 w-full bg-slate-100 flex overflow-hidden">
                    <div
                      className="bg-slate-900 h-full"
                      style={{ width: `${desktopPct}%` }}
                    />
                    <div
                      className="bg-[#1D4ED8] h-full"
                      style={{ width: `${mobilePct}%` }}
                    />
                    <div
                      className="bg-slate-400 h-full"
                      style={{ width: `${tabletPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 14-Day Platform Volume Chart + System Snapshot */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <div className="xl:col-span-2 bg-white border border-slate-200 rounded-md p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        14-Day Invoice Generation Trend
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Daily invoice output across all free and subscribed users (PKT)
                      </p>
                    </div>
                    <div className="text-xs font-semibold text-slate-600 tabular-nums">
                      Peak: {Math.max(0, ...series14d.map((d) => d.count))} / day
                    </div>
                  </div>

                  <div className="h-44 flex items-end gap-2 pt-4 pb-1 border-b border-slate-200">
                    {series14d.map((pt) => {
                      const heightPct =
                        pt.count > 0
                          ? Math.max(8, Math.round((pt.count / maxOverviewDaily) * 100))
                          : 3;
                      return (
                        <div
                          key={pt.date}
                          className="flex-1 flex flex-col items-center justify-end h-full group"
                          title={`${pt.label}: ${pt.count} invoices`}
                        >
                          <span className="text-[10.5px] font-bold text-slate-700 mb-1 tabular-nums">
                            {pt.count > 0 ? pt.count : ""}
                          </span>
                          <div
                            className={`w-full rounded-t-[2px] transition-colors ${
                              pt.count > 0
                                ? "bg-[#1D4ED8] group-hover:bg-[#1E40AF]"
                                : "bg-slate-100"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400 mt-2">
                    <span>{series14d[0]?.label || ""}</span>
                    <span>{series14d[6]?.label || ""}</span>
                    <span>{series14d[13]?.label || ""} (Today)</span>
                  </div>
                </div>

                {/* System Status & Top Users Snapshot */}
                <div className="bg-white border border-slate-200 rounded-md p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Platform Snapshot
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 mb-4">
                      Live operational limits & configuration
                    </p>

                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between py-2 border-b border-slate-100">
                        <span className="text-slate-600">Free Daily Limit</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {settings?.freeDailyLimit ?? 7} invoices / IP
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-slate-100">
                        <span className="text-slate-600">Public Templates</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {stats?.enabledTemplatesCount ?? 12} /{" "}
                          {stats?.totalTemplatesCount ?? 12} enabled
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-slate-100">
                        <span className="text-slate-600">Desktop / Mobile / Tablet</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {stats?.desktopInvoicesCount ?? 0} /{" "}
                          {stats?.mobileInvoicesCount ?? 0} /{" "}
                          {stats?.tabletInvoicesCount ?? 0}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <span className="text-slate-600">Blocked Users / IPs</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {stats?.blockedUsers ?? 0} users · {stats?.blockedIps ?? 0}{" "}
                          IPs
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSection("quotas")}
                      className="py-2 px-3 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 rounded cursor-pointer"
                    >
                      Edit Quotas
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection("users")}
                      className="py-2 px-3 bg-[#0F172A] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded transition-colors cursor-pointer"
                    >
                      Inspect Users
                    </button>
                  </div>
                </div>
              </div>

              {/* Bottom 2-Column Operational Queues */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                {/* Pending Subscriptions */}
                <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      Pending Subscription Approvals
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection("subscriptions")}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      View All
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {requests.filter((r) => r.status === "pending").slice(0, 5)
                      .length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        All caught up — no pending payment queries.
                      </div>
                    ) : (
                      requests
                        .filter((r) => r.status === "pending")
                        .slice(0, 5)
                        .map((req) => (
                          <div
                            key={req.id}
                            className="p-4 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">
                                {req.userName}{" "}
                                <span className="font-normal text-slate-500">
                                  ({req.userEmail})
                                </span>
                              </div>
                              <div className="text-slate-600 mt-0.5">
                                {getPlanDisplayName(req.planId)} ·{" "}
                                <strong>{req.pricePkr} PKR</strong> ·{" "}
                                {req.paymentMethod} · TID:{" "}
                                <code className="text-slate-900">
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
                                className="px-2.5 py-1.5 bg-[#1D4ED8] text-white text-[11px] font-semibold rounded hover:bg-[#1E40AF] cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  void handleReviewRequest(req.id, "reject")
                                }
                                className="px-2.5 py-1.5 border border-slate-300 bg-white text-red-700 text-[11px] font-semibold rounded hover:bg-red-50 cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </div>

                {/* Most Active Registered Users */}
                <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      Registered Users Spotlight
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection("users")}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Full Directory
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {users.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        No registered users yet.
                      </div>
                    ) : (
                      users.slice(0, 5).map((u) => (
                        <div
                          key={u.id}
                          onClick={() => openUserDrawer(u.id)}
                          className="p-4 flex items-center justify-between gap-3 text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-8 w-8 rounded bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                              {getInitials(u.name, u.email)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">
                                {u.name}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                                <span>{u.accountAgeLabel}</span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                  <DeviceIcon
                                    type={u.primaryDevice}
                                    className="h-3 w-3"
                                  />
                                  {u.primaryDevice}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-bold text-slate-900 tabular-nums">
                              {u.invoicesLast24h} today · {u.invoiceCount} total
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {getPlanDisplayName(u.plan)} · {u.lastActiveLabel}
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

          {/* ==================== 2. USERS & ANALYTICS ==================== */}
          {section === "users" && (
            <div className="space-y-6">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white border border-slate-200 rounded-md p-4">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                    Total Registered
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
                    {users.length}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-md p-4">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                    Active (Last 7d)
                  </div>
                  <div className="text-2xl font-extrabold text-[#1D4ED8] mt-1 tabular-nums">
                    {stats?.activeUsers7d ?? 0}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-md p-4">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                    Desktop / Mobile Users
                  </div>
                  <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                    {users.filter((u) => u.primaryDevice === "Desktop").length}{" "}
                    <span className="text-xs font-medium text-slate-400">Desk</span>{" "}
                    · {users.filter((u) => u.primaryDevice === "Mobile").length}{" "}
                    <span className="text-xs font-medium text-slate-400">Mob</span>
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-md p-4">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                    Blocked Accounts
                  </div>
                  <div className="text-2xl font-extrabold text-red-700 mt-1 tabular-nums">
                    {users.filter((u) => u.isBlocked).length}
                  </div>
                </div>
              </div>

              {/* Users Directory Table */}
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-64">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search user, email, IP, OS..."
                        className={`${inputCls} pl-8`}
                      />
                    </div>

                    <select
                      value={userPlanFilter}
                      onChange={(e) =>
                        setUserPlanFilter(e.target.value as "all" | PlanId)
                      }
                      className="border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 rounded focus:border-[#1D4ED8] focus:outline-none"
                    >
                      <option value="all">All Plans</option>
                      <option value="free">Free</option>
                      <option value="basic">Basic</option>
                      <option value="pro">Pro</option>
                      <option value="premium">Premium</option>
                    </select>

                    <select
                      value={userDeviceFilter}
                      onChange={(e) =>
                        setUserDeviceFilter(
                          e.target.value as
                            | "all"
                            | "Desktop"
                            | "Mobile"
                            | "Tablet"
                        )
                      }
                      className="border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 rounded focus:border-[#1D4ED8] focus:outline-none"
                    >
                      <option value="all">All Devices</option>
                      <option value="Desktop">Desktop</option>
                      <option value="Mobile">Mobile</option>
                      <option value="Tablet">Tablet</option>
                    </select>
                  </div>

                  <span className="text-xs font-medium text-slate-500">
                    Click any user to open full 14-day dossier
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4 font-semibold">User & Age</th>
                        <th className="py-3 px-4 font-semibold">
                          Daily / Total Usage
                        </th>
                        <th className="py-3 px-4 font-semibold">
                          Device & Platform
                        </th>
                        <th className="py-3 px-4 font-semibold">Last Active</th>
                        <th className="py-3 px-4 font-semibold">Plan</th>
                        <th className="py-3 px-4 font-semibold text-right">
                          Controls
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-10 text-center text-slate-500"
                          >
                            No users match your filters.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u) => (
                          <tr
                            key={u.id}
                            className="hover:bg-slate-50/80 transition-colors"
                          >
                            <td className="py-3.5 px-4">
                              <button
                                type="button"
                                onClick={() => openUserDrawer(u.id)}
                                className="flex items-center gap-3 text-left cursor-pointer group"
                              >
                                <div className="h-9 w-9 rounded bg-[#0F172A] group-hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center shrink-0 transition-colors">
                                  {getInitials(u.name, u.email)}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 group-hover:text-[#1D4ED8] flex items-center gap-2">
                                    <span className="truncate">{u.name}</span>
                                    {u.isBlocked && (
                                      <span className="px-1.5 py-0.5 text-[9.5px] font-bold uppercase bg-red-50 text-red-700 border border-red-200 rounded">
                                        Blocked
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {u.email}
                                  </div>
                                  <div className="text-[10.5px] font-semibold text-slate-600 mt-0.5">
                                    {u.accountAgeLabel} · Joined{" "}
                                    {new Date(u.createdAt).toLocaleDateString()}
                                  </div>
                                </div>
                              </button>
                            </td>

                            <td className="py-3.5 px-4 tabular-nums">
                              <div className="font-bold text-slate-900">
                                {u.invoicesLast24h}{" "}
                                <span className="font-normal text-slate-500">
                                  today
                                </span>{" "}
                                · {u.invoicesLast7d}{" "}
                                <span className="font-normal text-slate-500">
                                  / 7d
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                Total: <strong>{u.invoiceCount}</strong> · Avg{" "}
                                {u.avgPerDay}/day
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                                <DeviceIcon
                                  type={u.primaryDevice}
                                  className="h-3.5 w-3.5 text-[#1D4ED8]"
                                />
                                <span>{u.primaryDevice}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {u.lastOs} · {u.lastBrowser}
                              </div>
                              {u.lastIp && (
                                <code className="text-[10px] text-slate-400">
                                  {u.lastIp}
                                </code>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-900 flex items-center gap-1">
                                <Clock className="h-3 w-3 text-slate-400" />
                                <span>{u.lastActiveLabel}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                {u.loginCount}{" "}
                                {u.loginCount === 1 ? "sign-in" : "sign-ins"}
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <select
                                value={u.plan}
                                disabled={saving}
                                onChange={(e) =>
                                  void handleUpdateUser(u.id, {
                                    plan: e.target.value as PlanId,
                                  })
                                }
                                className="border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-900 rounded focus:border-[#1D4ED8] focus:outline-none"
                              >
                                <option value="free">Free</option>
                                <option value="basic">Basic</option>
                                <option value="pro">Pro</option>
                                <option value="premium">Premium</option>
                              </select>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openUserDrawer(u.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 bg-white hover:border-[#1D4ED8] hover:text-[#1D4ED8] text-[11px] font-semibold text-slate-700 rounded cursor-pointer"
                                >
                                  <Eye className="h-3 w-3" />
                                  Inspect
                                </button>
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
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded border cursor-pointer ${
                                    u.isBlocked
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                                      : "bg-white text-red-700 border-red-200 hover:bg-red-50"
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
                                      Block
                                    </>
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Blocked IP Addresses Manager */}
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                    Blocked IP Addresses ({blockedIps.length})
                  </h2>
                </div>
                <div className="p-5 space-y-4">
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
                      className="px-4 py-2 bg-red-700 text-white text-xs font-semibold rounded hover:bg-red-800 cursor-pointer"
                    >
                      Block IP
                    </button>
                  </form>

                  {blockedIps.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No IP addresses are currently blocked.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded">
                      {blockedIps.map((rec) => (
                        <div
                          key={rec.id}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <code className="font-bold text-slate-900">
                              {rec.ip}
                            </code>
                            <span className="text-slate-500 ml-3">
                              {rec.reason}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleUnblockIp(rec.id)}
                            className="px-2.5 py-1 border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 rounded cursor-pointer"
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

          {/* ==================== 3. SUBSCRIPTIONS ==================== */}
          {section === "subscriptions" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex border border-slate-300 rounded overflow-hidden bg-white">
                  {(["pending", "approved", "rejected", "all"] as const).map(
                    (tab, idx) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setReqFilter(tab)}
                        className={`px-3.5 py-2 text-xs font-semibold capitalize cursor-pointer ${
                          idx > 0 ? "border-l border-slate-300" : ""
                        } ${
                          reqFilter === tab
                            ? "bg-[#1D4ED8] text-white"
                            : "bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {tab}
                      </button>
                    )
                  )}
                </div>
                <span className="text-xs text-slate-500">
                  Showing {filteredRequests.length} request
                  {filteredRequests.length === 1 ? "" : "s"}
                </span>
              </div>

              {filteredRequests.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-xs text-slate-500">
                  No {reqFilter === "all" ? "" : reqFilter} subscription requests found.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredRequests.map((req) => (
                    <div
                      key={req.id}
                      className="bg-white border border-slate-200 rounded-md p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        {req.receiptImageDataUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxImage(req.receiptImageDataUrl)
                            }
                            className="shrink-0 border border-slate-300 rounded overflow-hidden hover:border-[#1D4ED8] cursor-pointer"
                            title="Inspect full receipt screenshot"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={req.receiptImageDataUrl}
                              alt="Receipt screenshot"
                              className="h-20 w-20 object-cover bg-slate-50"
                            />
                          </button>
                        ) : (
                          <div className="h-20 w-20 shrink-0 border border-dashed border-slate-300 bg-slate-50 rounded flex flex-col items-center justify-center text-[10px] text-slate-500 text-center px-1">
                            <ImageIcon className="h-4 w-4 mb-1 text-slate-400" />
                            No Image
                          </div>
                        )}

                        <div className="text-xs space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openUserDrawer(req.userId)}
                              className="text-sm font-bold text-slate-900 hover:text-[#1D4ED8] cursor-pointer"
                            >
                              {req.userName}
                            </button>
                            <span className="text-slate-500">
                              ({req.userEmail})
                            </span>
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${
                                req.status === "approved"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : req.status === "rejected"
                                  ? "bg-red-50 text-red-700 border-red-200"
                                  : "bg-blue-50 text-[#1D4ED8] border-blue-200"
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>

                          <div className="text-slate-700">
                            Plan:{" "}
                            <strong className="text-slate-900">
                              {getPlanDisplayName(req.planId)} ({req.pricePkr}{" "}
                              PKR)
                            </strong>{" "}
                            · Method: <strong>{req.paymentMethod}</strong>
                          </div>

                          <div className="text-slate-700">
                            Transaction ID:{" "}
                            <code className="bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded font-semibold text-slate-900">
                              {req.transactionRef}
                            </code>
                            {req.phone && (
                              <span className="ml-3">
                                Phone: <strong>{req.phone}</strong>
                              </span>
                            )}
                          </div>

                          <div className="text-[11px] text-slate-500">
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
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1D4ED8] text-white text-xs font-semibold rounded hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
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
                            className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-white text-red-700 text-xs font-semibold rounded hover:bg-red-50 disabled:opacity-50 cursor-pointer"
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

          {/* ==================== 4. TEMPLATES MANAGER ==================== */}
          {section === "templates" && settings && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {INVOICE_TEMPLATES.map((tpl) => {
                const disabled = settings.disabledTemplates.includes(tpl.id);
                return (
                  <div
                    key={tpl.id}
                    className={`border rounded-md p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                      disabled
                        ? "border-slate-200 bg-slate-50 opacity-75"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          {tpl.name}
                        </h3>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${
                            disabled
                              ? "bg-red-50 text-red-700 border-red-200"
                              : "bg-emerald-50 text-emerald-800 border-emerald-200"
                          }`}
                        >
                          {disabled ? "Disabled" : "Public"}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-[#1D4ED8] mt-1">
                        {tpl.category} ·{" "}
                        <code className="text-slate-500 font-normal">
                          {tpl.id}
                        </code>
                      </div>
                      <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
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
                          : "bg-white text-red-700 border-slate-300 hover:bg-red-50 hover:border-red-200"
                      }`}
                    >
                      {disabled ? "Enable for Public" : "Disable from Public"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* ==================== 5. QUOTAS & PRICING ==================== */}
          {section === "quotas" && settings && (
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
              className="max-w-3xl bg-white border border-slate-200 rounded-md p-6 space-y-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <div className="pb-5 border-b border-slate-200">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3">
                  Free Tier (Anonymous & Free Accounts)
                </h2>
                <div className="max-w-xs">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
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

              <div className="space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  Paid Subscription Plans
                </h2>

                {(["basic", "pro", "premium"] as const).map((planKey) => {
                  const planCfg = settings.plans[planKey];
                  const isUnlimited = planCfg.dailyLimit === null;

                  return (
                    <div
                      key={planKey}
                      className="border border-slate-200 bg-slate-50/70 p-4 rounded grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
                    >
                      <div>
                        <div className="text-xs font-bold uppercase text-[#1D4ED8] mb-1.5">
                          {planKey} Plan
                        </div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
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
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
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
                          className={`${inputCls} disabled:bg-slate-200`}
                        />
                      </div>

                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-900 pb-2 cursor-pointer">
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
          )}

          {/* ==================== 6. PAYMENT ACCOUNTS ==================== */}
          {section === "payments" && settings && (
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
                    className="border border-slate-200 bg-white rounded-md p-5 space-y-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                      <h3 className="text-sm font-bold text-slate-900">
                        {acc.label}
                      </h3>
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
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
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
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
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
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
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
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
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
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
          )}

          {/* ==================== 7. ALL INVOICES ==================== */}
          {section === "invoices" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    placeholder="Filter by invoice #, IP, client, template..."
                    className={`${inputCls} pl-8`}
                  />
                </div>
                <span className="text-xs text-slate-500">
                  Showing {filteredInvoices.length} record
                  {filteredInvoices.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4 font-semibold">Invoice #</th>
                        <th className="py-3 px-4 font-semibold">From / Client</th>
                        <th className="py-3 px-4 font-semibold">Device</th>
                        <th className="py-3 px-4 font-semibold">Template</th>
                        <th className="py-3 px-4 font-semibold text-right">
                          Total
                        </th>
                        <th className="py-3 px-4 font-semibold">Client IP</th>
                        <th className="py-3 px-4 font-semibold text-right">
                          IP Control
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredInvoices.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-10 text-center text-slate-500"
                          >
                            No invoices match your filter.
                          </td>
                        </tr>
                      ) : (
                        filteredInvoices.map((inv) => {
                          const isIpBlocked = blockedIpSet.has(inv.clientIp);
                          const dev = parseUserAgent(inv.userAgent);
                          return (
                            <tr key={inv.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4">
                                <div className="font-bold text-slate-900">
                                  {inv.invoiceNumber}
                                </div>
                                <div className="text-[10.5px] text-slate-500">
                                  {new Date(inv.createdAt).toLocaleString()}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="text-slate-900 font-medium">
                                  {inv.senderCompany || "—"}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  To: {inv.clientCompany || "—"}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                                  <DeviceIcon
                                    type={dev.deviceType}
                                    className="h-3.5 w-3.5 text-[#1D4ED8]"
                                  />
                                  <span>{dev.deviceType}</span>
                                </div>
                                <div className="text-[10.5px] text-slate-500">
                                  {dev.os} · {dev.browser}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-slate-600">
                                <div>{inv.templateId}</div>
                                <div className="text-[10px] uppercase font-semibold text-slate-400">
                                  {inv.planAtGeneration || "free"}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums">
                                {formatMoney(inv.total, inv.currency)}
                              </td>
                              <td className="py-3 px-4">
                                <code className="text-[11px] text-slate-800">
                                  {inv.clientIp}
                                </code>
                              </td>
                              <td className="py-3 px-4 text-right">
                                {isIpBlocked ? (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() =>
                                      void handleUnblockIp(inv.clientIp)
                                    }
                                    className="px-2.5 py-1 border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-semibold rounded cursor-pointer"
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
                                    className="px-2.5 py-1 border border-red-200 bg-white text-red-700 hover:bg-red-50 text-[11px] font-semibold rounded cursor-pointer"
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

      {/* User Detail Slide-Over Dossier */}
      <UserDetailDrawer
        open={drawerOpen}
        loading={drawerLoading}
        detail={userDetail}
        blockedIpSet={blockedIpSet}
        saving={saving}
        onClose={() => setDrawerOpen(false)}
        onUpdateUser={handleUpdateUser}
        onBlockIp={handleAddBlockedIp}
        onUnblockIp={handleUnblockIp}
        onOpenReceipt={(url) => setLightboxImage(url)}
      />

      {/* Receipt Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/75 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-md max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="text-xs font-bold text-slate-900">
                Payment Receipt Screenshot
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1 border border-slate-300 bg-white rounded hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 bg-[#0F172A] flex justify-center max-h-[78vh] overflow-auto">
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
