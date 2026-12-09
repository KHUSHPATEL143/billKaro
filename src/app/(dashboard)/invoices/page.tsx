"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, Download, Eye, Trash2, CreditCard } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/DashboardSidebarLayout";
import { StatusBadge } from "@/components/StatusBadge";
import { SlideOver } from "@/components/SlideOver";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { formatCents, formatDate } from "@/lib/format";
import { downloadInvoicePdf } from "@/lib/pdf";

interface LineItemDraft {
  description: string;
  quantity: number;
  unitPriceDollars: string;
}

interface InvoiceRecord {
  _id: string;
  invoiceNumber: string;
  status: "Draft" | "Pending" | "Paid" | "Overdue";
  issueDate: string;
  dueDate: string;
  subtotalCents: number;
  discountCents: number;
  taxRate: number;
  taxCents: number;
  totalCents: number;
  notes?: string;
  customerId: {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    company?: string;
    billingAddress?: {
      street?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
  } | null;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPriceCents: number;
    amountCents: number;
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
  productId: { name: string } | null;
}

const STATUS_TABS = ["All", "Pending", "Overdue", "Paid", "Draft"];

export default function InvoicesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-slate-500">Loading invoices...</div>}>
      <InvoicesContent />
    </Suspense>
  );
}

function InvoicesContent() {
  const { canWrite, canDelete } = useAuth();
  const searchParams = useSearchParams();
  const prefillCustomerId = searchParams.get("customerId") || "";
  const prefillPlanId = searchParams.get("planId") || "";
  const [prefillHandled, setPrefillHandled] = useState(false);

  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  const [payInvoice, setPayInvoice] = useState<InvoiceRecord | null>(null);
  const [payMethod, setPayMethod] = useState("Card (Simulated)");
  const [payNotes, setPayNotes] = useState("");
  const [recordingPay, setRecordingPay] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [status, setStatus] = useState<"Draft" | "Pending">("Pending");
  const [issueDate, setIssueDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [lineItems, setLineItems] = useState<LineItemDraft[]>([
    { description: "", quantity: 1, unitPriceDollars: "99.00" },
  ]);
  const [discountDollars, setDiscountDollars] = useState("0");
  const [taxRate, setTaxRate] = useState("0");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [viewInvoice, setViewInvoice] = useState<InvoiceRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InvoiceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "All") params.set("status", statusFilter);

      const [invRes, custRes, plansRes] = await Promise.all([
        fetch(`/api/invoices?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/customers", { cache: "no-store" }),
        fetch("/api/plans?activeOnly=true", { cache: "no-store" }),
      ]);

      const [invJson, custJson, plansJson] = await Promise.all([
        invRes.json(),
        custRes.json(),
        plansRes.json(),
      ]);

      setInvoices(invJson.invoices || []);
      setCustomers(custJson.customers || []);
      setPlans(plansJson.plans || []);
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
      const today = new Date();
      const due = new Date(today);
      due.setDate(due.getDate() + 14);
      setIssueDate(today.toISOString().slice(0, 10));
      setDueDate(due.toISOString().slice(0, 10));
      setCustomerId(custOverride || customers[0]?._id || "");
      setStatus("Pending");
      const chosenPlan = plans.find((p) => p._id === planOverride) || plans[0];
      setLineItems([
        {
          description: chosenPlan
            ? `${chosenPlan.productId?.name || "Product"} — ${chosenPlan.name}`
            : "",
          quantity: 1,
          unitPriceDollars: chosenPlan
            ? (chosenPlan.priceCents / 100).toFixed(2)
            : "49.00",
        },
      ]);
      setDiscountDollars("0");
      setTaxRate("8");
      setNotes("");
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
      customers.length > 0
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
    openCreate,
  ]);

  const addPlanLineItem = (planId: string) => {
    const p = plans.find((x) => x._id === planId);
    if (!p) return;
    setLineItems((prev) => [
      ...prev,
      {
        description: `${p.productId?.name || "Product"} — ${p.name}`,
        quantity: 1,
        unitPriceDollars: (p.priceCents / 100).toFixed(2),
      },
    ]);
  };

  const subtotalCents = lineItems.reduce((sum, item) => {
    const unit = Math.round(Number.parseFloat(item.unitPriceDollars || "0") * 100);
    const qty = Math.max(1, Number(item.quantity) || 1);
    return sum + (Number.isFinite(unit) ? unit * qty : 0);
  }, 0);

  const discountCents = Math.min(
    subtotalCents,
    Math.max(0, Math.round(Number.parseFloat(discountDollars || "0") * 100) || 0)
  );
  const safeTaxRate = Math.min(100, Math.max(0, Number.parseFloat(taxRate || "0") || 0));
  const taxCents = Math.round(((subtotalCents - discountCents) * safeTaxRate) / 100);
  const totalCents = Math.max(0, subtotalCents - discountCents) + taxCents;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          status,
          issueDate,
          dueDate,
          discountCents,
          taxRate: safeTaxRate,
          notes,
          lineItems: lineItems.map((item) => ({
            description: item.description,
            quantity: Math.max(1, Number(item.quantity) || 1),
            unitPriceCents: Math.max(
              0,
              Math.round(Number.parseFloat(item.unitPriceDollars || "0") * 100) || 0
            ),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Failed to create invoice");
        return;
      }
      setCreateOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (
    inv: InvoiceRecord,
    nextStatus: "Draft" | "Pending" | "Paid" | "Overdue"
  ) => {
    const res = await fetch(`/api/invoices/${inv._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const json = await res.json();
      if (viewInvoice?._id === inv._id) {
        setViewInvoice(json.invoice);
      }
      await loadData();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/invoices/${deleteTarget._id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDeleteTarget(null);
        await loadData();
      }
    } finally {
      setDeleting(false);
    }
  };

  const exportPdf = (inv: InvoiceRecord) => {
    downloadInvoicePdf({
      ...inv,
      customer: inv.customerId || { name: "Customer", email: "" },
    });
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    setRecordingPay(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: payInvoice._id,
          amountCents: payInvoice.totalCents,
          method: payMethod,
          status: "Succeeded",
          notes: payNotes || `Settled ${payInvoice.invoiceNumber}`,
        }),
      });
      if (res.ok) {
        const settledNum = payInvoice.invoiceNumber;
        setPayInvoice(null);
        setViewInvoice(null);
        setPayNotes("");
        setBanner(`Payment recorded and ${settledNum} marked Paid.`);
        await loadData();
      }
    } finally {
      setRecordingPay(false);
    }
  };

  return (
    <AppShell
      title="Invoices"
      subtitle="Generate itemized invoices, apply taxes & discounts, and export PDFs"
      onDataMutated={loadData}
      actions={
        canWrite ? (
          <button
            type="button"
            onClick={() => openCreate()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Invoice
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
      {/* Status Tabs */}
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

      {/* Invoices Table */}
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
        ) : invoices.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No invoices found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create an invoice for a one-time purchase or subscription cycle.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Invoice #</th>
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="px-5 py-3 font-medium">Issued / Due</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Total</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-medium text-slate-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-5 py-3.5">
                      {inv.customerId ? (
                        <Link
                          href={`/customers/${inv.customerId._id}`}
                          className="font-medium text-slate-900 hover:text-teal-600"
                        >
                          {inv.customerId.name}
                        </Link>
                      ) : (
                        "—"
                      )}
                      {inv.customerId?.company && (
                        <div className="text-slate-500">
                          {inv.customerId.company}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 tabular-nums">
                      <div>{formatDate(inv.issueDate)}</div>
                      <div className="text-[11px] text-slate-400">
                        Due {formatDate(inv.dueDate)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                      {formatCents(inv.totalCents)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewInvoice(inv)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          title="Inspect invoice"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => exportPdf(inv)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          title="Download PDF"
                        >
                          <Download className="h-3 w-3" />
                          PDF
                        </button>
                        {canWrite && inv.status !== "Paid" && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayMethod("Card (Simulated)");
                              setPayNotes("");
                              setPayInvoice(inv);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                            title="Record payment for this invoice"
                          >
                            <CreditCard className="h-3 w-3" />
                            Pay
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(inv)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete invoice"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Invoice SlideOver */}
      <SlideOver
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Invoice"
        description="Build an itemized invoice with discounts and tax."
        wide
      >
        <form onSubmit={handleCreate} className="space-y-5">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Customer *
              </label>
              <select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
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
                Initial Status
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "Draft" | "Pending")
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                <option value="Pending">Pending</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Issue Date *
              </label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Due Date *
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Line Items
              </h3>
              <div className="flex items-center gap-2">
                {plans.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        addPlanLineItem(e.target.value);
                        e.target.value = "";
                      }
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                  >
                    <option value="">+ Add from catalog...</option>
                    {plans.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.productId?.name} — {p.name} ({formatCents(p.priceCents)})
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setLineItems((prev) => [
                      ...prev,
                      { description: "", quantity: 1, unitPriceDollars: "0.00" },
                    ])
                  }
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  + Custom Line
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-2.5">
              {lineItems.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 items-center gap-2"
                >
                  <input
                    required
                    placeholder="Description"
                    value={item.description}
                    onChange={(e) => {
                      const next = [...lineItems];
                      next[idx].description = e.target.value;
                      setLineItems(next);
                    }}
                    className="col-span-6 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min="1"
                    required
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...lineItems];
                      next[idx].quantity = Number(e.target.value) || 1;
                      setLineItems(next);
                    }}
                    className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums focus:border-teal-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={item.unitPriceDollars}
                    onChange={(e) => {
                      const next = [...lineItems];
                      next[idx].unitPriceDollars = e.target.value;
                      setLineItems(next);
                    }}
                    className="col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums focus:border-teal-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={lineItems.length === 1}
                    onClick={() =>
                      setLineItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 text-center text-xs text-slate-400 hover:text-rose-600 disabled:opacity-30"
                    title="Remove line"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Discount & Tax + Totals */}
          <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Discount (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={discountDollars}
                onChange={(e) => setDiscountDollars(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs space-y-1.5">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatCents(subtotalCents)}</span>
            </div>
            {discountCents > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="tabular-nums">
                  -{formatCents(discountCents)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Tax ({safeTaxRate}%)</span>
              <span className="tabular-nums">{formatCents(taxCents)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
              <span>Total</span>
              <span className="tabular-nums">{formatCents(totalCents)}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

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
              disabled={saving || customers.length === 0}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {saving ? "Generating..." : "Create Invoice"}
            </button>
          </div>
        </form>
      </SlideOver>

      {/* View Invoice SlideOver */}
      <SlideOver
        open={Boolean(viewInvoice)}
        onClose={() => setViewInvoice(null)}
        title={viewInvoice?.invoiceNumber || "Invoice"}
        description={`Issued ${formatDate(viewInvoice?.issueDate)} · Due ${formatDate(viewInvoice?.dueDate)}`}
        wide
      >
        {viewInvoice && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <div className="text-xs text-slate-500">Bill To</div>
                <div className="text-sm font-semibold text-slate-900">
                  {viewInvoice.customerId?.name}
                </div>
                <div className="text-xs text-slate-500">
                  {viewInvoice.customerId?.email}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={viewInvoice.status} />
                <button
                  type="button"
                  onClick={() => exportPdf(viewInvoice)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 font-medium">Description</th>
                  <th className="py-2 text-right font-medium">Qty</th>
                  <th className="py-2 text-right font-medium">Unit Price</th>
                  <th className="py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewInvoice.lineItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 text-slate-900">{item.description}</td>
                    <td className="py-2.5 text-right text-slate-600 tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 text-right text-slate-600 tabular-nums">
                      {formatCents(item.unitPriceCents)}
                    </td>
                    <td className="py-2.5 text-right font-medium text-slate-900 tabular-nums">
                      {formatCents(item.amountCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="ml-auto max-w-xs space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="tabular-nums">
                  {formatCents(viewInvoice.subtotalCents)}
                </span>
              </div>
              {viewInvoice.discountCents > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="tabular-nums">
                    -{formatCents(viewInvoice.discountCents)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Tax ({viewInvoice.taxRate}%)</span>
                <span className="tabular-nums">
                  {formatCents(viewInvoice.taxCents)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
                <span>Total</span>
                <span className="tabular-nums">
                  {formatCents(viewInvoice.totalCents)}
                </span>
              </div>
            </div>

            {viewInvoice.notes && (
              <div className="rounded-lg border border-slate-200 p-3 text-xs text-slate-600">
                <span className="font-medium text-slate-800">Notes: </span>
                {viewInvoice.notes}
              </div>
            )}

            {canWrite && (
              <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4">
                {viewInvoice.status !== "Pending" &&
                  viewInvoice.status !== "Paid" && (
                    <button
                      type="button"
                      onClick={() => updateStatus(viewInvoice, "Pending")}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Mark Pending
                    </button>
                  )}
                {viewInvoice.status !== "Overdue" &&
                  viewInvoice.status !== "Paid" && (
                    <button
                      type="button"
                      onClick={() => updateStatus(viewInvoice, "Overdue")}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                    >
                      Mark Overdue
                    </button>
                  )}
                {viewInvoice.status !== "Paid" && (
                  <button
                    type="button"
                    onClick={() => {
                      setPayMethod("Card (Simulated)");
                      setPayNotes("");
                      setPayInvoice(viewInvoice);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Record Payment
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </SlideOver>

      <SlideOver
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoice(null)}
        title={`Record Payment — ${payInvoice?.invoiceNumber || ""}`}
        description={`Settle ${payInvoice ? formatCents(payInvoice.totalCents) : ""} for ${payInvoice?.customerId?.name || "customer"}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Amount Due</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {payInvoice ? formatCents(payInvoice.totalCents) : "—"}
              </span>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Payment Method
            </label>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            >
              <option value="Card (Simulated)">Card (Simulated)</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="Wire">Wire</option>
              <option value="Manual">Manual</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Notes
            </label>
            <input
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="Optional payment reference note"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setPayInvoice(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={recordingPay}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {recordingPay ? "Recording..." : "Confirm Payment"}
            </button>
          </div>
        </form>
      </SlideOver>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete invoice?"
        message={`Delete ${deleteTarget?.invoiceNumber}? Associated payment records will also be removed.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
