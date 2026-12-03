const mongoose = require("mongoose");
const School = require("../models/School");
const User = require("../models/User");
const Role = require("../models/Role");
const Student = require("../models/Student");
const Teacher = require("../models/Teacher");
const FeePayment = require("../models/FeePayment");
const AcademicYear = require("../models/AcademicYear");
const { hashPassword } = require("../utils/password");
const {
  FEATURE_CATALOG,
  getDefaultSchoolFeatures,
  getPresetFeatures,
  normalizeSchoolFeatures,
} = require("../config/features");

const countFeatureUsage = (featuresObj) => {
  const norm = normalizeSchoolFeatures(featuresObj);
  let enabledFeatures = 0;
  const totalFeatures = FEATURE_CATALOG.length;
  let enabledSubFeatures = 0;
  let totalSubFeatures = 0;

  for (const feat of FEATURE_CATALOG) {
    const fState = norm[feat.key];
    const subs = feat.subFeatures || [];
    totalSubFeatures += subs.length;
    if (fState?.enabled) {
      enabledFeatures++;
      for (const s of subs) {
        if (fState.subFeatures?.[s.key]) {
          enabledSubFeatures++;
        }
      }
    }
  }

  return {
    enabledFeatures,
    totalFeatures,
    enabledSubFeatures,
    totalSubFeatures,
  };
};

/**
 * GET /api/super-admin/feature-catalog
 */
const getFeatureCatalog = async (req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      catalog: FEATURE_CATALOG,
    },
  });
};

/**
 * GET /api/super-admin/overview
 */
const getPlatformOverview = async (req, res) => {
  try {
    const [
      schools,
      totalStudents,
      totalTeachers,
      totalUsers,
      feeStats,
    ] = await Promise.all([
      School.find().sort({ createdAt: -1 }).lean(),
      Student.countDocuments(),
      Teacher.countDocuments(),
      User.countDocuments(),
      FeePayment.aggregate([
        { $match: { status: "completed" } },
        { $group: { _id: null, totalCollected: { $sum: "$amountPaid" }, count: { $sum: 1 } } },
      ]),
    ]);

    const activeSchools = schools.filter((s) => s.isActive !== false).length;
    const suspendedSchools = schools.length - activeSchools;

    // Feature adoption counts across all schools
    const featureAdoption = FEATURE_CATALOG.map((feat) => {
      let enabledCount = 0;
      for (const s of schools) {
        const norm = normalizeSchoolFeatures(s.features);
        if (norm[feat.key]?.enabled) enabledCount++;
      }
      return {
        key: feat.key,
        name: feat.name,
        category: feat.category,
        enabledCount,
        totalSchools: schools.length,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        totalSchools: schools.length,
        activeSchools,
        suspendedSchools,
        totalStudents,
        totalTeachers,
        totalUsers,
        totalFeesCollected: feeStats[0]?.totalCollected || 0,
        totalPaymentTransactions: feeStats[0]?.count || 0,
        featureAdoption,
      },
    });
  } catch (error) {
    console.error("Super Admin Overview Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load platform overview",
    });
  }
};

/**
 * GET /api/super-admin/schools
 */
const getAllSchools = async (req, res) => {
  try {
    const [schools, studentAgg, teacherAgg, userAgg, feeAgg] = await Promise.all([
      School.find().sort({ createdAt: -1 }).lean(),
      Student.aggregate([{ $group: { _id: "$school", count: { $sum: 1 } } }]),
      Teacher.aggregate([{ $group: { _id: "$school", count: { $sum: 1 } } }]),
      User.aggregate([{ $group: { _id: "$school", count: { $sum: 1 } } }]),
      FeePayment.aggregate([
        { $match: { status: "completed" } },
        { $group: { _id: "$school", totalCollected: { $sum: "$amountPaid" } } },
      ]),
    ]);

    const toMap = (arr, field = "count") => {
      const m = {};
      arr.forEach((item) => {
        if (item._id) m[String(item._id)] = item[field] || 0;
      });
      return m;
    };

    const studentMap = toMap(studentAgg);
    const teacherMap = toMap(teacherAgg);
    const userMap = toMap(userAgg);
    const feeMap = toMap(feeAgg, "totalCollected");

    const enrichedSchools = schools.map((s) => {
      const sid = String(s._id);
      const normalizedFeatures = normalizeSchoolFeatures(s.features);
      const usage = countFeatureUsage(normalizedFeatures);
      return {
        ...s,
        features: normalizedFeatures,
        stats: {
          students: studentMap[sid] || 0,
          teachers: teacherMap[sid] || 0,
          users: userMap[sid] || 0,
          feesCollected: feeMap[sid] || 0,
        },
        featureUsage: usage,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        schools: enrichedSchools,
        catalog: FEATURE_CATALOG,
      },
    });
  } catch (error) {
    console.error("Get All Schools Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch schools list",
    });
  }
};

