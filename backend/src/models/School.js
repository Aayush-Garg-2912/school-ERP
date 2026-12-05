const mongoose = require("mongoose");
const { getDefaultSchoolFeatures } = require("../config/features");

const schoolSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
    },

    phone: {
      type: String,
      trim: true,
    },

    address: {
      type: String,
      trim: true,
    },

    logo: {
      type: String,
      default: null,
    },

    website: {
      type: String,
      trim: true,
    },

    currentAcademicYear: {
      type: String,
      default: "2026-27",
    },

    planName: {
      type: String,
      trim: true,
      default: "Enterprise (All Features)",
    },

    subscription: {
      billingCycle: {
        type: String,
        enum: ["monthly", "quarterly", "half_yearly", "yearly", "custom", "trial"],
        default: "yearly",
      },
      planAmount: {
        type: Number,
        default: 0,
      },
      startDate: {
        type: Date,
        default: null,
      },
      endDate: {
        type: Date,
        default: null,
      },
      autoRenew: {
        type: Boolean,
        default: false,
      },
      status: {
        type: String,
        enum: ["active", "trial", "grace", "expired", "cancelled"],
        default: "active",
      },
      lastPaymentDate: {
        type: Date,
        default: null,
      },
      lastPaymentAmount: {
        type: Number,
        default: 0,
      },
    },

    maxStudents: {
      type: Number,
      default: 5000,
    },

    notes: {
      type: String,
      trim: true,
      default: "",
    },

    features: {
      type: mongoose.Schema.Types.Mixed,
      default: () => getDefaultSchoolFeatures(true),
    },

    dbMode: {
      type: String,
      enum: ["shared", "dedicated"],
      default: "shared",
    },

    customMongoUri: {
      type: String,
      default: null,
      select: false,
    },

    dbClusterLabel: {
      type: String,
      trim: true,
      default: "",
    },

    dbStatus: {
      type: String,
      enum: ["default", "connected", "error"],
      default: "default",
    },

    dbLastCheckedAt: {
      type: Date,
      default: null,
    },

    dbLastError: {
      type: String,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("School", schoolSchema);