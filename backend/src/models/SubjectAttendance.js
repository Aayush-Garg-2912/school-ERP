const { createTenantModel } = require("../config/tenantManager");
const mongoose = require("mongoose");

const subjectAttendanceSchema = new mongoose.Schema(
  {
    school: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      required: true,
    },

    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AcademicYear",
      required: true,
    },

    date: {
      type: Date,
      required: true,
    },

    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },

    section: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Section",
      required: true,
    },

    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: true,
    },

    period: {
      type: Number,
      default: 1,
      min: 1,
      max: 12,
    },

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },

    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: true,
    },

    status: {
      type: String,
      enum: ["present", "absent", "late", "leave"],
      required: true,
    },

    remarks: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

subjectAttendanceSchema.index(
  {
    school: 1,
    academicYear: 1,
    date: 1,
    class: 1,
    section: 1,
    subject: 1,
    period: 1,
    student: 1,
  },
  {
    unique: true,
  }
);

module.exports = createTenantModel(
  "SubjectAttendance",
  subjectAttendanceSchema
);
