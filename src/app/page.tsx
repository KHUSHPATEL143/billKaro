"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  RefreshCw,
  AlertCircle,
  CalendarClock,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { RevenueChart, type MonthlyRevenuePoint } from "@/components/RevenueChart";
import { formatCents, formatDate, formatInterval, type BillingInterval } from "@/lib/format";

interface DashboardResponse {
  isEmpty: boolean;
  metrics: {
    customerCount: number;
    activeSubscriptionsCount: number;
    totalSubscriptionsCount: number;
    mrrCents: number;
    arrCents: number;
    recordedRevenueCents: number;
    pendingInvoicesCount: number;
    pendingAmountCents: number;
    overdueInvoicesCount: number;
    overdueAmountCents: number;
  };
  monthlyRevenue: MonthlyRevenuePoint[];
  upcomingRenewals: Array<{
    _id: string;
    customer: { _id: string; name: string; company?: string } | null;
    plan: { name: string; priceCents: number; interval: BillingInterval } | null;
    product: { name: string } | null;
    nextBillingDate: string;
    status: string;
  }>;
  attentionInvoices: Array<{
    _id: string;
    invoiceNumber: string;
    customer: { _id: string; name: string; company?: string } | null;
    status: string;
    dueDate: string;
    totalCents: number;
  }>;
  recentPayments: Array<{
    _id: string;
    reference: string;
    amountCents: number;
    paymentDate: string;
    method: string;
    status: string;
    customerId: { name: string } | null;
    invoiceId: { invoiceNumber: string } | null;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load dashboard");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  return (
    <AppShell
      title="Revenue Overview"
      subtitle="Recurring billing performance, renewals, and invoice health"
      onDataMutated={loadDashboard}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5 text-slate-400" />
            Refresh
          </button>
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-medium text-white transition-all duration-150 hover:bg-teal-700 active:scale-[0.98]"
          >
            New Invoice
          </Link>
        </div>
      }
    >
      {loading && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4" />
            Unable to connect to database
          </div>
          <p className="mt-1 text-xs text-rose-700">{error}</p>
        </div>
      )}

      {!loading && !error && data?.isEmpty && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
            <Users className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            Your billing ledger is empty
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Start by adding customers and pricing plans to manage subscriptions,
            invoices, and payments.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/customers"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
            >
              Add First Customer
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && data && !data.isEmpty && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="bk-fade-up rounded-xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md">
              <div className="text-xs font-medium text-slate-500">
                Monthly Recurring Revenue
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {formatCents(data.metrics.mrrCents)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {formatCents(data.metrics.arrCents)} annualized run rate
              </div>
            </div>

            <div
              style={{ animationDelay: "50ms" }}
              className="bk-fade-up rounded-xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"
            >
              <div className="text-xs font-medium text-slate-500">
                Recorded Revenue
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {formatCents(data.metrics.recordedRevenueCents)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                From settled payments
              </div>
            </div>

            <div
              style={{ animationDelay: "100ms" }}
              className="bk-fade-up rounded-xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"
            >
              <div className="text-xs font-medium text-slate-500">
                Active Subscriptions
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {data.metrics.activeSubscriptionsCount}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                Across {data.metrics.customerCount} customers
              </div>
            </div>

            <div
              style={{ animationDelay: "150ms" }}
              className="bk-fade-up rounded-xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"
            >
              <div className="text-xs font-medium text-slate-500">
                Open & Overdue Invoices
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {formatCents(
                  data.metrics.pendingAmountCents +
                    data.metrics.overdueAmountCents
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs tabular-nums">
                <span className="text-amber-700">
                  {data.metrics.pendingInvoicesCount} pending
                </span>
                <span className="text-slate-300">/</span>
                <span className="text-rose-700 font-medium">
                  {data.metrics.overdueInvoicesCount} overdue
                </span>
              </div>
            </div>
          </div>

          {/* Chart + Attention Invoices */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Monthly Revenue Trend
                  </h2>
                  <p className="text-xs text-slate-500">
                    Succeeded payments over the last 6 months
                  </p>
                </div>
                <Link
                  href="/payments"
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 hover:text-teal-700"
                >
                  View ledger
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4">
                <RevenueChart data={data.monthlyRevenue} />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Invoices Requiring Action
                </h2>
                <Link
                  href="/invoices"
                  className="text-xs font-medium text-teal-600 hover:text-teal-700"
                >
                  All invoices
                </Link>
              </div>

              {data.attentionInvoices.length === 0 ? (
                <p className="mt-8 text-center text-xs text-slate-500">
                  All invoices are settled.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {data.attentionInvoices.map((inv) => (
                    <div
                      key={inv._id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-medium text-slate-900">
                            {inv.invoiceNumber}
                          </span>
                          <StatusBadge status={inv.status} />
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-500">
                          {inv.customer?.name || "Customer"} · Due{" "}
                          {formatDate(inv.dueDate)}
                        </div>
                      </div>
                      <div className="text-right text-xs font-semibold text-slate-900 tabular-nums">
                        {formatCents(inv.totalCents)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Upcoming Renewals + Recent Payments */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-slate-400" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Upcoming Renewals
                  </h2>
                </div>
                <Link
                  href="/subscriptions"
                  className="text-xs font-medium text-teal-600 hover:text-teal-700"
                >
                  Manage subscriptions
                </Link>
              </div>

              {data.upcomingRenewals.length === 0 ? (
                <p className="mt-6 text-center text-xs text-slate-500">
                  No active subscriptions scheduled for renewal.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-500">
                        <th className="pb-2 font-medium">Customer</th>
                        <th className="pb-2 font-medium">Plan</th>
                        <th className="pb-2 font-medium">Next Billing</th>
                        <th className="pb-2 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.upcomingRenewals.map((sub) => (
                        <tr key={sub._id}>
                          <td className="py-2.5 font-medium text-slate-900">
                            {sub.customer ? (
                              <Link
                                href={`/customers/${sub.customer._id}`}
                                className="hover:text-teal-600"
                              >
                                {sub.customer.name}
                              </Link>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {sub.plan?.name}{" "}
                            <span className="text-slate-400">
                              ({sub.plan ? formatInterval(sub.plan.interval) : ""})
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-600 tabular-nums">
                            {formatDate(sub.nextBillingDate)}
                          </td>
                          <td className="py-2.5 text-right font-medium text-slate-900 tabular-nums">
                            {sub.plan ? formatCents(sub.plan.priceCents) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Recent Payments
                </h2>
                <Link
                  href="/payments"
                  className="text-xs font-medium text-teal-600 hover:text-teal-700"
                >
                  All payments
                </Link>
              </div>

              {data.recentPayments.length === 0 ? (
                <p className="mt-6 text-center text-xs text-slate-500">
                  No payment records yet.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-500">
                        <th className="pb-2 font-medium">Customer</th>
                        <th className="pb-2 font-medium">Invoice</th>
                        <th className="pb-2 font-medium">Status</th>
                        <th className="pb-2 text-right font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentPayments.map((pay) => (
                        <tr key={pay._id}>
                          <td className="py-2.5 font-medium text-slate-900">
                            {pay.customerId?.name || "Customer"}
                          </td>
                          <td className="py-2.5 font-mono text-slate-600">
                            {pay.invoiceId?.invoiceNumber || "—"}
                          </td>
                          <td className="py-2.5">
                            <StatusBadge status={pay.status} />
                          </td>
                          <td className="py-2.5 text-right font-medium text-slate-900 tabular-nums">
                            {formatCents(pay.amountCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
