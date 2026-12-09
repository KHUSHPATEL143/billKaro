import mongoose, { Schema, Document, Model } from "mongoose";

export interface IBillingAddress {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface ICustomer extends Document {
  name: string;
  email: string;
  phone: string;
  company?: string;
  billingAddress: IBillingAddress;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BillingAddressSchema = new Schema<IBillingAddress>(
  {
    street: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, default: "", trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const CustomerSchema = new Schema<ICustomer>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: { type: String, required: true, trim: true },
    company: { type: String, default: "", trim: true },
    billingAddress: { type: BillingAddressSchema, required: true },
    notes: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

CustomerSchema.index({ name: "text", email: "text", company: "text" });

export const Customer: Model<ICustomer> =
  mongoose.models.Customer ||
  mongoose.model<ICustomer>("Customer", CustomerSchema);
