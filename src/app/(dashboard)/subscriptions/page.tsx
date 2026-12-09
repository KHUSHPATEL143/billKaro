"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  ArrowUpDown,
  Pause,
  Play,
  XCircle,
  RefreshCw,
  History,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/DashboardSidebarLayout";
import { StatusBadge } from "@/components/StatusBadge";
import { SlideOver } from "@/components/SlideOver";
import {
  formatCents,
  formatDate,
  formatInterval,
  type BillingInterval,
} from "@/lib/format";

interface SubscriptionRecord {
  _id: string;
  status: "Active" | "Paused" | "Cancelled" | "Past Due";
  startDate: string;
  nextBillingDate: string;
  customerId: { _id: string; name: string; email: string; company?: string } | null;
  productId: { _id: string; name: string } | null;
  planId: {
    _id: string;
    name: string;
    priceCents: number;
    interval: BillingInterval;
  } | null;
  history: Array<{
    action: string;
    fromPlanName?: string;
    toPlanName?: string;
    note?: string;
    timestamp: string;
  }>;
}

interface CustomerOption {
  _id: string;
  name: string;
  company?: string;
}

interface PlanOption {
  _id: string;
  name: string;
  priceCents: number;
  interval: BillingInterval;
  productId: { _id: string; name: string } | null;
}

const STATUS_TABS = ["All", "Active", "Paused", "Past Due", "Cancelled"];

export default function SubscriptionsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-slate-500">Loading subscriptions...</div>}>
      <SubscriptionsContent />
    </Suspense>
  );
}

