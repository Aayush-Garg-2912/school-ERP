const mongoose = require("mongoose");

/**
 * Master DB Directory for instant identifier -> schoolId lookup during login,
 * allowing users of dedicated-DB schools to sign in even without typing a School Code.
 * Stored strictly on the Master (Central) DB.
 */
const authDirectorySchema = new mongoose.Schema(
  {
    identifier: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    school: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      required: true,
      index: true,
    },
    roleName: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

authDirectorySchema.index({ identifier: 1, school: 1 }, { unique: true });

module.exports =
  mongoose.models.AuthDirectory ||
  mongoose.model("AuthDirectory", authDirectorySchema);
