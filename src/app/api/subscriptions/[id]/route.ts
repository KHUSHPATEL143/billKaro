import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Subscription } from "@/models/Subscription";
import { PricingPlan } from "@/models/PricingPlan";
import { Product } from "@/models/Product";
import { Invoice } from "@/models/Invoice";
import { addBillingCycle } from "@/lib/format";
import {
  apiError,
  calculateInvoiceTotals,
  generateInvoiceNumber,
} from "@/lib/billing";
import { requireAuth } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return apiError("Invalid subscription ID", 400);
    }

    const subscription = await Subscription.findById(id)
      .populate("customerId", "name email company")
      .populate("planId", "name priceCents interval currency")
      .populate("productId", "name")
      .lean();

    if (!subscription) {
      return apiError("Subscription not found", 404);
    }

    return NextResponse.json({ subscription });
  } catch (error) {
    console.error("GET /api/subscriptions/[id] error:", error);
    return apiError("Failed to fetch subscription", 500);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(["admin", "manager"]);
    if (auth.errorResponse) return auth.errorResponse;
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return apiError("Invalid subscription ID", 400);
    }

    const body = await req.json();
    const subscription = await Subscription.findById(id);
    if (!subscription) {
      return apiError("Subscription not found", 404);
    }

    const currentPlan = await PricingPlan.findById(subscription.planId);
    const action = body.action as string | undefined;
    let generatedInvoice = null;

    if (action === "pause") {
      subscription.status = "Paused";
      subscription.pausedAt = new Date();
      subscription.history.push({
        action: "Paused",
        note: body.note?.trim() || "Subscription paused",
        timestamp: new Date(),
      });
    } else if (action === "resume") {
      subscription.status = "Active";
      subscription.pausedAt = null;
      if (new Date(subscription.nextBillingDate) < new Date() && currentPlan) {
        subscription.nextBillingDate = addBillingCycle(
          new Date(),
          currentPlan.interval
        );
      }
      subscription.history.push({
        action: "Resumed",
        note: body.note?.trim() || "Subscription resumed",
        timestamp: new Date(),
      });
    } else if (action === "cancel") {
      subscription.status = "Cancelled";
      subscription.cancelledAt = new Date();
      subscription.history.push({
        action: "Cancelled",
        note: body.note?.trim() || "Subscription cancelled",
        timestamp: new Date(),
      });
    } else if (action === "mark_past_due") {
      subscription.status = "Past Due";
      subscription.history.push({
        action: "Marked Past Due",
        note: body.note?.trim() || "Payment overdue",
        timestamp: new Date(),
      });
    } else if (action === "change_plan") {
      if (!mongoose.isValidObjectId(body.planId)) {
        return apiError("Valid target planId is required.", 400);
      }
      const nextPlan = await PricingPlan.findById(body.planId);
      if (!nextPlan || !nextPlan.isActive) {
        return apiError("Target pricing plan is not available.", 400);
      }
      if (nextPlan.interval === "one_time") {
        return apiError("Cannot switch a subscription to a one-time plan.", 400);
      }

      const isUpgrade =
        currentPlan && nextPlan.priceCents >= currentPlan.priceCents;
      const changeLabel = isUpgrade ? "Upgraded" : "Downgraded";

      subscription.planId = nextPlan._id;
      subscription.productId = nextPlan.productId;
      subscription.nextBillingDate = addBillingCycle(
        new Date(),
        nextPlan.interval
      );
      subscription.history.push({
        action: changeLabel,
        fromPlanName: currentPlan?.name || "Previous plan",
        toPlanName: nextPlan.name,
        note:
          body.note?.trim() ||
          `Plan ${changeLabel.toLowerCase()} to ${nextPlan.name}`,
        timestamp: new Date(),
      });
    } else if (action === "renew") {
      if (!currentPlan) {
        return apiError("Associated pricing plan not found.", 404);
      }
      const product = await Product.findById(subscription.productId);
      const invoiceNumber = await generateInvoiceNumber();
      const totals = calculateInvoiceTotals(
        [
          {
            description: `${product?.name || "Subscription"} — ${currentPlan.name}`,
            quantity: 1,
            unitPriceCents: currentPlan.priceCents,
          },
        ],
        0,
        0
      );

      const issueDate = new Date();
      const dueDate = new Date(issueDate);
      dueDate.setDate(dueDate.getDate() + 14);

      generatedInvoice = await Invoice.create({
        invoiceNumber,
        customerId: subscription.customerId,
        subscriptionId: subscription._id,
        status: "Pending",
        issueDate,
        dueDate,
        ...totals,
        notes: `Simulated renewal for ${currentPlan.name}`,
      });

      const baseDate =
        new Date(subscription.nextBillingDate) > new Date()
          ? new Date(subscription.nextBillingDate)
          : new Date();

      subscription.status = "Active";
      subscription.nextBillingDate = addBillingCycle(
        baseDate,
        currentPlan.interval
      );
      subscription.history.push({
        action: "Renewed",
        toPlanName: currentPlan.name,
        note: `Generated ${invoiceNumber}`,
        timestamp: new Date(),
      });
    } else {
      return apiError("Unsupported subscription action.", 400);
    }

    await subscription.save();

    const populated = await Subscription.findById(subscription._id)
      .populate("customerId", "name email company")
      .populate("planId", "name priceCents interval currency")
      .populate("productId", "name")
      .lean();

    return NextResponse.json({
      subscription: populated,
      generatedInvoice,
    });
  } catch (error) {
    console.error("PATCH /api/subscriptions/[id] error:", error);
    return apiError("Failed to update subscription", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(["admin"]);
    if (auth.errorResponse) return auth.errorResponse;
    await connectDB();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return apiError("Invalid subscription ID", 400);
    }

    const deleted = await Subscription.findByIdAndDelete(id);
    if (!deleted) {
      return apiError("Subscription not found", 404);
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/subscriptions/[id] error:", error);
    return apiError("Failed to delete subscription", 500);
  }
}
