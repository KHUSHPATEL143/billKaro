import mongoose, { Schema, Document, Model } from "mongoose";

export type InvoiceStatus = "Draft" | "Pending" | "Paid" | "Overdue";

export interface IInvoiceLineItem {
  description: string;
  quantity: number;
  unitPriceCents: number;
  amountCents: number;
}

export interface IInvoice extends Document {
  invoiceNumber: string;
  customerId: mongoose.Types.ObjectId;
  subscriptionId?: mongoose.Types.ObjectId | null;
  status: InvoiceStatus;
  issueDate: Date;
  dueDate: Date;
  paidAt?: Date | null;
  lineItems: IInvoiceLineItem[];
  subtotalCents: number;
  discountCents: number;
  taxRate: number;
  taxCents: number;
  totalCents: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LineItemSchema = new Schema<IInvoiceLineItem>(
  {
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceCents: { type: Number, required: true, min: 0 },
    amountCents: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const InvoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    subscriptionId: {
      type: Schema.Types.ObjectId,
      ref: "Subscription",
      default: null,
    },
    status: {
      type: String,
      enum: ["Draft", "Pending", "Paid", "Overdue"],
      default: "Pending",
      index: true,
    },
    issueDate: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date, required: true },
    paidAt: { type: Date, default: null },
    lineItems: {
      type: [LineItemSchema],
      required: true,
      validate: {
        validator: (items: IInvoiceLineItem[]) => items.length > 0,
        message: "Invoice must contain at least one line item.",
      },
    },
    subtotalCents: { type: Number, required: true, min: 0 },
    discountCents: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 0, min: 0, max: 100 },
    taxCents: { type: Number, default: 0, min: 0 },
    totalCents: { type: Number, required: true, min: 0 },
    notes: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

export const Invoice: Model<IInvoice> =
  mongoose.models.Invoice || mongoose.model<IInvoice>("Invoice", InvoiceSchema);
