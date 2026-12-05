const { createTenantModel } = require("../config/tenantManager");
const mongoose = require("mongoose");

const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      enum: [
        "super_admin",
        "chairman",
        "principal",
        "admin",
        "teacher",
        "accountant",
        "student",
        "parent",
      ],
    },

    description: {
      type: String,
      trim: true,
    },

    permissions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Permission",
      },
    ],
  },
  {
    timestamps: true,
  }
);

module.exports = createTenantModel("Role", roleSchema);