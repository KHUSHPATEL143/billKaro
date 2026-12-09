"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Download, Mail, Phone, MapPin, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/DashboardSidebarLayout";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCents, formatDate, formatInterval, type BillingInterval } from "@/lib/format";
import { downloadInvoicePdf, type PdfInvoiceData } from "@/lib/pdf";

interface CustomerDetailResponse {
  customer: {
    _id: string;
    name: string;
    email: string;
    phone: string;
    company?: string;
    notes?: string;
    billingAddress: {
      street: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
    };
  };
  subscriptions: Array<{
    _id: string;
    status: string;
    startDate: string;
    nextBillingDate: string;
    planId: { name: string; priceCents: number; interval: BillingInterval } | null;
    productId: { name: string } | null;
  }>;
  invoices: Array<
    Omit<PdfInvoiceData, "customer"> & {
      _id: string;
    }
  >;
  payments: Array<{
    _id: string;
    reference: string;
    amountCents: number;
    paymentDate: string;
    method: string;
    status: string;
    invoiceId: { invoiceNumber: string } | null;
  }>;
}

export default function CustomerDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 p-8">
          <div className="mx-auto max-w-5xl h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      }
    >
      <CustomerDetailContent />
    </Suspense>
  );
}

function CustomerDetailContent() {
  const { canWrite } = useAuth();
  const params = useParams<{ id: string }>();
  const customerId = params?.id;

  const [data, setData] = useState<CustomerDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDetail = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/customers/${customerId}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDetail();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDetail]);

  return (
    <AppShell
      title={data?.customer?.name || "Customer Profile"}
      subtitle={data?.customer?.company || "Subscriber account & billing history"}
      onDataMutated={loadDetail}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
          {canWrite && customerId && (
            <>
              <Link
                href={`/subscriptions?customerId=${customerId}`}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Subscription
              </Link>
              <Link
                href={`/invoices?customerId=${customerId}`}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Invoice
              </Link>
            </>
          )}
        </div>
      }
    >
      {loading && (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      )}

      {!loading && !data && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Customer not found.
        </div>
      )}

      {!loading && data && (
        <div className="space-y-6">
          {/* Profile Summary Card */}
          <div className="grid grid-cols-1 gap-6 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-3">
            <div className="space-y-2">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Contact
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-800">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                {data.customer.email}
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-800 tabular-nums">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {data.customer.phone}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Billing Address
              </div>
              <div className="flex items-start gap-2 text-sm text-slate-700">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <div>
                  <div>{data.customer.billingAddress.street}</div>
                  <div>
                    {[
                      data.customer.billingAddress.city,
                      data.customer.billingAddress.state,
                      data.customer.billingAddress.postalCode,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </div>
                  <div>{data.customer.billingAddress.country}</div>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Account Notes
              </div>
              <p className="text-sm text-slate-600">
                {data.customer.notes || "No notes recorded."}
              </p>
            </div>
          </div>

          {/* Subscriptions */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Subscriptions ({data.subscriptions.length})
              </h2>
              <Link
                href="/subscriptions"
                className="text-xs font-medium text-teal-600 hover:text-teal-700"
              >
                Manage subscriptions
              </Link>
            </div>

            {data.subscriptions.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No subscriptions for this customer.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-slate-500">
                    <tr>
                      <th className="pb-2 font-medium">Product & Plan</th>
                      <th className="pb-2 font-medium">Status</th>
                      <th className="pb-2 font-medium">Started</th>
                      <th className="pb-2 font-medium">Next Billing</th>
                      <th className="pb-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.subscriptions.map((sub) => (
                      <tr key={sub._id}>
                        <td className="py-2.5 font-medium text-slate-900">
                          {sub.productId?.name} — {sub.planId?.name}
                        </td>
                        <td className="py-2.5">
                          <StatusBadge status={sub.status} />
                        </td>
                        <td className="py-2.5 text-slate-600 tabular-nums">
                          {formatDate(sub.startDate)}
                        </td>
                        <td className="py-2.5 text-slate-600 tabular-nums">
                          {formatDate(sub.nextBillingDate)}
                        </td>
                        <td className="py-2.5 text-right font-medium text-slate-900 tabular-nums">
                          {sub.planId
                            ? `${formatCents(sub.planId.priceCents)} / ${formatInterval(sub.planId.interval)}`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Invoices */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Invoices ({data.invoices.length})
            </h2>
            {data.invoices.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No invoices generated for this customer yet.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-slate-500">
                    <tr>
                      <th className="pb-2 font-medium">Invoice #</th>
                      <th className="pb-2 font-medium">Issue Date</th>
                      <th className="pb-2 font-medium">Due Date</th>
                      <th className="pb-2 font-medium">Status</th>
                      <th className="pb-2 text-right font-medium">Total</th>
                      <th className="pb-2 text-right font-medium">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.invoices.map((inv) => (
                      <tr key={inv._id}>
                        <td className="py-2.5 font-mono font-medium text-slate-900">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-2.5 text-slate-600 tabular-nums">
                          {formatDate(inv.issueDate)}
                        </td>
                        <td className="py-2.5 text-slate-600 tabular-nums">
                          {formatDate(inv.dueDate)}
                        </td>
                        <td className="py-2.5">
                          <StatusBadge status={inv.status} />
                        </td>
                        <td className="py-2.5 text-right font-medium text-slate-900 tabular-nums">
                          {formatCents(inv.totalCents)}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              downloadInvoicePdf({
                                ...inv,
                                customer: data.customer,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Download className="h-3 w-3" />
                            PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Payments */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Payment History ({data.payments.length})
            </h2>
            {data.payments.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No payment records for this customer.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-slate-500">
                    <tr>
                      <th className="pb-2 font-medium">Reference</th>
                      <th className="pb-2 font-medium">Invoice</th>
                      <th className="pb-2 font-medium">Date</th>
                      <th className="pb-2 font-medium">Method</th>
                      <th className="pb-2 font-medium">Status</th>
                      <th className="pb-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.payments.map((pay) => (
                      <tr key={pay._id}>
                        <td className="py-2.5 font-mono text-slate-800">
                          {pay.reference}
                        </td>
                        <td className="py-2.5 font-mono text-slate-600">
                          {pay.invoiceId?.invoiceNumber || "—"}
                        </td>
                        <td className="py-2.5 text-slate-600 tabular-nums">
                          {formatDate(pay.paymentDate)}
                        </td>
                        <td className="py-2.5 text-slate-600">{pay.method}</td>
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
      )}
    </AppShell>
  );
}
