import mongoose, { Schema, Document, Model } from "mongoose";
import type { BillingInterval } from "@/lib/format";

export interface IPricingPlan extends Document {
  productId: mongoose.Types.ObjectId;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  interval: BillingInterval;
  features: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PricingPlanSchema = new Schema<IPricingPlan>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    priceCents: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "USD", uppercase: true, trim: true },
    interval: {
      type: String,
      enum: ["monthly", "yearly", "one_time"],
      required: true,
    },
    features: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const PricingPlan: Model<IPricingPlan> =
  mongoose.models.PricingPlan ||
  mongoose.model<IPricingPlan>("PricingPlan", PricingPlanSchema);
