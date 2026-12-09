"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ArrowLeft } from "lucide-react";
import {
  formatCents,
  formatInterval,
  type BillingInterval,
} from "@/lib/format";

interface PublicPlan {
  _id: string;
  name: string;
  description: string;
  priceCents: number;
  interval: BillingInterval;
  features: string[];
  isActive: boolean;
}

interface PublicProduct {
  _id: string;
  name: string;
  description: string;
  category: string;
  plans: PublicPlan[];
}

export default function PublicPricingPage() {
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [intervalFilter, setIntervalFilter] = useState<
    "all" | BillingInterval
  >("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/products?activeOnly=true", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => setProducts(json.products || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-xs font-bold text-white">
              BK
            </div>
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              BillKaro
            </span>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Simple, transparent pricing
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            Choose a monthly or yearly subscription, or add one-time migration
            services as your team grows.
          </p>

          <div className="mt-6 inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {(
              [
                { id: "all", label: "All Plans" },
                { id: "monthly", label: "Monthly" },
                { id: "yearly", label: "Yearly" },
                { id: "one_time", label: "One-time" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setIntervalFilter(tab.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-all duration-150 ${
                  intervalFilter === tab.id
                    ? "bg-teal-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : (
          <div className="mt-10 space-y-12">
            {products.map((product) => {
              const visiblePlans = product.plans.filter(
                (p) =>
                  intervalFilter === "all" || p.interval === intervalFilter
              );
              if (visiblePlans.length === 0) return null;

              return (
                <section key={product._id}>
                  <div className="mb-5">
                    <h2 className="text-lg font-semibold text-slate-900">
                      {product.name}
                    </h2>
                    {product.description && (
                      <p className="mt-1 text-sm text-slate-500">
                        {product.description}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                    {visiblePlans.map((plan) => (
                      <div
                        key={plan._id}
                        className="bk-fade-up flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-base font-semibold text-slate-900">
                              {plan.name}
                            </h3>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                              {formatInterval(plan.interval)}
                            </span>
                          </div>
                          {plan.description && (
                            <p className="mt-1.5 text-xs text-slate-500">
                              {plan.description}
                            </p>
                          )}

                          <div className="mt-5 flex items-baseline gap-1">
                            <span className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                              {formatCents(plan.priceCents)}
                            </span>
                            {plan.interval !== "one_time" && (
                              <span className="text-xs text-slate-500">
                                /{plan.interval === "yearly" ? "year" : "month"}
                              </span>
                            )}
                          </div>

                          {plan.features.length > 0 && (
                            <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                              {plan.features.map((feat, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2 text-xs text-slate-600"
                                >
                                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                                  <span>{feat}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <Link
                          href={
                            plan.interval === "one_time"
                              ? `/invoices?planId=${plan._id}`
                              : `/subscriptions?planId=${plan._id}`
                          }
                          className="mt-6 block w-full rounded-lg bg-teal-600 py-2 text-center text-xs font-medium text-white transition-all duration-150 hover:bg-teal-700 active:scale-[0.98]"
                        >
                          {plan.interval === "one_time"
                            ? "Create One-Time Invoice"
                            : "Start Subscription"}
                        </Link>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
