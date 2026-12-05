const mongoose = require("mongoose");
const School = require("../models/School");
const User = require("../models/User");
const Role = require("../models/Role");
const Student = require("../models/Student");
const Teacher = require("../models/Teacher");
const FeePayment = require("../models/FeePayment");
const AcademicYear = require("../models/AcademicYear");
const AuthDirectory = require("../models/AuthDirectory");
const { hashPassword } = require("../utils/password");
const {
  FEATURE_CATALOG,
  getDefaultSchoolFeatures,
  getPresetFeatures,
  normalizeSchoolFeatures,
} = require("../config/features");
const {
  encryptUri,
  decryptUri,
  maskMongoUri,
  extractClusterHost,
} = require("../utils/cryptoUri");
const {
  getTenantConnection,
  closeTenantConnection,
  testMongoConnection,
  runWithTenant,
} = require("../config/tenantManager");
const { seedTenantDatabase } = require("../utils/tenantSeed");
const { syncAuthDirectory } = require("../services/auth.service");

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

const formatSchoolForSuperAdmin = (s) => {
  const normalizedFeatures = normalizeSchoolFeatures(s.features);
  const maskedUri = s.customMongoUri ? maskMongoUri(s.customMongoUri) : "";
  const copy = { ...s };
  delete copy.customMongoUri;
  return {
    ...copy,
    dbMode: s.dbMode || "shared",
    hasCustomUri: Boolean(s.customMongoUri),
    maskedMongoUri: maskedUri,
    dbClusterLabel: s.dbClusterLabel || (s.customMongoUri ? extractClusterHost(s.customMongoUri) : ""),
    dbStatus: s.dbStatus || (s.dbMode === "dedicated" ? "connected" : "default"),
    features: normalizedFeatures,
    featureUsage: countFeatureUsage(normalizedFeatures),
  };
};

