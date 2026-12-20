"use client";

import React, { useEffect } from "react";
import {
  X,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Clock,
  Calendar,
  FileText,
  Ban,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  Layers,
  Image as ImageIcon,
} from "lucide-react";
import { AdminUserDetail } from "@/types/admin";
import { getPlanDisplayName, PlanId } from "@/lib/plans";
import { formatMoney } from "@/lib/calculations";
import { DeviceCategory } from "@/lib/device";

interface UserDetailDrawerProps {
  open: boolean;
  loading: boolean;
  detail: AdminUserDetail | null;
  blockedIpSet: Set<string>;
  saving: boolean;
  onClose: () => void;
  onUpdateUser: (
    userId: string,
    patch: { plan?: PlanId; isBlocked?: boolean; blockedReason?: string }
  ) => Promise<void>;
  onBlockIp: (ip: string, reason: string) => Promise<void>;
  onUnblockIp: (ip: string) => Promise<void>;
  onOpenReceipt: (dataUrl: string) => void;
}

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
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export const UserDetailDrawer: React.FC<UserDetailDrawerProps> = ({
  open,
  loading,
  detail,
  blockedIpSet,
  saving,
  onClose,
  onUpdateUser,
  onBlockIp,
  onUnblockIp,
  onOpenReceipt,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const user = detail?.user;
  const maxDaily = Math.max(
    1,
    ...(detail?.dailySeries14d.map((d) => d.count) ?? [1])
  );
  const totalDeviceHits = detail
    ? detail.deviceBreakdown.desktop +
      detail.deviceBreakdown.mobile +
      detail.deviceBreakdown.tablet
    : 0;

  const pct = (count: number) =>
    totalDeviceHits > 0 ? Math.round((count / totalDeviceHits) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#F8FAFC] h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Drawer Bar */}
        <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-10 w-10 rounded-md bg-[#0F172A] text-white flex items-center justify-center text-sm font-bold shrink-0">
              {user ? getInitials(user.name, user.email) : "US"}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 truncate">
                  {user ? user.name : "User Dossier"}
                </h2>
                {user?.isBlocked && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-700 border border-red-200 rounded">
                    Blocked
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate">
                {user ? user.email : "Loading account telemetry..."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close user detail"
            className="h-8 w-8 flex items-center justify-center border border-slate-200 bg-white text-slate-500 hover:text-slate-900 hover:bg-slate-50 rounded cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {loading || !detail || !user ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-[#1D4ED8]" />
              <span>Loading user analytics, device history, and invoices...</span>
            </div>
          ) : (
            <>
              {/* Account Controls & Tenure Strip */}
              <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Calendar className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    <span>
                      Joined{" "}
                      <strong className="text-slate-900">
                        {new Date(user.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </strong>
                    </span>
                  </div>
                  <div className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-[11px] font-semibold text-slate-800">
                    Server Age: {user.accountAgeLabel}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={user.plan}
                    disabled={saving}
                    onChange={(e) =>
                      void onUpdateUser(user.id, {
                        plan: e.target.value as PlanId,
                      })
                    }
                    className="border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 rounded focus:border-[#1D4ED8] focus:outline-none"
                  >
                    <option value="free">Free Plan</option>
                    <option value="basic">Basic Plan</option>
                    <option value="pro">Pro Plan</option>
                    <option value="premium">Premium Plan</option>
                  </select>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void onUpdateUser(user.id, {
                        isBlocked: !user.isBlocked,
                        blockedReason: !user.isBlocked
                          ? "Suspended by administrator"
                          : "",
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                      user.isBlocked
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                        : "bg-white text-red-700 border-red-200 hover:bg-red-50"
                    }`}
                  >
                    {user.isBlocked ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Unblock
                      </>
                    ) : (
                      <>
                        <Ban className="h-3.5 w-3.5" />
                        Block User
                      </>
                    )}
                  </button>
                </div>
              </div>

              {user.isBlocked && user.blockedReason && (
                <div className="bg-red-50 border border-red-200 rounded-md px-4 py-3 text-xs text-red-800 flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-red-600 shrink-0" />
                  <span>
                    <strong>Suspension Reason:</strong> {user.blockedReason}
                  </span>
                </div>
              )}

              {/* 4 Usage Telemetry KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-md p-3.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                    Today (24h)
                  </div>
                  <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {user.invoicesLast24h}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    invoices generated
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-md p-3.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                    Last 7 Days
                  </div>
                  <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {user.invoicesLast7d}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Avg {user.avgPerDay}/day
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-md p-3.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                    All-Time Total
                  </div>
                  <div className="text-2xl font-bold text-[#1D4ED8] mt-1 tabular-nums">
                    {user.invoiceCount}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {user.favoriteTemplate || "No template yet"}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-md p-3.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                    Activity
                  </div>
                  <div className="text-xl font-bold text-slate-900 mt-1 truncate">
                    {user.lastActiveLabel}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {user.loginCount} {user.loginCount === 1 ? "sign-in" : "sign-ins"}
                  </div>
                </div>
              </div>

              {/* 14-Day Daily Invoice Chart */}
              <div className="bg-white border border-slate-200 rounded-md p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      Daily Invoice Activity (Last 14 Days)
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Per-day invoice generations tracked for this user
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-700 tabular-nums">
                    Peak: {Math.max(...detail.dailySeries14d.map((d) => d.count))}/day
                  </span>
                </div>

                <div className="h-32 flex items-end gap-1.5 pt-4 pb-1 border-b border-slate-200">
                  {detail.dailySeries14d.map((pt) => {
                    const heightPct =
                      pt.count > 0 ? Math.max(10, Math.round((pt.count / maxDaily) * 100)) : 4;
                    return (
                      <div
                        key={pt.date}
                        className="flex-1 flex flex-col items-center justify-end h-full group"
                        title={`${pt.label}: ${pt.count} invoice${pt.count === 1 ? "" : "s"}`}
                      >
                        <span className="text-[10px] font-semibold text-slate-700 mb-1 tabular-nums opacity-80">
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
                <div className="flex justify-between text-[10px] text-slate-400 mt-1.5">
                  <span>{detail.dailySeries14d[0]?.label}</span>
                  <span>{detail.dailySeries14d[6]?.label}</span>
                  <span>{detail.dailySeries14d[13]?.label} (Today)</span>
                </div>
              </div>

              {/* Device & Platform Breakdown + Favorite Templates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      Device & Browser
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                      <DeviceIcon type={user.primaryDevice} className="h-3 w-3" />
                      {user.primaryDevice}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    {[
                      {
                        label: "Desktop",
                        count: detail.deviceBreakdown.desktop,
                        icon: <Monitor className="h-3.5 w-3.5 text-slate-600" />,
                        barColor: "bg-[#1D4ED8]",
                      },
                      {
                        label: "Mobile",
                        count: detail.deviceBreakdown.mobile,
                        icon: <Smartphone className="h-3.5 w-3.5 text-slate-600" />,
                        barColor: "bg-slate-800",
                      },
                      {
                        label: "Tablet",
                        count: detail.deviceBreakdown.tablet,
                        icon: <Tablet className="h-3.5 w-3.5 text-slate-600" />,
                        barColor: "bg-slate-400",
                      },
                    ].map((row) => (
                      <div key={row.label}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                            {row.icon}
                            {row.label}
                          </span>
                          <span className="tabular-nums text-slate-600 font-semibold">
                            {row.count} ({pct(row.count)}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full ${row.barColor}`}
                            style={{ width: `${pct(row.count)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 text-[11px] text-slate-600 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Last OS / Browser</span>
                      <span className="font-semibold text-slate-900">
                        {user.lastOs} · {user.lastBrowser}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Last Seen</span>
                      <span className="font-semibold text-slate-900 flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-400" />
                        {user.lastActiveLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Templates & Known IPs */}
                <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    IP Addresses Used ({detail.knownIps.length})
                  </h3>

                  {detail.knownIps.length === 0 ? (
                    <p className="text-xs text-slate-500">No IP recorded yet.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {detail.knownIps.map((ip) => {
                        const isBlocked = blockedIpSet.has(ip);
                        return (
                          <div
                            key={ip}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs"
                          >
                            <code className="font-semibold text-slate-900 text-[11px]">
                              {ip}
                            </code>
                            {isBlocked ? (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void onUnblockIp(ip)}
                                className="px-2 py-0.5 text-[10.5px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded cursor-pointer"
                              >
                                Unblock
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  void onBlockIp(ip, `Blocked from user ${user.email}`)
                                }
                                className="px-2 py-0.5 text-[10.5px] font-semibold bg-white text-red-700 border border-red-200 hover:bg-red-50 rounded cursor-pointer"
                              >
                                Block IP
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {detail.templateUsage.length > 0 && (
                    <div className="pt-2.5 border-t border-slate-100">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1">
                        <Layers className="h-3 w-3" />
                        Top Templates
                      </div>
                      <div className="space-y-1">
                        {detail.templateUsage.slice(0, 3).map((t) => (
                          <div
                            key={t.templateId}
                            className="flex justify-between text-[11px]"
                          >
                            <span className="text-slate-700 truncate">
                              {t.templateId}
                            </span>
                            <span className="font-semibold text-slate-900 tabular-nums">
                              {t.count}x
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Invoices by This User */}
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    Recent Invoices ({detail.recentInvoices.length})
                  </h3>
                </div>
                {detail.recentInvoices.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-500">
                    This user has not generated any signed-in invoices yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {detail.recentInvoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {inv.invoiceNumber}{" "}
                            <span className="font-normal text-slate-500">
                              — {inv.clientCompany || "Client"}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                            <span>{inv.templateId}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <DeviceIcon type={inv.deviceType} className="h-3 w-3" />
                              {inv.deviceType} ({inv.os})
                            </span>
                            <span>·</span>
                            <code>{inv.clientIp}</code>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-bold text-slate-900 tabular-nums">
                            {formatMoney(inv.total, inv.currency)}
                          </div>
                          <div className="text-[10.5px] text-slate-500">
                            {new Date(inv.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Subscription Requests by This User */}
              {detail.subscriptionRequests.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      Subscription History ({detail.subscriptionRequests.length})
                    </h3>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {detail.subscriptionRequests.map((req) => (
                      <div
                        key={req.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {getPlanDisplayName(req.planId)} ({req.pricePkr} PKR) ·{" "}
                            <span className="uppercase text-[10.5px] text-[#1D4ED8]">
                              {req.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {req.paymentMethod} · TID:{" "}
                            <code className="text-slate-800">{req.transactionRef}</code>{" "}
                            · {new Date(req.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                        {req.receiptImageDataUrl && (
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(req.receiptImageDataUrl!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-[#1D4ED8] text-[11px] font-semibold rounded cursor-pointer shrink-0"
                          >
                            <ImageIcon className="h-3 w-3" />
                            Receipt
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
