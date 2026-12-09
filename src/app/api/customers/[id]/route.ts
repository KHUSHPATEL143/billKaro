import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Customer } from "@/models/Customer";
import { Subscription } from "@/models/Subscription";
import { Invoice } from "@/models/Invoice";
import { Payment } from "@/models/Payment";
import "@/models/Product";
import "@/models/PricingPlan";
import { apiError } from "@/lib/billing";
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
      return apiError("Invalid customer ID", 400);
    }

    const customer = await Customer.findById(id).lean();
    if (!customer) {
      return apiError("Customer not found", 404);
    }

    const [subscriptions, invoices, payments] = await Promise.all([
      Subscription.find({ customerId: id })
        .populate("planId", "name priceCents interval currency")
        .populate("productId", "name")
        .sort({ createdAt: -1 })
        .lean(),
      Invoice.find({ customerId: id }).sort({ issueDate: -1 }).lean(),
      Payment.find({ customerId: id })
        .populate("invoiceId", "invoiceNumber")
        .sort({ paymentDate: -1 })
        .lean(),
    ]);

    return NextResponse.json({
      customer,
      subscriptions,
      invoices,
      payments,
    });
  } catch (error) {
    console.error("GET /api/customers/[id] error:", error);
    return apiError("Failed to fetch customer details", 500);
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
      return apiError("Invalid customer ID", 400);
    }

    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    if (body.name !== undefined) updateData.name = String(body.name).trim();
    if (body.email !== undefined)
      updateData.email = String(body.email).trim().toLowerCase();
    if (body.phone !== undefined) updateData.phone = String(body.phone).trim();
    if (body.company !== undefined)
      updateData.company = String(body.company).trim();
    if (body.notes !== undefined) updateData.notes = String(body.notes).trim();
    if (body.billingAddress !== undefined) {
      updateData.billingAddress = {
        street: String(body.billingAddress.street || "").trim(),
        city: String(body.billingAddress.city || "").trim(),
        state: String(body.billingAddress.state || "").trim(),
        postalCode: String(body.billingAddress.postalCode || "").trim(),
        country: String(body.billingAddress.country || "").trim(),
      };
    }

    const customer = await Customer.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    }).lean();

    if (!customer) {
      return apiError("Customer not found", 404);
    }

    return NextResponse.json({ customer });
  } catch (error) {
    console.error("PATCH /api/customers/[id] error:", error);
    return apiError("Failed to update customer", 500);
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
      return apiError("Invalid customer ID", 400);
    }

    const deleted = await Customer.findByIdAndDelete(id);
    if (!deleted) {
      return apiError("Customer not found", 404);
    }

    // Clean up orphaned records for consistency
    await Promise.all([
      Subscription.deleteMany({ customerId: id }),
      Invoice.deleteMany({ customerId: id }),
      Payment.deleteMany({ customerId: id }),
    ]);

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/customers/[id] error:", error);
    return apiError("Failed to delete customer", 500);
  }
}
