import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Payment } from "@/models/Payment";
import { apiError, syncInvoicePaymentStatus } from "@/lib/billing";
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
      return apiError("Invalid payment ID", 400);
    }

    const body = await req.json();
    const payment = await Payment.findById(id);
    if (!payment) {
      return apiError("Payment not found", 404);
    }

    if (body.status && ["Succeeded", "Pending", "Failed"].includes(body.status)) {
      payment.status = body.status;
    }
    if (body.notes !== undefined) {
      payment.notes = String(body.notes).trim();
    }

    await payment.save();
    await syncInvoicePaymentStatus(String(payment.invoiceId));

    const populated = await Payment.findById(payment._id)
      .populate("customerId", "name email company")
      .populate("invoiceId", "invoiceNumber totalCents status")
      .lean();

    return NextResponse.json({ payment: populated });
  } catch (error) {
    console.error("PATCH /api/payments/[id] error:", error);
    return apiError("Failed to update payment", 500);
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
      return apiError("Invalid payment ID", 400);
    }

    const payment = await Payment.findByIdAndDelete(id);
    if (!payment) {
      return apiError("Payment not found", 404);
    }

    await syncInvoicePaymentStatus(String(payment.invoiceId));
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/payments/[id] error:", error);
    return apiError("Failed to delete payment", 500);
  }
}
