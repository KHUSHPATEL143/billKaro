import { NextResponse } from "next/server";
import { Invoice, type IInvoiceLineItem } from "@/models/Invoice";
import { Payment } from "@/models/Payment";

export function apiError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function calculateInvoiceTotals(
  rawItems: Array<{
    description: string;
    quantity: number;
    unitPriceCents: number;
  }>,
  discountCents = 0,
  taxRate = 0
) {
  const lineItems: IInvoiceLineItem[] = rawItems.map((item) => {
    const quantity = Math.max(1, Math.round(Number(item.quantity) || 1));
    const unitPriceCents = Math.max(
      0,
      Math.round(Number(item.unitPriceCents) || 0)
    );
    return {
      description: String(item.description || "").trim(),
      quantity,
      unitPriceCents,
      amountCents: quantity * unitPriceCents,
    };
  });

  const subtotalCents = lineItems.reduce((sum, i) => sum + i.amountCents, 0);
  const clampedDiscount = Math.min(
    subtotalCents,
    Math.max(0, Math.round(Number(discountCents) || 0))
  );
  const taxableCents = Math.max(0, subtotalCents - clampedDiscount);
  const safeTaxRate = Math.min(100, Math.max(0, Number(taxRate) || 0));
  const taxCents = Math.round((taxableCents * safeTaxRate) / 100);
  const totalCents = taxableCents + taxCents;

  return {
    lineItems,
    subtotalCents,
    discountCents: clampedDiscount,
    taxRate: safeTaxRate,
    taxCents,
    totalCents,
  };
}

export async function generateInvoiceNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;
  const latest = await Invoice.findOne({
    invoiceNumber: { $regex: `^${prefix}` },
  })
    .sort({ invoiceNumber: -1 })
    .select("invoiceNumber")
    .lean();

  let nextSeq = 1;
  if (latest?.invoiceNumber) {
    const parts = latest.invoiceNumber.split("-");
    const num = Number.parseInt(parts[2] || "0", 10);
    if (!Number.isNaN(num)) {
      nextSeq = num + 1;
    }
  }
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export async function syncInvoicePaymentStatus(invoiceId: string) {
  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) return null;

  const succeeded = await Payment.find({
    invoiceId: invoice._id,
    status: "Succeeded",
  }).lean();

  const totalPaid = succeeded.reduce((sum, p) => sum + p.amountCents, 0);

  if (totalPaid >= invoice.totalCents && invoice.totalCents > 0) {
    if (invoice.status !== "Paid") {
      invoice.status = "Paid";
      invoice.paidAt = new Date();
      await invoice.save();
    }
  } else if (invoice.status === "Paid") {
    const isPastDue = new Date(invoice.dueDate) < new Date();
    invoice.status = isPastDue ? "Overdue" : "Pending";
    invoice.paidAt = null;
    await invoice.save();
  }

  return invoice;
}
