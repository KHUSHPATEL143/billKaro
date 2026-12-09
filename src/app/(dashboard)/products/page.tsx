"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Power } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/DashboardSidebarLayout";
import { StatusBadge } from "@/components/StatusBadge";
import { SlideOver } from "@/components/SlideOver";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  formatCents,
  formatInterval,
  type BillingInterval,
} from "@/lib/format";

interface PlanRecord {
  _id: string;
  productId: string;
  name: string;
  description: string;
  priceCents: number;
  interval: BillingInterval;
  features: string[];
  isActive: boolean;
}

interface ProductRecord {
  _id: string;
  name: string;
  description: string;
  category: string;
  isActive: boolean;
  plans: PlanRecord[];
}

export default function ProductsPage() {
  const { canWrite, canDelete } = useAuth();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [productDrawer, setProductDrawer] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(
    null
  );
  const [productForm, setProductForm] = useState({
    name: "",
    description: "",
    category: "SaaS Platform",
  });

  const [planDrawer, setPlanDrawer] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanRecord | null>(null);
  const [targetProductId, setTargetProductId] = useState<string>("");
  const [planForm, setPlanForm] = useState({
    name: "",
    description: "",
    priceDollars: "49.00",
    interval: "monthly" as BillingInterval,
    featuresText: "",
  });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: "product" | "plan";
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      const json = await res.json();
      setProducts(json.products || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadProducts();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  const openCreateProduct = () => {
    setEditingProduct(null);
    setProductForm({ name: "", description: "", category: "SaaS Platform" });
    setFormError(null);
    setProductDrawer(true);
  };

  const openEditProduct = (p: ProductRecord) => {
    setEditingProduct(p);
    setProductForm({
      name: p.name,
      description: p.description,
      category: p.category,
    });
    setFormError(null);
    setProductDrawer(true);
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch(
        editingProduct
          ? `/api/products/${editingProduct._id}`
          : "/api/products",
        {
          method: editingProduct ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(productForm),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Failed to save product");
        return;
      }
      setProductDrawer(false);
      await loadProducts();
    } finally {
      setSaving(false);
    }
  };

  const toggleProductActive = async (p: ProductRecord) => {
    await fetch(`/api/products/${p._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    await loadProducts();
  };

  const openCreatePlan = (productId: string) => {
    setEditingPlan(null);
    setTargetProductId(productId);
    setPlanForm({
      name: "",
      description: "",
      priceDollars: "49.00",
      interval: "monthly",
      featuresText: "",
    });
    setFormError(null);
    setPlanDrawer(true);
  };

  const openEditPlan = (plan: PlanRecord) => {
    setEditingPlan(plan);
    setTargetProductId(plan.productId);
    setPlanForm({
      name: plan.name,
      description: plan.description,
      priceDollars: (plan.priceCents / 100).toFixed(2),
      interval: plan.interval,
      featuresText: (plan.features || []).join("\n"),
    });
    setFormError(null);
    setPlanDrawer(true);
  };

  const savePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);

    const priceCents = Math.round(Number.parseFloat(planForm.priceDollars) * 100);
    if (!Number.isFinite(priceCents) || priceCents < 0) {
      setFormError("Enter a valid non-negative price.");
      setSaving(false);
      return;
    }

    const features = planForm.featuresText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    try {
      const res = await fetch(
        editingPlan ? `/api/plans/${editingPlan._id}` : "/api/plans",
        {
          method: editingPlan ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: targetProductId,
            name: planForm.name,
            description: planForm.description,
            priceCents,
            interval: planForm.interval,
            features,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Failed to save pricing plan");
        return;
      }
      setPlanDrawer(false);
      await loadProducts();
    } finally {
      setSaving(false);
    }
  };

  const togglePlanActive = async (plan: PlanRecord) => {
    await fetch(`/api/plans/${plan._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !plan.isActive }),
    });
    await loadProducts();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const endpoint =
        deleteTarget.type === "product"
          ? `/api/products/${deleteTarget.id}`
          : `/api/plans/${deleteTarget.id}`;
      const res = await fetch(endpoint, { method: "DELETE" });
      if (res.ok) {
        setDeleteTarget(null);
        await loadProducts();
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title="Products & Pricing Plans"
      subtitle="Configure products and monthly, yearly, or one-time pricing tiers"
      onDataMutated={loadProducts}
      actions={
        canWrite ? (
          <button
            type="button"
            onClick={openCreateProduct}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Product
          </button>
        ) : undefined
      }
    >
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            No products defined yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Create a product first, then attach monthly, yearly, or one-time
            pricing plans.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {products.map((product) => (
            <div
              key={product._id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-semibold text-slate-900">
                      {product.name}
                    </h2>
                    <StatusBadge
                      status={product.isActive ? "Enabled" : "Disabled"}
                    />
                    <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {product.category}
                    </span>
                  </div>
                  {product.description && (
                    <p className="mt-1 text-xs text-slate-500">
                      {product.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canWrite && (
                    <>
                      <button
                        type="button"
                        onClick={() => openCreatePlan(product._id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleProductActive(product)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Power className="h-3.5 w-3.5 text-slate-400" />
                        {product.isActive ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditProduct(product)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                        title="Edit product"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          type: "product",
                          id: product._id,
                          name: product.name,
                        })
                      }
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete product"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {product.plans.length === 0 ? (
                <div className="px-6 py-6 text-xs text-slate-500">
                  No pricing plans attached to this product yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-slate-500">
                      <tr>
                        <th className="px-6 py-3 font-medium">Plan Name</th>
                        <th className="px-6 py-3 font-medium">Billing Cycle</th>
                        <th className="px-6 py-3 font-medium">Price</th>
                        <th className="px-6 py-3 font-medium">Status</th>
                        <th className="px-6 py-3 text-right font-medium">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {product.plans.map((plan) => (
                        <tr key={plan._id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-3.5">
                            <div className="font-medium text-slate-900">
                              {plan.name}
                            </div>
                            {plan.description && (
                              <div className="text-slate-500">
                                {plan.description}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-3.5 text-slate-700">
                            {formatInterval(plan.interval)}
                          </td>
                          <td className="px-6 py-3.5 font-semibold text-slate-900 tabular-nums">
                            {formatCents(plan.priceCents)}
                          </td>
                          <td className="px-6 py-3.5">
                            <StatusBadge
                              status={plan.isActive ? "Enabled" : "Disabled"}
                            />
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {canWrite && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => togglePlanActive(plan)}
                                    className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    {plan.isActive ? "Disable" : "Enable"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditPlan(plan)}
                                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                    title="Edit plan"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      type: "plan",
                                      id: plan._id,
                                      name: plan.name,
                                    })
                                  }
                                  className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  title="Delete plan"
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
          ))}
        </div>
      )}

      {/* Product SlideOver */}
      <SlideOver
        open={productDrawer}
        onClose={() => setProductDrawer(false)}
        title={editingProduct ? "Edit Product" : "New Product"}
        description="Define a product or service that holds pricing plans."
      >
        <form onSubmit={saveProduct} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Product Name *
            </label>
            <input
              required
              value={productForm.name}
              onChange={(e) =>
                setProductForm({ ...productForm, name: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Category
            </label>
            <input
              value={productForm.category}
              onChange={(e) =>
                setProductForm({ ...productForm, category: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Description
            </label>
            <textarea
              rows={3}
              value={productForm.description}
              onChange={(e) =>
                setProductForm({ ...productForm, description: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setProductDrawer(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Product"}
            </button>
          </div>
        </form>
      </SlideOver>

      {/* Pricing Plan SlideOver */}
      <SlideOver
        open={planDrawer}
        onClose={() => setPlanDrawer(false)}
        title={editingPlan ? "Edit Pricing Plan" : "New Pricing Plan"}
        description="Configure billing interval, price, and included features."
      >
        <form onSubmit={savePlan} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Plan Name *
            </label>
            <input
              required
              placeholder="e.g. Growth Monthly"
              value={planForm.name}
              onChange={(e) =>
                setPlanForm({ ...planForm, name: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Price (USD) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={planForm.priceDollars}
                onChange={(e) =>
                  setPlanForm({ ...planForm, priceDollars: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Billing Interval *
              </label>
              <select
                value={planForm.interval}
                onChange={(e) =>
                  setPlanForm({
                    ...planForm,
                    interval: e.target.value as BillingInterval,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
                <option value="one_time">One-time</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Description
            </label>
            <input
              value={planForm.description}
              onChange={(e) =>
                setPlanForm({ ...planForm, description: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Features (one per line)
            </label>
            <textarea
              rows={4}
              placeholder={"Unlimited subscribers\nAutomated PDF invoices"}
              value={planForm.featuresText}
              onChange={(e) =>
                setPlanForm({ ...planForm, featuresText: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setPlanDrawer(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Plan"}
            </button>
          </div>
        </form>
      </SlideOver>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.type}?`}
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
