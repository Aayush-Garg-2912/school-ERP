const mongoose = require("mongoose");

const schoolSubscriptionPaymentSchema = new mongoose.Schema(
  {
    school: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      required: true,
      index: true,
    },

    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    planName: {
      type: String,
      required: true,
      trim: true,
    },

    billingCycle: {
      type: String,
      enum: ["monthly", "quarterly", "half_yearly", "yearly", "custom", "trial"],
      default: "yearly",
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      default: "INR",
    },

    paymentDate: {
      type: Date,
      default: Date.now,
    },

    periodStart: {
      type: Date,
      required: true,
    },

    periodEnd: {
      type: Date,
      required: true,
    },

    paymentMethod: {
      type: String,
      enum: ["upi", "bank_transfer", "card", "cash", "cheque", "razorpay", "other"],
      default: "upi",
    },

    transactionRef: {
      type: String,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: ["paid", "pending", "failed", "refunded"],
      default: "paid",
    },

    notes: {
      type: String,
      trim: true,
      default: "",
    },

    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

schoolSubscriptionPaymentSchema.index({ school: 1, paymentDate: -1 });

module.exports = mongoose.model(
  "SchoolSubscriptionPayment",
  schoolSubscriptionPaymentSchema
);