/**
 * GET /api/super-admin/schools/:id
 */
const getSchoolById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid school ID" });
    }

    const school = await School.findById(id).lean();
    if (!school) {
      return res.status(404).json({ success: false, message: "School not found" });
    }

    const [studentsCount, teachersCount, users] = await Promise.all([
      Student.countDocuments({ school: id }),
      Teacher.countDocuments({ school: id }),
      User.find({ school: id })
        .populate("role", "name")
        .select("name email username phone role isActive lastLogin createdAt")
        .sort({ createdAt: 1 })
        .limit(50)
        .lean(),
    ]);

    const normalizedFeatures = normalizeSchoolFeatures(school.features);

    return res.status(200).json({
      success: true,
      data: {
        school: {
          ...school,
          features: normalizedFeatures,
          featureUsage: countFeatureUsage(normalizedFeatures),
        },
        stats: {
          students: studentsCount,
          teachers: teachersCount,
          users: users.length,
        },
        users,
      },
    });
  } catch (error) {
    console.error("Get School Details Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch school details",
    });
  }
};

/**
 * POST /api/super-admin/schools
 * Onboard a brand new school along with its Chairman account and feature setup
 */
const createSchool = async (req, res) => {
  try {
    const {
      name,
      code,
      email,
      phone,
      address,
      website,
      currentAcademicYear,
      planName,
      maxStudents,
      notes,
      preset,
      features,
      chairmanName,
      chairmanEmail,
      chairmanPassword,
      chairmanPhone,
    } = req.body;

    if (!name || !code) {
      return res.status(400).json({
        success: false,
        message: "School name and school code are required",
      });
    }

    const cleanCode = String(code).trim().toUpperCase();
    if (await School.findOne({ code: cleanCode })) {
      return res.status(409).json({
        success: false,
        message: `School code '${cleanCode}' already exists`,
      });
    }

    let initialFeatures = getDefaultSchoolFeatures(true);
    if (preset) {
      initialFeatures = getPresetFeatures(preset);
    }
    if (features && typeof features === "object") {
      initialFeatures = normalizeSchoolFeatures(features);
    }

    let chairmanRole = null;
    if (chairmanEmail && chairmanPassword) {
      if (String(chairmanPassword).length < 6) {
        return res.status(400).json({
          success: false,
          message: "Chairman password must be at least 6 characters",
        });
      }
      const normChairEmail = String(chairmanEmail).trim().toLowerCase();
      if (await User.findOne({ email: normChairEmail })) {
        return res.status(409).json({
          success: false,
          message: `Chairman email '${normChairEmail}' is already registered`,
        });
      }
      chairmanRole = await Role.findOne({ name: "chairman" });
      if (!chairmanRole) {
        return res.status(500).json({
          success: false,
          message: "Chairman role is not configured",
        });
      }
    }

    const school = await School.create({
      name: String(name).trim(),
      code: cleanCode,
      email: email ? String(email).trim().toLowerCase() : undefined,
      phone: phone ? String(phone).trim() : undefined,
      address: address ? String(address).trim() : undefined,
      website: website ? String(website).trim() : undefined,
      currentAcademicYear: currentAcademicYear || "2026-27",
      planName: planName || (preset === "core" ? "Core Plan" : preset === "standard" ? "Standard Plan" : "Enterprise (All Features)"),
      maxStudents: Number(maxStudents) || 5000,
      notes: notes || "",
      features: initialFeatures,
      isActive: true,
    });

    // Provision default active Academic Year for the new school
    try {
      await AcademicYear.create({
        school: school._id,
        name: school.currentAcademicYear || "2026-27",
        startDate: new Date("2026-04-01"),
        endDate: new Date("2027-03-31"),
        isCurrent: true,
        isActive: true,
      });
    } catch (ayErr) {
      console.warn("Default Academic Year creation skipped:", ayErr.message);
    }

    let createdChairman = null;
    if (chairmanEmail && chairmanPassword && chairmanRole) {
      const normChairEmail = String(chairmanEmail).trim().toLowerCase();
      createdChairman = await User.create({
        school: school._id,
        name: (chairmanName || `${school.name} Chairman`).trim(),
        email: normChairEmail,
        username: normChairEmail,
        phone: chairmanPhone || phone || undefined,
        password: await hashPassword(chairmanPassword),
        role: chairmanRole._id,
        isActive: true,
      });
    }

    return res.status(201).json({
      success: true,
      message: "School created and provisioned successfully",
      data: {
        school: {
          ...school.toObject(),
          features: normalizeSchoolFeatures(school.features),
          featureUsage: countFeatureUsage(school.features),
        },
        chairman: createdChairman
          ? {
              id: createdChairman._id,
              name: createdChairman.name,
              email: createdChairman.email,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Create School Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create school",
    });
  }
};

/**
 * PUT /api/super-admin/schools/:id
 */
const updateSchool = async (req, res) => {
  try {
    const { id } = req.params;
    const school = await School.findById(id);
    if (!school) {
      return res.status(404).json({ success: false, message: "School not found" });
    }

    const editableFields = [
      "name",
      "email",
      "phone",
      "address",
      "website",
      "currentAcademicYear",
      "planName",
      "maxStudents",
      "notes",
      "isActive",
    ];

    editableFields.forEach((f) => {
      if (req.body[f] !== undefined) {
        school[f] = req.body[f];
      }
    });

    if (req.body.code) {
      const newCode = String(req.body.code).trim().toUpperCase();
      if (newCode !== school.code) {
        const dup = await School.findOne({ code: newCode, _id: { $ne: id } });
        if (dup) {
          return res.status(409).json({
            success: false,
            message: `School code '${newCode}' is already in use`,
          });
        }
        school.code = newCode;
      }
    }

    await school.save();

    return res.status(200).json({
      success: true,
      message: "School updated successfully",
      data: {
        school: {
          ...school.toObject(),
          features: normalizeSchoolFeatures(school.features),
          featureUsage: countFeatureUsage(school.features),
        },
      },
    });
  } catch (error) {
    console.error("Update School Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update school",
    });
  }
};

/**
 * PATCH /api/super-admin/schools/:id/status
 */
const toggleSchoolStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid school ID" });
    }

    const school = await School.findById(id);
    if (!school) {
      return res.status(404).json({ success: false, message: "School not found" });
    }

    const body = req.body || {};
    const currentActive = school.isActive !== false;
    const nextActive =
      typeof body.isActive === "boolean" ? body.isActive : !currentActive;

    const updated = await School.findByIdAndUpdate(
      id,
      { $set: { isActive: nextActive } },
      { new: true }
    );

    return res.status(200).json({
      success: true,
      message: `School '${updated.name}' is now ${updated.isActive ? "Active" : "Suspended"}`,
      data: {
        isActive: updated.isActive,
        schoolId: updated._id,
      },
    });
  } catch (error) {
    console.error("Toggle School Status Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update school status",
    });
  }
};

