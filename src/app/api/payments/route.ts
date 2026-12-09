import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Payment } from "@/models/Payment";
import { Invoice } from "@/models/Invoice";
import { apiError, syncInvoicePaymentStatus } from "@/lib/billing";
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

    const payments = await Payment.find(filter)
      .populate("customerId", "name email company")
      .populate("invoiceId", "invoiceNumber totalCents status")
      .sort({ paymentDate: -1, createdAt: -1 })
      .lean();

    return NextResponse.json({ payments });
  } catch (error) {
    console.error("GET /api/payments error:", error);
    return apiError("Failed to fetch payments", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(["admin", "manager"]);
    if (auth.errorResponse) return auth.errorResponse;
    await connectDB();
    const body = await req.json();

    if (!mongoose.isValidObjectId(body.invoiceId)) {
      return apiError("Valid invoiceId is required.", 400);
    }

    const invoice = await Invoice.findById(body.invoiceId);
    if (!invoice) {
      return apiError("Invoice not found.", 404);
    }

    const amountCents = Math.round(Number(body.amountCents));
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      return apiError("Payment amount must be greater than zero.", 400);
    }

    const allowedMethods = [
      "Card (Simulated)",
      "Bank Transfer",
      "UPI",
      "Wire",
      "Manual",
    ];
    const method = allowedMethods.includes(body.method)
      ? body.method
      : "Card (Simulated)";

    const allowedStatuses = ["Succeeded", "Pending", "Failed"];
    const status = allowedStatuses.includes(body.status)
      ? body.status
      : "Succeeded";

    const reference =
      body.reference?.trim() ||
      `PAY-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const payment = await Payment.create({
      invoiceId: invoice._id,
      customerId: invoice.customerId,
      amountCents,
      paymentDate: body.paymentDate ? new Date(body.paymentDate) : new Date(),
      method,
      status,
      reference,
      notes: body.notes?.trim() || "",
    });

    await syncInvoicePaymentStatus(String(invoice._id));

    const populated = await Payment.findById(payment._id)
      .populate("customerId", "name email company")
      .populate("invoiceId", "invoiceNumber totalCents status")
      .lean();

    return NextResponse.json({ payment: populated }, { status: 201 });
  } catch (error) {
    console.error("POST /api/payments error:", error);
    return apiError("Failed to record payment", 500);
  }
}
