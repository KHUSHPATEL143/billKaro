import mongoose, { Schema, Document, Model } from "mongoose";

export type PaymentMethod =
  | "Card (Simulated)"
  | "Bank Transfer"
  | "UPI"
  | "Wire"
  | "Manual";

export type PaymentStatus = "Succeeded" | "Pending" | "Failed";

export interface IPayment extends Document {
  invoiceId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  amountCents: number;
  paymentDate: Date;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
      index: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    amountCents: { type: Number, required: true, min: 1 },
    paymentDate: { type: Date, required: true, default: Date.now },
    method: {
      type: String,
      enum: ["Card (Simulated)", "Bank Transfer", "UPI", "Wire", "Manual"],
      default: "Card (Simulated)",
    },
    status: {
      type: String,
      enum: ["Succeeded", "Pending", "Failed"],
      default: "Succeeded",
      index: true,
    },
    reference: { type: String, required: true, trim: true },
    notes: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

export const Payment: Model<IPayment> =
  mongoose.models.Payment || mongoose.model<IPayment>("Payment", PaymentSchema);
