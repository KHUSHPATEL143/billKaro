import mongoose, { Schema, Document, Model } from "mongoose";

export type SubscriptionStatus = "Active" | "Paused" | "Cancelled" | "Past Due";

export interface ISubscriptionHistoryItem {
  action: string;
  fromPlanName?: string;
  toPlanName?: string;
  note?: string;
  timestamp: Date;
}

export interface ISubscription extends Document {
  customerId: mongoose.Types.ObjectId;
  planId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  status: SubscriptionStatus;
  startDate: Date;
  nextBillingDate: Date;
  pausedAt?: Date | null;
  cancelledAt?: Date | null;
  history: ISubscriptionHistoryItem[];
  createdAt: Date;
  updatedAt: Date;
}

const HistoryItemSchema = new Schema<ISubscriptionHistoryItem>(
  {
    action: { type: String, required: true },
    fromPlanName: { type: String },
    toPlanName: { type: String },
    note: { type: String },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const SubscriptionSchema = new Schema<ISubscription>(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    planId: {
      type: Schema.Types.ObjectId,
      ref: "PricingPlan",
      required: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    status: {
      type: String,
      enum: ["Active", "Paused", "Cancelled", "Past Due"],
      default: "Active",
      index: true,
    },
    startDate: { type: Date, required: true, default: Date.now },
    nextBillingDate: { type: Date, required: true },
    pausedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    history: { type: [HistoryItemSchema], default: [] },
  },
  { timestamps: true }
);

export const Subscription: Model<ISubscription> =
  mongoose.models.Subscription ||
  mongoose.model<ISubscription>("Subscription", SubscriptionSchema);
