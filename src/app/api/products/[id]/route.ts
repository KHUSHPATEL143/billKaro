import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Product } from "@/models/Product";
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
      return apiError("Invalid product ID", 400);
    }

    const body = await req.json();
    const update: Record<string, unknown> = {};
    if (body.name !== undefined) update.name = String(body.name).trim();
    if (body.description !== undefined)
      update.description = String(body.description).trim();
    if (body.category !== undefined)
      update.category = String(body.category).trim();
    if (body.isActive !== undefined) update.isActive = Boolean(body.isActive);

    const product = await Product.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
    }).lean();

    if (!product) {
      return apiError("Product not found", 404);
    }

    return NextResponse.json({ product });
  } catch (error) {
    console.error("PATCH /api/products/[id] error:", error);
    return apiError("Failed to update product", 500);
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
      return apiError("Invalid product ID", 400);
    }

    const deleted = await Product.findByIdAndDelete(id);
    if (!deleted) {
      return apiError("Product not found", 404);
    }

    await PricingPlan.deleteMany({ productId: id });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/products/[id] error:", error);
    return apiError("Failed to delete product", 500);
  }
}
