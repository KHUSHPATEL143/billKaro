import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Product } from "@/models/Product";
import { PricingPlan } from "@/models/PricingPlan";
import { apiError } from "@/lib/billing";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const activeOnly = req.nextUrl.searchParams.get("activeOnly") === "true";
    const filter = activeOnly ? { isActive: true } : {};

    const [products, plans] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).lean(),
      PricingPlan.find(filter).sort({ priceCents: 1 }).lean(),
    ]);

    const enriched = products.map((product) => ({
      ...product,
      plans: plans.filter(
        (plan) => String(plan.productId) === String(product._id)
      ),
    }));

    return NextResponse.json({ products: enriched });
  } catch (error) {
    console.error("GET /api/products error:", error);
    return apiError("Failed to fetch products", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(["admin", "manager"]);
    if (auth.errorResponse) return auth.errorResponse;
    await connectDB();
    const body = await req.json();

    if (!body.name?.trim()) {
      return apiError("Product name is required.", 400);
    }

    const product = await Product.create({
      name: body.name.trim(),
      description: body.description?.trim() || "",
      category: body.category?.trim() || "SaaS",
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("POST /api/products error:", error);
    return apiError("Failed to create product", 500);
  }
}