/**
 * PUT /api/super-admin/schools/:id/features
 * Updates complete feature & sub-feature map, applies a preset, or copies from another school
 */
const updateSchoolFeatures = async (req, res) => {
  try {
    const { id } = req.params;
    const { features, preset, copyFromSchoolId, planName } = req.body || {};

    const school = await School.findById(id);
    if (!school) {
      return res.status(404).json({ success: false, message: "School not found" });
    }

    let nextFeatures;

    if (copyFromSchoolId) {
      const sourceSchool = await School.findById(copyFromSchoolId).lean();
      if (!sourceSchool) {
        return res.status(404).json({
          success: false,
          message: "Source school to copy from not found",
        });
      }
      nextFeatures = normalizeSchoolFeatures(sourceSchool.features);
    } else if (preset) {
      nextFeatures = getPresetFeatures(preset);
    } else if (features && typeof features === "object") {
      nextFeatures = normalizeSchoolFeatures(features);
    } else {
      return res.status(400).json({
        success: false,
        message: "Provide 'features', 'preset', or 'copyFromSchoolId'",
      });
    }

    school.features = nextFeatures;
    if (planName !== undefined) {
      school.planName = planName;
    } else if (preset) {
      const planLabels = {
        all: "Enterprise (All Features)",
        core: "Core Academics",
        standard: "Standard Operations",
        none: "Restricted (Suspended Modules)",
      };
      school.planName = planLabels[preset] || "Custom Feature Plan";
    } else {
      const usage = countFeatureUsage(nextFeatures);
      school.planName =
        usage.enabledFeatures === usage.totalFeatures &&
        usage.enabledSubFeatures === usage.totalSubFeatures
          ? "Enterprise (All Features)"
          : `Custom (${usage.enabledFeatures}/${usage.totalFeatures} Modules)`;
    }

    school.markModified("features");
    await school.save();

    return res.status(200).json({
      success: true,
      message: `Feature permissions updated for '${school.name}'`,
      data: {
        school: {
          ...school.toObject(),
          features: normalizeSchoolFeatures(school.features),
          featureUsage: countFeatureUsage(school.features),
        },
      },
    });
  } catch (error) {
    console.error("Update School Features Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update school features",
    });
  }
};

