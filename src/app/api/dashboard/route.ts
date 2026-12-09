import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Customer } from "@/models/Customer";
import { Subscription } from "@/models/Subscription";
import { Invoice } from "@/models/Invoice";
import { Payment } from "@/models/Payment";
import "@/models/Product";
import "@/models/PricingPlan";
import { toMonthlyCents, type BillingInterval } from "@/lib/format";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;

    await connectDB();

    const [
      customerCount,
      subscriptions,
      invoices,
      payments,
    ] = await Promise.all([
      Customer.countDocuments(),
      Subscription.find()
        .populate("customerId", "name email company")
        .populate("planId", "name priceCents interval currency")
        .populate("productId", "name")
        .sort({ nextBillingDate: 1 })
        .lean(),
      Invoice.find()
        .populate("customerId", "name email company")
        .sort({ dueDate: 1 })
        .lean(),
      Payment.find()
        .populate("customerId", "name email")
        .populate("invoiceId", "invoiceNumber")
        .sort({ paymentDate: -1 })
        .lean(),
    ]);

    const activeSubscriptions = subscriptions.filter(
      (s) => s.status === "Active"
    );

    const mrrCents = activeSubscriptions.reduce((sum, sub) => {
      const plan = sub.planId as unknown as {
        priceCents?: number;
        interval?: BillingInterval;
      } | null;
      if (!plan?.priceCents || !plan?.interval) return sum;
      return sum + toMonthlyCents(plan.priceCents, plan.interval);
    }, 0);

    const succeededPayments = payments.filter((p) => p.status === "Succeeded");
    const recordedRevenueCents = succeededPayments.reduce(
      (sum, p) => sum + p.amountCents,
      0
    );

    const pendingInvoices = invoices.filter((i) => i.status === "Pending");
    const overdueInvoices = invoices.filter((i) => i.status === "Overdue");

    const pendingAmountCents = pendingInvoices.reduce(
      (sum, i) => sum + i.totalCents,
      0
    );
    const overdueAmountCents = overdueInvoices.reduce(
      (sum, i) => sum + i.totalCents,
      0
    );

    // Build 6-month revenue trend from succeeded payments
    const now = new Date();
    const months: Array<{
      key: string;
      label: string;
      revenueCents: number;
    }> = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        year: "2-digit",
      });
      months.push({ key, label, revenueCents: 0 });
    }

    for (const p of succeededPayments) {
      const d = new Date(p.paymentDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const bucket = months.find((m) => m.key === key);
      if (bucket) {
        bucket.revenueCents += p.amountCents;
      }
    }

    const upcomingRenewals = activeSubscriptions.slice(0, 6).map((s) => ({
      _id: s._id,
      customer: s.customerId,
      plan: s.planId,
      product: s.productId,
      nextBillingDate: s.nextBillingDate,
      status: s.status,
    }));

    const attentionInvoices = [...overdueInvoices, ...pendingInvoices]
      .slice(0, 6)
      .map((i) => ({
        _id: i._id,
        invoiceNumber: i.invoiceNumber,
        customer: i.customerId,
        status: i.status,
        dueDate: i.dueDate,
        totalCents: i.totalCents,
      }));

    return NextResponse.json({
      isEmpty: customerCount === 0 && invoices.length === 0,
      metrics: {
        customerCount,
        activeSubscriptionsCount: activeSubscriptions.length,
        totalSubscriptionsCount: subscriptions.length,
        mrrCents,
        arrCents: mrrCents * 12,
        recordedRevenueCents,
        pendingInvoicesCount: pendingInvoices.length,
        pendingAmountCents,
        overdueInvoicesCount: overdueInvoices.length,
        overdueAmountCents,
      },
      monthlyRevenue: months,
      upcomingRenewals,
      attentionInvoices,
      recentPayments: payments.slice(0, 5),
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load dashboard metrics",
      },
      { status: 500 }
    );
  }
}