const getDedicatedSchoolMetrics = async (school) => {
  try {
    const plainUri = decryptUri(school.customMongoUri);
    const conn = await getTenantConnection(school._id, plainUri);
    return await runWithTenant(conn, async () => {
      const [students, teachers, users, feeAgg] = await Promise.all([
        Student.countDocuments(),
        Teacher.countDocuments(),
        User.countDocuments(),
        FeePayment.aggregate([
          { $match: { status: "completed" } },
          { $group: { _id: null, totalCollected: { $sum: "$amountPaid" }, count: { $sum: 1 } } },
        ]),
      ]);
      return {
        students,
        teachers,
        users,
        feesCollected: feeAgg[0]?.totalCollected || 0,
        paymentCount: feeAgg[0]?.count || 0,
        dbStatus: "connected",
        dbError: "",
      };
    });
  } catch (err) {
    return {
      students: 0,
      teachers: 0,
      users: 0,
      feesCollected: 0,
      paymentCount: 0,
      dbStatus: "error",
      dbError: err.message,
    };
  }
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
 * POST /api/super-admin/test-db
 * Live test any MongoDB URI before saving
 */
const testDatabaseConnection = async (req, res) => {
  try {
    const { mongoUri } = req.body || {};
    if (!mongoUri || !String(mongoUri).trim()) {
      return res.status(400).json({
        success: false,
        message: "MongoDB Connection URI is required",
      });
    }

    const info = await testMongoConnection(mongoUri);
    return res.status(200).json({
      success: true,
      message: `Connected successfully to database '${info.databaseName}' in ${info.latencyMs}ms`,
      data: {
        ...info,
        clusterHost: extractClusterHost(mongoUri),
      },
    });
  } catch (error) {
    console.error("Test DB Error:", error.message);
    let friendly = error.message || "Failed to connect to MongoDB URI";
    if (friendly.toLowerCase().includes("bad auth") || friendly.toLowerCase().includes("authentication failed")) {
      friendly = "Authentication failed: Check your MongoDB Atlas database username and password in the URI.";
    } else if (
      friendly.toLowerCase().includes("timed out") ||
      friendly.toLowerCase().includes("enotfound") ||
      friendly.toLowerCase().includes("whitelist")
    ) {
      friendly = "Connection timed out / host unreachable. Ensure Network Access in MongoDB Atlas allows 0.0.0.0/0.";
    }
    return res.status(400).json({
      success: false,
      message: friendly,
    });
  }
};

/**
 * GET /api/super-admin/overview
 */
const getPlatformOverview = async (req, res) => {
  try {
    const schools = await School.find().select("+customMongoUri").sort({ createdAt: -1 }).lean();
    const sharedSchools = schools.filter((s) => s.dbMode !== "dedicated");
    const dedicatedSchools = schools.filter((s) => s.dbMode === "dedicated" && s.customMongoUri);

    const sharedIds = sharedSchools.map((s) => s._id);

    const [
      sharedStudents,
      sharedTeachers,
      sharedUsers,
      sharedFeeStats,
    ] = await Promise.all([
      sharedIds.length ? Student.countDocuments({ school: { $in: sharedIds } }) : 0,
      sharedIds.length ? Teacher.countDocuments({ school: { $in: sharedIds } }) : 0,
      sharedIds.length ? User.countDocuments({ school: { $in: sharedIds } }) : 0,
      sharedIds.length
        ? FeePayment.aggregate([
            { $match: { status: "completed", school: { $in: sharedIds } } },
            { $group: { _id: null, totalCollected: { $sum: "$amountPaid" }, count: { $sum: 1 } } },
          ])
        : [],
    ]);

    let totalStudents = sharedStudents;
    let totalTeachers = sharedTeachers;
    let totalUsers = sharedUsers;
    let totalFeesCollected = sharedFeeStats[0]?.totalCollected || 0;
    let totalPaymentTransactions = sharedFeeStats[0]?.count || 0;

    if (dedicatedSchools.length > 0) {
      const dedMetrics = await Promise.all(
        dedicatedSchools.map((s) => getDedicatedSchoolMetrics(s))
      );
      dedMetrics.forEach((m) => {
        totalStudents += m.students;
        totalTeachers += m.teachers;
        totalUsers += m.users;
        totalFeesCollected += m.feesCollected;
        totalPaymentTransactions += m.paymentCount;
      });
    }

    const activeSchools = schools.filter((s) => s.isActive !== false).length;
    const suspendedSchools = schools.length - activeSchools;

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
        dedicatedDbSchools: dedicatedSchools.length,
        sharedDbSchools: sharedSchools.length,
        totalStudents,
        totalTeachers,
        totalUsers,
        totalFeesCollected,
        totalPaymentTransactions,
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
      School.find().select("+customMongoUri").sort({ createdAt: -1 }).lean(),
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

    const enrichedSchools = await Promise.all(
      schools.map(async (s) => {
        const sid = String(s._id);
        const formatted = formatSchoolForSuperAdmin(s);

        if (s.dbMode === "dedicated" && s.customMongoUri) {
          const dedStats = await getDedicatedSchoolMetrics(s);
          return {
            ...formatted,
            dbStatus: dedStats.dbStatus,
            dbLastError: dedStats.dbError,
            stats: {
              students: dedStats.students,
              teachers: dedStats.teachers,
              users: dedStats.users,
              feesCollected: dedStats.feesCollected,
            },
          };
        }

        return {
          ...formatted,
          stats: {
            students: studentMap[sid] || 0,
            teachers: teacherMap[sid] || 0,
            users: userMap[sid] || 0,
            feesCollected: feeMap[sid] || 0,
          },
        };
      })
    );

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

    const school = await School.findById(id).select("+customMongoUri").lean();
    if (!school) {
      return res.status(404).json({ success: false, message: "School not found" });
    }

    let studentsCount = 0;
    let teachersCount = 0;
    let users = [];
    let dbError = "";

    const queryDetails = async () => {
      const [sc, tc, uList] = await Promise.all([
        Student.countDocuments(),
        Teacher.countDocuments(),
        User.find({ school: id })
          .populate("role", "name")
          .select("name email username phone role isActive lastLogin createdAt")
          .sort({ createdAt: 1 })
          .limit(50)
          .lean(),
      ]);
      studentsCount = sc;
      teachersCount = tc;
      users = uList;
    };

    if (school.dbMode === "dedicated" && school.customMongoUri) {
      try {
        const conn = await getTenantConnection(
          school._id,
          decryptUri(school.customMongoUri)
        );
        await runWithTenant(conn, queryDetails);
      } catch (connErr) {
        dbError = connErr.message;
      }
    } else {
      const [sc, tc, uList] = await Promise.all([
        Student.countDocuments({ school: id }),
        Teacher.countDocuments({ school: id }),
        User.find({ school: id })
          .populate("role", "name")
          .select("name email username phone role isActive lastLogin createdAt")
          .sort({ createdAt: 1 })
          .limit(50)
          .lean(),
      ]);
      studentsCount = sc;
      teachersCount = tc;
      users = uList;
    }

    return res.status(200).json({
      success: true,
      data: {
        school: {
          ...formatSchoolForSuperAdmin(school),
          dbLastError: dbError || school.dbLastError || "",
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
 * Onboard a brand new school with optional Dedicated MongoDB Atlas URI + Chairman account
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
      dbMode,
      mongoUri,
      chairmanName,
      chairmanEmail,
      chairmanPassword,
      chairmanPhone,
    } = req.body || {};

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

    const targetDbMode = dbMode === "dedicated" ? "dedicated" : "shared";
    let encryptedUri = null;
    let clusterLabel = "";

    if (targetDbMode === "dedicated") {
      if (!mongoUri || !String(mongoUri).trim()) {
        return res.status(400).json({
          success: false,
          message: "MongoDB Connection URI is required when using Dedicated School Database mode",
        });
      }
      // Test connection live before provisioning
      await testMongoConnection(mongoUri);
      encryptedUri = encryptUri(mongoUri);
      clusterLabel = extractClusterHost(mongoUri);
    }

    if (chairmanEmail && chairmanPassword && String(chairmanPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Chairman password must be at least 6 characters",
      });
    }

    if (targetDbMode === "shared" && chairmanEmail) {
      const normChairEmail = String(chairmanEmail).trim().toLowerCase();
      if (await User.findOne({ email: normChairEmail })) {
        return res.status(409).json({
          success: false,
          message: `Chairman email '${normChairEmail}' is already registered`,
        });
      }
    }

    let initialFeatures = getDefaultSchoolFeatures(true);
    if (preset) {
      initialFeatures = getPresetFeatures(preset);
    }
    if (features && typeof features === "object") {
      initialFeatures = normalizeSchoolFeatures(features);
    }

    const school = await School.create({
      name: String(name).trim(),
      code: cleanCode,
      email: email ? String(email).trim().toLowerCase() : undefined,
      phone: phone ? String(phone).trim() : undefined,
      address: address ? String(address).trim() : undefined,
      website: website ? String(website).trim() : undefined,
      currentAcademicYear: currentAcademicYear || "2026-27",
      planName:
        planName ||
        (preset === "core"
          ? "Core Plan"
          : preset === "standard"
          ? "Standard Plan"
          : "Enterprise (All Features)"),
      maxStudents: Number(maxStudents) || 5000,
      notes: notes || "",
      features: initialFeatures,
      dbMode: targetDbMode,
      customMongoUri: encryptedUri,
      dbClusterLabel: clusterLabel,
      dbStatus: targetDbMode === "dedicated" ? "connected" : "default",
      dbLastCheckedAt: targetDbMode === "dedicated" ? new Date() : null,
      isActive: true,
    });

    let createdChairman = null;

    if (targetDbMode === "dedicated") {
      const tenantConn = await getTenantConnection(school._id, String(mongoUri).trim());
      await seedTenantDatabase(tenantConn, school);

      if (chairmanEmail && chairmanPassword) {
        createdChairman = await runWithTenant(tenantConn, async () => {
          const chairmanRole = await Role.findOne({ name: "chairman" });
          if (!chairmanRole) throw new Error("Chairman role not configured in tenant database");

          const normChairEmail = String(chairmanEmail).trim().toLowerCase();
          const u = await User.create({
            school: school._id,
            name: (chairmanName || `${school.name} Chairman`).trim(),
            email: normChairEmail,
            username: normChairEmail,
            phone: chairmanPhone || phone || undefined,
            password: await hashPassword(chairmanPassword),
            role: chairmanRole._id,
            isActive: true,
          });
          return u;
        });

        await syncAuthDirectory(
          [chairmanEmail, createdChairman.username, chairmanPhone],
          school._id,
          "chairman"
        );
      }
    } else {
      // Shared DB setup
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

      if (chairmanEmail && chairmanPassword) {
        const chairmanRole = await Role.findOne({ name: "chairman" });
        if (chairmanRole) {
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
      }
    }

    return res.status(201).json({
      success: true,
      message:
        targetDbMode === "dedicated"
          ? `School '${school.name}' provisioned on its dedicated MongoDB database (${clusterLabel})`
          : "School created and provisioned successfully",
      data: {
        school: formatSchoolForSuperAdmin(school.toObject()),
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
 * PUT /api/super-admin/schools/:id/database
 * Configure, test, and connect/switch a school's Dedicated MongoDB URI
 */
const updateSchoolDatabase = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      dbMode,
      mongoUri,
      initialAdminName,
      initialAdminEmail,
      initialAdminPassword,
      initialAdminRole,
    } = req.body || {};

    const school = await School.findById(id).select("+customMongoUri");
    if (!school) {
      return res.status(404).json({ success: false, message: "School not found" });
    }

    if (dbMode === "shared") {
      await closeTenantConnection(school._id);
      school.dbMode = "shared";
      school.dbStatus = "default";
      school.dbLastError = "";
      await school.save();

      return res.status(200).json({
        success: true,
        message: `'${school.name}' switched back to Platform Shared Database`,
        data: { school: formatSchoolForSuperAdmin(school.toObject()) },
      });
    }

    // Dedicated Mode
    const plainUriToUse =
      mongoUri && String(mongoUri).trim()
        ? String(mongoUri).trim()
        : decryptUri(school.customMongoUri);

    if (!plainUriToUse) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid MongoDB Connection URI",
      });
    }

    // 1. Live ping test
    const testResult = await testMongoConnection(plainUriToUse);

    // 2. Save encrypted URI on Master DB
    school.dbMode = "dedicated";
    school.customMongoUri = encryptUri(plainUriToUse);
    school.dbClusterLabel = extractClusterHost(plainUriToUse);
    school.dbStatus = "connected";
    school.dbLastCheckedAt = new Date();
    school.dbLastError = "";
    await school.save();

    // 3. Reconnect & seed Permissions, Roles, Academic Year in dedicated DB
    await closeTenantConnection(school._id);
    const tenantConn = await getTenantConnection(school._id, plainUriToUse);
    await seedTenantDatabase(tenantConn, school);

    // 4. Optionally create an initial school login account inside the newly connected DB
    let createdAccount = null;
    if (initialAdminEmail && initialAdminPassword) {
      if (String(initialAdminPassword).length < 6) {
        return res.status(400).json({
          success: false,
          message: "Initial account password must be at least 6 characters",
        });
      }
      const roleName = ["chairman", "principal", "admin", "accountant"].includes(
        initialAdminRole
      )
        ? initialAdminRole
        : "chairman";

      createdAccount = await runWithTenant(tenantConn, async () => {
        const roleDoc = await Role.findOne({ name: roleName });
        const cleanEmail = String(initialAdminEmail).trim().toLowerCase();
        let existing = await User.findOne({ email: cleanEmail });
        if (!existing) {
          existing = await User.create({
            school: school._id,
            name: (initialAdminName || `${school.name} ${roleName}`).trim(),
            email: cleanEmail,
            username: cleanEmail,
            password: await hashPassword(initialAdminPassword),
            role: roleDoc._id,
            isActive: true,
          });
        }
        return existing;
      });

      await syncAuthDirectory([initialAdminEmail], school._id, roleName);
    }

    return res.status(200).json({
      success: true,
      message: `Dedicated MongoDB connected (${testResult.databaseName}, ${testResult.latencyMs}ms) & initialized for '${school.name}'`,
      data: {
        school: formatSchoolForSuperAdmin(school.toObject()),
        testResult,
        createdAccount: createdAccount
          ? { id: createdAccount._id, email: createdAccount.email }
          : null,
      },
    });
  } catch (error) {
    console.error("Update School Database Error:", error);
    return res.status(400).json({
      success: false,
      message: error.message || "Failed to connect school database",
    });
  }
};

/**
 * PUT /api/super-admin/schools/:id
 */
const updateSchool = async (req, res) => {
  try {
    const { id } = req.params;
    const school = await School.findById(id).select("+customMongoUri");
    if (!school) {
      return res.status(404).json({ success: false, message: "School not found" });
    }

    const body = req.body || {};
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
      if (body[f] !== undefined) {
        school[f] = body[f];
      }
    });

    if (body.code) {
      const newCode = String(body.code).trim().toUpperCase();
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
        school: formatSchoolForSuperAdmin(school.toObject()),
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
 */
const updateSchoolFeatures = async (req, res) => {
  try {
    const { id } = req.params;
    const { features, preset, copyFromSchoolId, planName } = req.body || {};

    const school = await School.findById(id).select("+customMongoUri");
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
        school: formatSchoolForSuperAdmin(school.toObject()),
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
    const { newPassword } = req.body || {};

    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters",
      });
    }

    const school = await School.findById(id).select("+customMongoUri").lean();
    if (!school) {
      return res.status(404).json({ success: false, message: "School not found" });
    }

    const doReset = async () => {
      const user = await User.findOne({ _id: userId, school: id });
      if (!user) return null;
      user.password = await hashPassword(newPassword);
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      user.refreshTokenHash = null;
      await user.save();
      return user;
    };

    let updatedUser = null;
    if (school.dbMode === "dedicated" && school.customMongoUri) {
      const conn = await getTenantConnection(
        school._id,
        decryptUri(school.customMongoUri)
      );
      updatedUser = await runWithTenant(conn, doReset);
    } else {
      updatedUser = await doReset();
    }

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found in this school",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Password reset successfully for ${updatedUser.name} (${updatedUser.email})`,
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
 * Super Admin creates a school account (chairman, principal, admin, accountant) in Shared or Dedicated DB
 */
const createSchoolUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, username, phone, password, role: targetRoleName } =
      req.body || {};

    const school = await School.findById(id).select("+customMongoUri");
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

    const doCreate = async () => {
      const dupEmail = await User.findOne({ school: school._id, email: cleanEmail });
      if (dupEmail) {
        const err = new Error(`Email '${cleanEmail}' is already registered in this school`);
        err.statusCode = 409;
        throw err;
      }

      const roleDoc = await Role.findOne({ name: roleName });
      if (!roleDoc) {
        const err = new Error(`Role '${roleName}' is not configured`);
        err.statusCode = 500;
        throw err;
      }

      const created = await User.create({
        school: school._id,
        name: String(name).trim(),
        email: cleanEmail,
        username: cleanUsername,
        phone: phone ? String(phone).trim() : undefined,
        password: await hashPassword(password),
        role: roleDoc._id,
        isActive: true,
      });

      return created;
    };

    let user = null;
    if (school.dbMode === "dedicated" && school.customMongoUri) {
      const conn = await getTenantConnection(
        school._id,
        decryptUri(school.customMongoUri)
      );
      await seedTenantDatabase(conn, school);
      user = await runWithTenant(conn, doCreate);
      await syncAuthDirectory([cleanEmail, cleanUsername, phone], school._id, roleName);
    } else {
      user = await doCreate();
    }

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
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to create school account",
    });
  }
};

module.exports = {
  getFeatureCatalog,
  testDatabaseConnection,
  getPlatformOverview,
  getAllSchools,
  getSchoolById,
  createSchool,
  updateSchool,
  updateSchoolDatabase,
  toggleSchoolStatus,
  updateSchoolFeatures,
  toggleSingleSchoolFeature,
  resetSchoolUserPassword,
  createSchoolUser,
};
