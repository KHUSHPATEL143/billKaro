import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { PricingPlan } from "@/models/PricingPlan";
import { Product } from "@/models/Product";
import { apiError } from "@/lib/billing";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const activeOnly = req.nextUrl.searchParams.get("activeOnly") === "true";
    const filter = activeOnly ? { isActive: true } : {};

    const plans = await PricingPlan.find(filter)
      .populate("productId", "name isActive category")
      .sort({ priceCents: 1 })
      .lean();

    return NextResponse.json({ plans });
  } catch (error) {
    console.error("GET /api/plans error:", error);
    return apiError("Failed to fetch pricing plans", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(["admin", "manager"]);
    if (auth.errorResponse) return auth.errorResponse;
    await connectDB();
    const body = await req.json();

    if (!mongoose.isValidObjectId(body.productId)) {
      return apiError("Valid productId is required.", 400);
    }
    const product = await Product.findById(body.productId);
    if (!product) {
      return apiError("Product not found.", 404);
    }

    if (!body.name?.trim()) {
      return apiError("Plan name is required.", 400);
    }

    const priceCents = Math.round(Number(body.priceCents));
    if (!Number.isFinite(priceCents) || priceCents < 0) {
      return apiError("Price must be a non-negative number.", 400);
    }

    if (!["monthly", "yearly", "one_time"].includes(body.interval)) {
      return apiError("Interval must be monthly, yearly, or one_time.", 400);
    }

    const features = Array.isArray(body.features)
      ? body.features.map((f: unknown) => String(f).trim()).filter(Boolean)
      : [];

    const plan = await PricingPlan.create({
      productId: product._id,
      name: body.name.trim(),
      description: body.description?.trim() || "",
      priceCents,
      currency: "USD",
      interval: body.interval,
      features,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    });

    return NextResponse.json({ plan }, { status: 201 });
  } catch (error) {
    console.error("POST /api/plans error:", error);
    return apiError("Failed to create pricing plan", 500);
  }
}
