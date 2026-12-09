import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Invoice } from "@/models/Invoice";
import { Customer } from "@/models/Customer";
import {
  apiError,
  calculateInvoiceTotals,
  generateInvoiceNumber,
} from "@/lib/billing";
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

    const invoices = await Invoice.find(filter)
      .populate("customerId", "name email phone company billingAddress")
      .sort({ issueDate: -1, createdAt: -1 })
      .lean();

    return NextResponse.json({ invoices });
  } catch (error) {
    console.error("GET /api/invoices error:", error);
    return apiError("Failed to fetch invoices", 500);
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
    const customer = await Customer.findById(body.customerId);
    if (!customer) {
      return apiError("Customer not found.", 404);
    }

    if (!Array.isArray(body.lineItems) || body.lineItems.length === 0) {
      return apiError("At least one line item is required.", 400);
    }

    for (const item of body.lineItems) {
      if (!item.description?.trim()) {
        return apiError("Every line item must have a description.", 400);
      }
    }

    const totals = calculateInvoiceTotals(
      body.lineItems,
      body.discountCents ?? 0,
      body.taxRate ?? 0
    );

    const invoiceNumber = await generateInvoiceNumber();
    const issueDate = body.issueDate ? new Date(body.issueDate) : new Date();
    const dueDate = body.dueDate
      ? new Date(body.dueDate)
      : new Date(issueDate.getTime() + 14 * 24 * 60 * 60 * 1000);

    const allowedStatuses = ["Draft", "Pending", "Paid", "Overdue"];
    const status = allowedStatuses.includes(body.status)
      ? body.status
      : "Pending";

    const invoice = await Invoice.create({
      invoiceNumber,
      customerId: customer._id,
      subscriptionId: mongoose.isValidObjectId(body.subscriptionId)
        ? body.subscriptionId
        : null,
      status,
      issueDate,
      dueDate,
      paidAt: status === "Paid" ? new Date() : null,
      ...totals,
      notes: body.notes?.trim() || "",
    });

    const populated = await Invoice.findById(invoice._id)
      .populate("customerId", "name email phone company billingAddress")
      .lean();

    return NextResponse.json({ invoice: populated }, { status: 201 });
  } catch (error) {
    console.error("POST /api/invoices error:", error);
    return apiError("Failed to create invoice", 500);
  }
}
