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