/**
 * PATCH /api/super-admin/schools/:id/features/toggle
 * Quick toggle for a single feature or sub-feature
 */
const toggleSingleSchoolFeature = async (req, res) => {
  try {
    const { id } = req.params;
    const { featureKey, subFeatureKey, enabled } = req.body || {};

    if (!featureKey) {
      return res.status(400).json({
        success: false,
        message: "featureKey is required",
      });
    }

    const school = await School.findById(id);
    if (!school) {
      return res.status(404).json({ success: false, message: "School not found" });
    }

    const norm = normalizeSchoolFeatures(school.features);
    if (!norm[featureKey]) {
      return res.status(404).json({
        success: false,
        message: `Unknown feature '${featureKey}'`,
      });
    }

    if (subFeatureKey) {
      if (
        !norm[featureKey].subFeatures ||
        !Object.prototype.hasOwnProperty.call(
          norm[featureKey].subFeatures,
          subFeatureKey
        )
      ) {
        return res.status(404).json({
          success: false,
          message: `Unknown sub-feature '${subFeatureKey}' under '${featureKey}'`,
        });
      }
      const nextVal =
        typeof enabled === "boolean"
          ? enabled
          : !norm[featureKey].subFeatures[subFeatureKey];
      norm[featureKey].subFeatures[subFeatureKey] = nextVal;
      // If enabling a sub-feature while parent was off, ensure parent is enabled
      if (nextVal && !norm[featureKey].enabled) {
        norm[featureKey].enabled = true;
      }
    } else {
      const nextVal =
        typeof enabled === "boolean" ? enabled : !norm[featureKey].enabled;
      norm[featureKey].enabled = nextVal;
    }

    const usage = countFeatureUsage(norm);
    school.features = norm;
    school.planName =
      usage.enabledFeatures === usage.totalFeatures &&
      usage.enabledSubFeatures === usage.totalSubFeatures
        ? "Enterprise (All Features)"
        : `Custom (${usage.enabledFeatures}/${usage.totalFeatures} Modules)`;

    school.markModified("features");
    await school.save();

    return res.status(200).json({
      success: true,
      message: "Feature configuration updated",
      data: {
        features: norm,
        featureUsage: usage,
        planName: school.planName,
      },
    });
  } catch (error) {
    console.error("Toggle Single Feature Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to toggle feature",
    });
  }
};

/**
 * POST /api/super-admin/schools/:id/users/:userId/reset-password
 */
const resetSchoolUserPassword = async (req, res) => {
  try {
    const { id, userId } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters",
      });
    }

    const user = await User.findOne({ _id: userId, school: id });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found in this school",
      });
    }

    user.password = await hashPassword(newPassword);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.refreshTokenHash = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `Password reset successfully for ${user.name} (${user.email})`,
    });
  } catch (error) {
    console.error("Reset School User Password Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to reset password",
    });
  }
};

/**
 * POST /api/super-admin/schools/:id/users
 * Super Admin creates a school account (chairman, principal, admin, accountant) for a school
 */
const createSchoolUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, username, phone, password, role: targetRoleName } = req.body;

    const school = await School.findById(id);
    if (!school) {
      return res.status(404).json({ success: false, message: "School not found" });
    }

    const allowedAccountRoles = ["chairman", "principal", "admin", "accountant"];
    const roleName = allowedAccountRoles.includes(targetRoleName)
      ? targetRoleName
      : "admin";

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and password are required",
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanUsername = (username || cleanEmail).trim().toLowerCase();

    const dupEmail = await User.findOne({ school: school._id, email: cleanEmail });
    if (dupEmail) {
      return res.status(409).json({
        success: false,
        message: `Email '${cleanEmail}' is already registered in this school`,
      });
    }

    const roleDoc = await Role.findOne({ name: roleName });
    if (!roleDoc) {
      return res.status(500).json({
        success: false,
        message: `Role '${roleName}' is not configured`,
      });
    }

    const user = await User.create({
      school: school._id,
      name: String(name).trim(),
      email: cleanEmail,
      username: cleanUsername,
      phone: phone ? String(phone).trim() : undefined,
      password: await hashPassword(password),
      role: roleDoc._id,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: `${roleName.toUpperCase()} account created for '${school.name}'`,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          username: user.username,
          phone: user.phone,
          role: { name: roleName },
          isActive: user.isActive,
        },
      },
    });
  } catch (error) {
    console.error("Create School User Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create school account",
    });
  }
};

module.exports = {
  getFeatureCatalog,
  getPlatformOverview,
  getAllSchools,
  getSchoolById,
  createSchool,
  updateSchool,
  toggleSchoolStatus,
  updateSchoolFeatures,
  toggleSingleSchoolFeature,
  resetSchoolUserPassword,
  createSchoolUser,
};
