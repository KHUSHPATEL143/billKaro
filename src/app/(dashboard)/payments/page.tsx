"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, CheckCircle2, XCircle, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/DashboardSidebarLayout";
import { StatusBadge } from "@/components/StatusBadge";
import { SlideOver } from "@/components/SlideOver";
import { formatCents, formatDate } from "@/lib/format";

interface PaymentRecord {
  _id: string;
  amountCents: number;
  paymentDate: string;
  method: string;
  status: "Succeeded" | "Pending" | "Failed";
  reference: string;
  notes?: string;
  customerId: { _id: string; name: string; company?: string } | null;
  invoiceId: {
    _id: string;
    invoiceNumber: string;
    totalCents: number;
    status: string;
  } | null;
}

interface InvoiceOption {
  _id: string;
  invoiceNumber: string;
  totalCents: number;
  status: string;
  customerId: { name: string } | null;
}

const STATUS_TABS = ["All", "Succeeded", "Pending", "Failed"];

export default function PaymentsPage() {
  const { canWrite, canDelete } = useAuth();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState({
    invoiceId: "",
    amountDollars: "0.00",
    paymentDate: "",
    method: "Card (Simulated)",
    status: "Succeeded",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "All") params.set("status", statusFilter);

      const [payRes, invRes] = await Promise.all([
        fetch(`/api/payments?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/invoices", { cache: "no-store" }),
      ]);

      const [payJson, invJson] = await Promise.all([
        payRes.json(),
        invRes.json(),
      ]);

      setPayments(payJson.payments || []);
      setInvoices(invJson.invoices || []);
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

  const openRecord = () => {
    const openInv =
      invoices.find((i) => i.status === "Pending" || i.status === "Overdue") ||
      invoices[0];
    setForm({
      invoiceId: openInv?._id || "",
      amountDollars: openInv ? (openInv.totalCents / 100).toFixed(2) : "0.00",
      paymentDate: new Date().toISOString().slice(0, 10),
      method: "Card (Simulated)",
      status: "Succeeded",
      notes: "",
    });
    setFormError(null);
    setDrawerOpen(true);
  };

  const handleInvoiceSelect = (invId: string) => {
    const inv = invoices.find((i) => i._id === invId);
    setForm((prev) => ({
      ...prev,
      invoiceId: invId,
      amountDollars: inv ? (inv.totalCents / 100).toFixed(2) : prev.amountDollars,
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);

    const amountCents = Math.round(
      Number.parseFloat(form.amountDollars || "0") * 100
    );
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      setFormError("Payment amount must be greater than zero.");
      setSaving(false);
      return;
    }

    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: form.invoiceId,
          amountCents,
          paymentDate: form.paymentDate,
          method: form.method,
          status: form.status,
          notes: form.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Failed to record payment");
        return;
      }
      setDrawerOpen(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const updatePaymentStatus = async (
    id: string,
    status: "Succeeded" | "Pending" | "Failed"
  ) => {
    await fetch(`/api/payments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  const deletePayment = async (id: string) => {
    await fetch(`/api/payments/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <AppShell
      title="Payment Records"
      subtitle="Track simulated payments against invoices and update settlement states"
      onDataMutated={loadData}
      actions={
        canWrite ? (
          <button
            type="button"
            onClick={openRecord}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Record Payment
          </button>
        ) : undefined
      }
    >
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
        ) : payments.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No payment records found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Record a simulated payment against an invoice to update revenue.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Reference</th>
                  <th className="px-5 py-3 font-medium">Customer</th>
                  <th className="px-5 py-3 font-medium">Invoice</th>
                  <th className="px-5 py-3 font-medium">Method & Date</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Simulate Update
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((pay) => (
                  <tr key={pay._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-slate-800">
                      {pay.reference}
                    </td>
                    <td className="px-5 py-3.5">
                      {pay.customerId ? (
                        <Link
                          href={`/customers/${pay.customerId._id}`}
                          className="font-medium text-slate-900 hover:text-teal-600"
                        >
                          {pay.customerId.name}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-700">
                      {pay.invoiceId?.invoiceNumber || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      <div>{pay.method}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {formatDate(pay.paymentDate)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={pay.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                      {formatCents(pay.amountCents)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canWrite && pay.status !== "Succeeded" && (
                          <button
                            type="button"
                            onClick={() =>
                              updatePaymentStatus(pay._id, "Succeeded")
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                            title="Simulate payment success"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Succeed
                          </button>
                        )}
                        {canWrite && pay.status !== "Failed" && (
                          <button
                            type="button"
                            onClick={() =>
                              updatePaymentStatus(pay._id, "Failed")
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                            title="Simulate payment failure"
                          >
                            <XCircle className="h-3 w-3" />
                            Fail
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => deletePayment(pay._id)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete payment record"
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

      {/* Record Payment SlideOver */}
      <SlideOver
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Record Payment"
        description="Log a simulated payment against an invoice."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Invoice *
            </label>
            <select
              required
              value={form.invoiceId}
              onChange={(e) => handleInvoiceSelect(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            >
              {invoices.map((inv) => (
                <option key={inv._id} value={inv._id}>
                  {inv.invoiceNumber} — {inv.customerId?.name || "Customer"} (
                  {formatCents(inv.totalCents)} · {inv.status})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Amount (USD) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.amountDollars}
                onChange={(e) =>
                  setForm({ ...form, amountDollars: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={form.paymentDate}
                onChange={(e) =>
                  setForm({ ...form, paymentDate: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Payment Method
              </label>
              <select
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value })}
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
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                <option value="Succeeded">Succeeded</option>
                <option value="Pending">Pending</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Notes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || invoices.length === 0}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {saving ? "Recording..." : "Save Payment"}
            </button>
          </div>
        </form>
      </SlideOver>
    </AppShell>
  );
}
