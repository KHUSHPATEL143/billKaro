import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { Invoice } from "@/models/Invoice";
import { Payment } from "@/models/Payment";
import { apiError, calculateInvoiceTotals } from "@/lib/billing";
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
      return apiError("Invalid invoice ID", 400);
    }

    const invoice = await Invoice.findById(id)
      .populate("customerId", "name email phone company billingAddress")
      .lean();

    if (!invoice) {
      return apiError("Invoice not found", 404);
    }

    const payments = await Payment.find({ invoiceId: id })
      .sort({ paymentDate: -1 })
      .lean();

    return NextResponse.json({ invoice, payments });
  } catch (error) {
    console.error("GET /api/invoices/[id] error:", error);
    return apiError("Failed to fetch invoice", 500);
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
      return apiError("Invalid invoice ID", 400);
    }

    const body = await req.json();
    const invoice = await Invoice.findById(id);
    if (!invoice) {
      return apiError("Invoice not found", 404);
    }

    if (body.status && ["Draft", "Pending", "Paid", "Overdue"].includes(body.status)) {
      invoice.status = body.status;
      invoice.paidAt = body.status === "Paid" ? new Date() : null;
    }

    if (body.dueDate) {
      invoice.dueDate = new Date(body.dueDate);
    }

    if (body.notes !== undefined) {
      invoice.notes = String(body.notes).trim();
    }

    if (Array.isArray(body.lineItems) && body.lineItems.length > 0) {
      const totals = calculateInvoiceTotals(
        body.lineItems,
        body.discountCents ?? invoice.discountCents,
        body.taxRate ?? invoice.taxRate
      );
      invoice.lineItems = totals.lineItems;
      invoice.subtotalCents = totals.subtotalCents;
      invoice.discountCents = totals.discountCents;
      invoice.taxRate = totals.taxRate;
      invoice.taxCents = totals.taxCents;
      invoice.totalCents = totals.totalCents;
    }

    await invoice.save();

    const populated = await Invoice.findById(invoice._id)
      .populate("customerId", "name email phone company billingAddress")
      .lean();

    return NextResponse.json({ invoice: populated });
  } catch (error) {
    console.error("PATCH /api/invoices/[id] error:", error);
    return apiError("Failed to update invoice", 500);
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
      return apiError("Invalid invoice ID", 400);
    }

    const deleted = await Invoice.findByIdAndDelete(id);
    if (!deleted) {
      return apiError("Invoice not found", 404);
    }

    await Payment.deleteMany({ invoiceId: id });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/invoices/[id] error:", error);
    return apiError("Failed to delete invoice", 500);
  }
}
