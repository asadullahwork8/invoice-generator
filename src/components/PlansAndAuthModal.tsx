"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  X,
  Lock,
  User,
  CreditCard,
  ArrowLeft,
  Loader2,
  CheckSquare,
  AlertCircle,
} from "lucide-react";
import {
  getPlanDisplayName,
  PlanDefinition,
  SUBSCRIPTION_PLANS,
} from "@/lib/plans";
import { UserProfile } from "@/types/invoice";

export type PlansModalReason = "plans" | "watermark" | "history" | "quota" | "login";

interface PlansAndAuthModalProps {
  open: boolean;
  initialReason: PlansModalReason;
  user: UserProfile | null;
  onClose: () => void;
  onAuthChange: (user: UserProfile | null) => void;
}

type ModalStep = "plans" | "auth" | "checkout" | "submitted";

const inputCls =
  "w-full border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] rounded focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15";

export const PlansAndAuthModal: React.FC<PlansAndAuthModalProps> = (props) => {
  if (!props.open) return null;
  return <PlansAndAuthModalContent {...props} />;
};

const PlansAndAuthModalContent: React.FC<PlansAndAuthModalProps> = ({
  open,
  initialReason,
  user,
  onClose,
  onAuthChange,
}) => {
  const [step, setStep] = useState<ModalStep>(
    initialReason === "login" ? "auth" : "plans"
  );
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [selectedPlan, setSelectedPlan] = useState<PlanDefinition | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("JazzCash");
  const [transactionRef, setTransactionRef] = useState("");
  const [phone, setPhone] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const reasonBanner =
    initialReason === "watermark"
      ? "To remove the InvoiceDesk watermark, select a subscription plan below and log in to your account."
      : initialReason === "history"
      ? "Invoice History is included with Basic, Pro, and Premium plans. Choose a plan and log in to unlock it."
      : initialReason === "quota"
      ? "Upgrade your daily invoice limit (15/day, 25/day, or Unlimited) by selecting a plan below."
      : null;

  const handleChoosePlan = (plan: PlanDefinition) => {
    setError(null);
    setSelectedPlan(plan);
    if (!user) {
      setStep("auth");
    } else {
      setStep("checkout");
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint =
        authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        authMode === "login"
          ? { email, password }
          : { name, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }

      onAuthChange(data.user);
      setPassword("");

      if (selectedPlan) {
        setStep("checkout");
      } else {
        onClose();
      }
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubscriptionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/subscriptions/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedPlan.id,
          paymentMethod,
          transactionRef,
          phone,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Could not submit subscription request.");
        return;
      }

      if (data.user) {
        onAuthChange(data.user);
      }
      setSubmittedMessage(
        data.message ||
          `Your ${selectedPlan.name} plan (${selectedPlan.pricePkr} PKR) request has been submitted.`
      );
      setStep("submitted");
    } catch {
      setError("Network error while submitting request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plans-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          step === "plans" ? "max-w-4xl" : "max-w-md"
        } border border-[#D1D5DB] bg-white shadow-xl rounded-md overflow-hidden my-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4 bg-[#F9FAFB]">
          <div className="flex items-center gap-2.5">
            {step !== "plans" && step !== "submitted" && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep("plans");
                }}
                className="flex h-8 w-8 items-center justify-center border border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F3F4F6] rounded cursor-pointer"
                title="Back to plans"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div className="flex h-8 w-8 items-center justify-center bg-[#1D4ED8] text-white rounded">
              {step === "auth" ? (
                <User className="h-4 w-4" />
              ) : (
                <CreditCard className="h-4 w-4" />
              )}
            </div>
            <div>
              <h2
                id="plans-modal-title"
                className="text-base font-bold text-[#111827]"
              >
                {step === "plans"
                  ? "Subscription Plans"
                  : step === "auth"
                  ? authMode === "login"
                    ? "Sign In to InvoiceDesk"
                    : "Create Your Account"
                  : step === "checkout"
                  ? `Subscribe to ${selectedPlan?.name} Plan`
                  : "Subscription Request Submitted"}
              </h2>
              <p className="text-xs text-[#6B7280]">
                {step === "plans"
                  ? "Upgrade your daily IP quota, unlock Invoice History, and remove the watermark."
                  : step === "auth"
                  ? "Log in or register to link your subscription and remove watermarks."
                  : step === "checkout"
                  ? `${selectedPlan?.pricePkr} PKR / month · ${selectedPlan?.dailyLimitLabel}`
                  : "Your request has been saved to our database."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center border border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] rounded cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {error && (
            <div className="mb-4 border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 rounded text-xs text-[#991B1B] flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: PLANS GRID */}
          {step === "plans" && (
            <div>
              {reasonBanner && (
                <div className="mb-5 border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 rounded text-xs font-medium text-[#1E3A8A] flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                  <span>{reasonBanner}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {SUBSCRIPTION_PLANS.map((plan) => {
                  const isCurrent = user?.plan === plan.id;
                  const isPending = user?.pendingPlan === plan.id;

                  return (
                    <div
                      key={plan.id}
                      className={`flex flex-col justify-between border rounded-md p-5 bg-white ${
                        plan.highlight
                          ? "border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15"
                          : "border-[#D1D5DB]"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <h3 className="text-base font-bold text-[#111827]">
                            {plan.name}
                          </h3>
                          {plan.highlight && (
                            <span className="bg-[#1D4ED8] text-white text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded">
                              Most Popular
                            </span>
                          )}
                        </div>

                        <div className="flex items-baseline gap-1 mt-2">
                          <span className="text-3xl font-extrabold text-[#111827] tabular-nums">
                            {plan.pricePkr}
                          </span>
                          <span className="text-xs font-bold text-[#374151]">
                            PKR
                          </span>
                          <span className="text-xs text-[#6B7280]">
                            / {plan.billingCycle}
                          </span>
                        </div>

                        <div className="mt-2.5 inline-block border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 rounded text-xs font-semibold text-[#1D4ED8]">
                          {plan.dailyLimitLabel}
                        </div>

                        <p className="text-xs text-[#4B5563] mt-3 leading-relaxed">
                          {plan.summary}
                        </p>

                        <ul className="mt-4 pt-4 border-t border-[#E5E7EB] space-y-2.5">
                          {plan.features.map((feat) => (
                            <li
                              key={feat}
                              className="flex items-start gap-2 text-xs text-[#374151]"
                            >
                              <Check className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-6">
                        <button
                          type="button"
                          disabled={isCurrent}
                          onClick={() => handleChoosePlan(plan)}
                          className={`w-full py-2.5 px-3 text-xs font-semibold rounded border transition-colors cursor-pointer disabled:cursor-default ${
                            isCurrent
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                              : plan.highlight
                              ? "bg-[#1D4ED8] text-white border-[#1D4ED8] hover:bg-[#1E40AF]"
                              : "bg-[#111827] text-white border-[#111827] hover:bg-[#1D4ED8] hover:border-[#1D4ED8]"
                          }`}
                        >
                          {isCurrent
                            ? "Current Active Plan"
                            : isPending
                            ? "Pending Verification — Update"
                            : `Choose ${plan.name} (${plan.pricePkr} PKR)`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B7280]">
                <div>
                  <strong className="text-[#111827]">Free Tier:</strong> 0 PKR · 7
                  invoices/day per IP · Includes InvoiceDesk watermark · History locked
                </div>
                {!user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlan(null);
                      setStep("auth");
                    }}
                    className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer shrink-0 text-left sm:text-right"
                  >
                    Already have an account? Sign In
                  </button>
                ) : (
                  <span className="shrink-0 text-[#374151]">
                    Signed in as <strong>{user.email}</strong> (
                    {getPlanDisplayName(user.plan)})
                  </span>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: AUTH (LOGIN / REGISTER) */}
          {step === "auth" && (
            <div>
              {selectedPlan && (
                <div className="mb-4 border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 rounded text-xs text-[#1E3A8A]">
                  Selected Plan:{" "}
                  <strong>
                    {selectedPlan.name} ({selectedPlan.pricePkr} PKR / month ·{" "}
                    {selectedPlan.dailyLimitLabel})
                  </strong>
                  . Sign in or create an account to continue.
                </div>
              )}

              <div className="grid grid-cols-2 border border-[#D1D5DB] rounded overflow-hidden mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setAuthMode("login");
                  }}
                  className={`py-2 text-xs font-semibold cursor-pointer ${
                    authMode === "login"
                      ? "bg-[#1D4ED8] text-white"
                      : "bg-white text-[#374151] hover:bg-[#F3F4F6]"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setAuthMode("register");
                  }}
                  className={`py-2 text-xs font-semibold border-l border-[#D1D5DB] cursor-pointer ${
                    authMode === "register"
                      ? "bg-[#1D4ED8] text-white"
                      : "bg-white text-[#374151] hover:bg-[#F3F4F6]"
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3.5">
                {authMode === "register" && (
                  <div>
                    <label className="block text-xs font-medium text-[#374151] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name or business name"
                      className={inputCls}
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#374151] mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#374151] mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className={inputCls}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-[#1D4ED8] text-white text-xs font-semibold rounded hover:bg-[#1E40AF] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {authMode === "login"
                      ? selectedPlan
                        ? `Sign In & Continue to ${selectedPlan.name}`
                        : "Sign In"
                      : selectedPlan
                      ? `Create Account & Continue to ${selectedPlan.name}`
                      : "Create Account"}
                  </span>
                </button>
              </form>
            </div>
          )}

          {/* STEP 3: SUBSCRIPTION CHECKOUT / REQUEST */}
          {step === "checkout" && selectedPlan && user && (
            <form onSubmit={handleSubscriptionSubmit} className="space-y-4">
              <div className="border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 rounded space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Account</span>
                  <span className="font-semibold text-[#111827]">
                    {user.email}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Plan</span>
                  <span className="font-semibold text-[#111827]">
                    {selectedPlan.name} ({selectedPlan.dailyLimitLabel})
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-[#E5E7EB]">
                  <span className="font-semibold text-[#111827]">Total Due</span>
                  <span className="font-bold text-[#1D4ED8]">
                    {selectedPlan.pricePkr} PKR / month
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className={inputCls}
                >
                  <option value="JazzCash">JazzCash</option>
                  <option value="EasyPaisa">EasyPaisa</option>
                  <option value="Bank Transfer (IBFT)">Bank Transfer (IBFT)</option>
                  <option value="SadaPay / NayaPay">SadaPay / NayaPay</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">
                  Transaction Reference / Payment ID
                </label>
                <input
                  type="text"
                  required
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="Enter transfer reference or TID"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] mb-1">
                  Contact / WhatsApp Number
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#1D4ED8] text-white text-xs font-semibold rounded hover:bg-[#1E40AF] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  Submit {selectedPlan.name} Subscription ({selectedPlan.pricePkr}{" "}
                  PKR)
                </span>
              </button>
            </form>
          )}

          {/* STEP 4: SUBMITTED */}
          {step === "submitted" && (
            <div className="space-y-4">
              <div className="border border-[#BFDBFE] bg-[#EFF6FF] p-4 rounded flex items-start gap-3">
                <CheckSquare className="h-5 w-5 text-[#1D4ED8] shrink-0 mt-0.5" />
                <div className="text-xs text-[#1E3A8A] leading-relaxed">
                  <div className="font-bold text-sm text-[#111827] mb-1">
                    Request Received
                  </div>
                  {submittedMessage}
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-[#111827] text-white text-xs font-semibold rounded hover:bg-[#1F2937] cursor-pointer"
                >
                  Return to Editor
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
