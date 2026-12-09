import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Customer } from "@/models/Customer";
import { Subscription } from "@/models/Subscription";
import { apiError } from "@/lib/billing";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    await connectDB();
    const search = req.nextUrl.searchParams.get("search")?.trim() || "";
    const filter = req.nextUrl.searchParams.get("filter") || "all";

    const query: Record<string, unknown> = {};
    if (search) {
      const regex = new RegExp(search, "i");
      query.$or = [
        { name: regex },
        { email: regex },
        { phone: regex },
        { company: regex },
        { "billingAddress.city": regex },
      ];
    }

    const customers = await Customer.find(query).sort({ createdAt: -1 }).lean();

    const activeSubs = await Subscription.find({ status: "Active" })
      .select("customerId")
      .lean();
    const activeCustomerIds = new Set(
      activeSubs.map((s) => String(s.customerId))
    );

    const enriched = customers
      .map((c) => ({
        ...c,
        hasActiveSubscription: activeCustomerIds.has(String(c._id)),
      }))
      .filter((c) => {
        if (filter === "active") return c.hasActiveSubscription;
        if (filter === "inactive") return !c.hasActiveSubscription;
        return true;
      });

    return NextResponse.json({ customers: enriched });
  } catch (error) {
    console.error("GET /api/customers error:", error);
    return apiError("Failed to fetch customers", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(["admin", "manager"]);
    if (auth.errorResponse) return auth.errorResponse;
    await connectDB();
    const body = await req.json();

    if (!body.name?.trim() || !body.email?.trim() || !body.phone?.trim()) {
      return apiError("Name, email, and phone are required.", 400);
    }

    const addr = body.billingAddress || {};
    if (
      !addr.street?.trim() ||
      !addr.city?.trim() ||
      !addr.postalCode?.trim() ||
      !addr.country?.trim()
    ) {
      return apiError(
        "Billing address requires street, city, postal code, and country.",
        400
      );
    }

    const existing = await Customer.findOne({
      email: body.email.trim().toLowerCase(),
    });
    if (existing) {
      return apiError("A customer with this email already exists.", 409);
    }

    const customer = await Customer.create({
      name: body.name.trim(),
      email: body.email.trim().toLowerCase(),
      phone: body.phone.trim(),
      company: body.company?.trim() || "",
      billingAddress: {
        street: addr.street.trim(),
        city: addr.city.trim(),
        state: addr.state?.trim() || "",
        postalCode: addr.postalCode.trim(),
        country: addr.country.trim(),
      },
      notes: body.notes?.trim() || "",
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    console.error("POST /api/customers error:", error);
    return apiError("Failed to create customer", 500);
  }
}
