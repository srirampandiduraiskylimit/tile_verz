import { Schema, model, Document, Types } from "mongoose";

export interface ISubscription extends Document {
  user: Types.ObjectId;
  plan: "basic" | "premium" | "enterprise"; // example plans
  maxApplies: number;  // how many tiles can be applied per period
  appliedCount: number; // tracks how many tiles user has applied this period
  startDate: Date;
  expiryDate: Date;
  active: boolean;
}

const SubscriptionSchema = new Schema<ISubscription>({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  plan: { type: String, enum: ["basic", "premium", "enterprise"], required: true },
  maxApplies: { type: Number, required: true },
  appliedCount: { type: Number, default: 0 },
  startDate: { type: Date, default: Date.now },
  expiryDate: { type: Date, required: true },
  active: { type: Boolean, default: true },
});

export default model<ISubscription>("Subscription", SubscriptionSchema);
