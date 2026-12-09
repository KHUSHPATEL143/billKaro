import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { PricingPlan } from "@/models/PricingPlan";
import { apiError } from "@/lib/billing";
import { requireAuth } from "@/lib/auth";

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
      return apiError("Invalid plan ID", 400);
    }

    const body = await req.json();
    const update: Record<string, unknown> = {};
    if (body.name !== undefined) update.name = String(body.name).trim();
    if (body.description !== undefined)
      update.description = String(body.description).trim();
    if (body.priceCents !== undefined)
      update.priceCents = Math.max(0, Math.round(Number(body.priceCents)));
    if (body.interval !== undefined) update.interval = body.interval;
    if (body.features !== undefined && Array.isArray(body.features)) {
      update.features = body.features
        .map((f: unknown) => String(f).trim())
        .filter(Boolean);
    }
    if (body.isActive !== undefined) update.isActive = Boolean(body.isActive);

    const plan = await PricingPlan.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    }).lean();

    if (!plan) {
      return apiError("Pricing plan not found", 404);
    }

    return NextResponse.json({ plan });
  } catch (error) {
    console.error("PATCH /api/plans/[id] error:", error);
    return apiError("Failed to update pricing plan", 500);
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
      return apiError("Invalid plan ID", 400);
    }

    const deleted = await PricingPlan.findByIdAndDelete(id);
    if (!deleted) {
      return apiError("Pricing plan not found", 404);
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/plans/[id] error:", error);
    return apiError("Failed to delete pricing plan", 500);
  }
}
