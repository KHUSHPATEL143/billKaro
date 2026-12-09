import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Subscription } from "@/models/Subscription";
import { Customer } from "@/models/Customer";
import { PricingPlan } from "@/models/PricingPlan";
import "@/models/Product";
import { addBillingCycle } from "@/lib/format";
import { apiError } from "@/lib/billing";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    await connectDB();
    const status = req.nextUrl.searchParams.get("status");
    const customerId = req.nextUrl.searchParams.get("customerId");

    const filter: Record<string, unknown> = {};
    if (status && status !== "All") filter.status = status;
    if (customerId && mongoose.isValidObjectId(customerId)) {
      filter.customerId = customerId;
    }

    const subscriptions = await Subscription.find(filter)
      .populate("customerId", "name email company")
      .populate("planId", "name priceCents interval currency")
      .populate("productId", "name")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ subscriptions });
  } catch (error) {
    console.error("GET /api/subscriptions error:", error);
    return apiError("Failed to fetch subscriptions", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(["admin", "manager"]);
    if (auth.errorResponse) return auth.errorResponse;
    await connectDB();
    const body = await req.json();

    if (!mongoose.isValidObjectId(body.customerId)) {
      return apiError("Valid customerId is required.", 400);
    }
    if (!mongoose.isValidObjectId(body.planId)) {
      return apiError("Valid planId is required.", 400);
    }

    const [customer, plan] = await Promise.all([
      Customer.findById(body.customerId),
      PricingPlan.findById(body.planId),
    ]);

    if (!customer) return apiError("Customer not found.", 404);
    if (!plan) return apiError("Pricing plan not found.", 404);
    if (!plan.isActive) {
      return apiError("Cannot subscribe to an inactive pricing plan.", 400);
    }
    if (plan.interval === "one_time") {
      return apiError(
        "One-time plans cannot be used for recurring subscriptions. Create an invoice instead.",
        400
      );
    }

    const startDate = body.startDate ? new Date(body.startDate) : new Date();
    const nextBillingDate = body.nextBillingDate
      ? new Date(body.nextBillingDate)
      : addBillingCycle(startDate, plan.interval);

    const subscription = await Subscription.create({
      customerId: customer._id,
      planId: plan._id,
      productId: plan.productId,
      status: "Active",
      startDate,
      nextBillingDate,
      history: [
        {
          action: "Created",
          toPlanName: plan.name,
          note: body.note?.trim() || "Subscription started",
          timestamp: new Date(),
        },
      ],
    });

    const populated = await Subscription.findById(subscription._id)
      .populate("customerId", "name email company")
      .populate("planId", "name priceCents interval currency")
      .populate("productId", "name")
      .lean();

    return NextResponse.json({ subscription: populated }, { status: 201 });
  } catch (error) {
    console.error("POST /api/subscriptions error:", error);
    return apiError("Failed to create subscription", 500);
  }
}