function SubscriptionsContent() {
  const { canWrite } = useAuth();
  const searchParams = useSearchParams();
  const prefillCustomerId = searchParams.get("customerId") || "";
  const prefillPlanId = searchParams.get("planId") || "";
  const [prefillHandled, setPrefillHandled] = useState(false);

  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    customerId: "",
    planId: "",
    startDate: "",
    note: "",
    generateInitialInvoice: true,
  });

  const [changePlanSub, setChangePlanSub] = useState<SubscriptionRecord | null>(
    null
  );
  const [targetPlanId, setTargetPlanId] = useState("");
  const [changeNote, setChangeNote] = useState("");

  const [historySub, setHistorySub] = useState<SubscriptionRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "All") params.set("status", statusFilter);

      const [subsRes, custRes, plansRes] = await Promise.all([
        fetch(`/api/subscriptions?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/customers", { cache: "no-store" }),
        fetch("/api/plans?activeOnly=true", { cache: "no-store" }),
      ]);

      const [subsJson, custJson, plansJson] = await Promise.all([
        subsRes.json(),
        custRes.json(),
        plansRes.json(),
      ]);

      setSubscriptions(subsJson.subscriptions || []);
      setCustomers(custJson.customers || []);
      const recurringPlans = (plansJson.plans || []).filter(
        (p: PlanOption) => p.interval !== "one_time"
      );
      setPlans(recurringPlans);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreate = useCallback(
    (custOverride?: string, planOverride?: string) => {
      setCreateForm({
        customerId: custOverride || customers[0]?._id || "",
        planId: planOverride || plans[0]?._id || "",
        startDate: new Date().toISOString().slice(0, 10),
        note: "",
        generateInitialInvoice: true,
      });
      setFormError(null);
      setCreateOpen(true);
    },
    [customers, plans]
  );

  useEffect(() => {
    if (
      !loading &&
      !prefillHandled &&
      canWrite &&
      (prefillCustomerId || prefillPlanId) &&
      customers.length > 0 &&
      plans.length > 0
    ) {
      const timer = setTimeout(() => {
        openCreate(prefillCustomerId, prefillPlanId);
        setPrefillHandled(true);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [
    loading,
    prefillHandled,
    canWrite,
    prefillCustomerId,
    prefillPlanId,
    customers.length,
    plans.length,
    openCreate,
  ]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Failed to create subscription");
        return;
      }
      setCreateOpen(false);
      if (json.generatedInvoice) {
        setBanner(
          `Subscription started and initial invoice ${json.generatedInvoice.invoiceNumber} generated.`
        );
      }
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (
    subId: string,
    action: "pause" | "resume" | "cancel" | "mark_past_due" | "renew"
  ) => {
    const res = await fetch(`/api/subscriptions/${subId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = await res.json();
    if (res.ok && json.generatedInvoice) {
      setBanner(
        `Simulated renewal completed — generated invoice ${json.generatedInvoice.invoiceNumber}.`
      );
    }
    await loadData();
  };

  const openChangePlan = (sub: SubscriptionRecord) => {
    setChangePlanSub(sub);
    setTargetPlanId(sub.planId?._id || plans[0]?._id || "");
    setChangeNote("");
    setFormError(null);
  };

  const handleChangePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changePlanSub) return;
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch(`/api/subscriptions/${changePlanSub._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change_plan",
          planId: targetPlanId,
          note: changeNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Failed to update plan");
        return;
      }
      setChangePlanSub(null);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Subscriptions"
      subtitle="Manage recurring plans, upgrades, pauses, and simulated renewals"
      onDataMutated={loadData}
      actions={
        canWrite ? (
          <button
            type="button"
            onClick={() => openCreate()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Subscription
          </button>
        ) : undefined
      }
    >
      {banner && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-emerald-700 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="mb-5 flex flex-wrap gap-1.5">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === tab
                ? "bg-teal-600 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Subscriptions Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-12 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : subscriptions.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No subscriptions found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create a subscription to start tracking recurring billing cycles.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="px-5 py-3 font-medium">Plan</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Next Renewal</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscriptions.map((sub) => (
                  <tr key={sub._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      {sub.customerId ? (
                        <Link
                          href={`/customers/${sub.customerId._id}`}
                          className="font-medium text-slate-900 hover:text-teal-600"
                        >
                          {sub.customerId.name}
                        </Link>
                      ) : (
                        "—"
                      )}
                      {sub.customerId?.company && (
                        <div className="text-slate-500">
                          {sub.customerId.company}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">
                        {sub.planId?.name || "—"}
                      </div>
                      <div className="text-slate-500">
                        {sub.productId?.name} ·{" "}
                        {sub.planId ? formatInterval(sub.planId.interval) : ""}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={sub.status} />
                    </td>
                    <td className="px-5 py-3.5 text-slate-700 tabular-nums">
                      {sub.status === "Cancelled"
                        ? "—"
                        : formatDate(sub.nextBillingDate)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                      {sub.planId ? formatCents(sub.planId.priceCents) : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1">
                        {canWrite && sub.status !== "Cancelled" && (
                          <>
                            <button
                              type="button"
                              onClick={() => openChangePlan(sub)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              title="Upgrade or downgrade plan"
                            >
                              <ArrowUpDown className="h-3 w-3" />
                              Plan
                            </button>
                            <button
                              type="button"
                              onClick={() => runAction(sub._id, "renew")}
                              className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50/70 px-2 py-1 text-[11px] font-medium text-teal-700 hover:bg-teal-100"
                              title="Simulate renewal & generate invoice"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Renew
                            </button>
                          </>
                        )}
                        {canWrite && sub.status === "Active" && (
                          <button
                            type="button"
                            onClick={() => runAction(sub._id, "pause")}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                            title="Pause subscription"
                          >
                            <Pause className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canWrite &&
                          (sub.status === "Paused" ||
                            sub.status === "Past Due") && (
                            <button
                              type="button"
                              onClick={() => runAction(sub._id, "resume")}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                              title="Resume subscription"
                            >
                              <Play className="h-3.5 w-3.5" />
                            </button>
                          )}
                        {canWrite && sub.status !== "Cancelled" && (
                          <button
                            type="button"
                            onClick={() => runAction(sub._id, "cancel")}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title="Cancel subscription"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setHistorySub(sub)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          title="View subscription history"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Subscription SlideOver */}
      <SlideOver
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Subscription"
        description="Assign an active recurring pricing plan to a customer."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Customer *
            </label>
            <select
              required
              value={createForm.customerId}
              onChange={(e) =>
                setCreateForm({ ...createForm, customerId: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            >
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} {c.company ? `(${c.company})` : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Recurring Pricing Plan *
            </label>
            <select
              required
              value={createForm.planId}
              onChange={(e) =>
                setCreateForm({ ...createForm, planId: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            >
              {plans.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.productId?.name} — {p.name} ({formatCents(p.priceCents)}/
                  {p.interval === "yearly" ? "yr" : "mo"})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Start Date *
            </label>
            <input
              type="date"
              required
              value={createForm.startDate}
              onChange={(e) =>
                setCreateForm({ ...createForm, startDate: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Note
            </label>
            <input
              value={createForm.note}
              onChange={(e) =>
                setCreateForm({ ...createForm, note: e.target.value })
              }
              placeholder="Optional onboarding note"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={createForm.generateInitialInvoice}
              onChange={(e) =>
                setCreateForm({
                  ...createForm,
                  generateInitialInvoice: e.target.checked,
                })
              }
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            <span>Issue initial invoice immediately for this billing cycle</span>
          </label>
          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || customers.length === 0 || plans.length === 0}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {saving ? "Creating..." : "Start Subscription"}
            </button>
          </div>
        </form>
      </SlideOver>

      {/* Upgrade / Downgrade SlideOver */}
      <SlideOver
        open={Boolean(changePlanSub)}
        onClose={() => setChangePlanSub(null)}
        title="Upgrade or Downgrade Plan"
        description={`Current plan: ${changePlanSub?.planId?.name || ""}`}
      >
        <form onSubmit={handleChangePlan} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700">
              New Recurring Plan *
            </label>
            <select
              required
              value={targetPlanId}
              onChange={(e) => setTargetPlanId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            >
              {plans.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.productId?.name} — {p.name} ({formatCents(p.priceCents)}/
                  {p.interval === "yearly" ? "yr" : "mo"})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Reason / Note
            </label>
            <input
              value={changeNote}
              onChange={(e) => setChangeNote(e.target.value)}
              placeholder="e.g. Customer expanded team seats"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setChangePlanSub(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {saving ? "Updating..." : "Confirm Plan Change"}
            </button>
          </div>
        </form>
      </SlideOver>

      {/* Subscription History SlideOver */}
      <SlideOver
        open={Boolean(historySub)}
        onClose={() => setHistorySub(null)}
        title="Subscription History"
        description={`${historySub?.customerId?.name || ""} — ${historySub?.planId?.name || ""}`}
      >
        <div className="space-y-4">
          {historySub?.history
            ?.slice()
            .reverse()
            .map((entry, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    {entry.action}
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {formatDate(entry.timestamp)}
                  </span>
                </div>
                {(entry.fromPlanName || entry.toPlanName) && (
                  <div className="mt-1 text-xs text-slate-600">
                    {entry.fromPlanName
                      ? `${entry.fromPlanName} → ${entry.toPlanName}`
                      : entry.toPlanName}
                  </div>
                )}
                {entry.note && (
                  <p className="mt-1 text-xs text-slate-500">{entry.note}</p>
                )}
              </div>
            ))}
        </div>
      </SlideOver>
    </AppShell>
  );
}
