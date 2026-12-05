const { createTenantModel } = require("../config/tenantManager");
const mongoose = require("mongoose");

const academicYearSchema = new mongoose.Schema(
  {
    school: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      required: true,
    },

    isCurrent: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ["active", "inactive", "completed"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

academicYearSchema.index(
  { school: 1, name: 1 },
  { unique: true }
);

module.exports = createTenantModel(
  "AcademicYear",
  academicYearSchema
);