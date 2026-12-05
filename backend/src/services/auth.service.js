const crypto = require("crypto");
const { hashPassword, comparePassword } = require("../utils/password");
const User = require("../models/User");
const School = require("../models/School");
const Role = require("../models/Role");
const Student = require("../models/Student");
const Parent = require("../models/Parent");
const AuthDirectory = require("../models/AuthDirectory");
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} = require("../utils/jwt");
const { normalizeSchoolFeatures, getDefaultSchoolFeatures } = require("../config/features");
const ensureSuperAdmin = require("../utils/ensureSuperAdmin");
const { decryptUri } = require("../utils/cryptoUri");
const { getTenantConnection, runWithTenant } = require("../config/tenantManager");

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const issueTokens = async (user) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save({ validateBeforeSave: false });
  return { accessToken, refreshToken };
};

const formatSchoolMeta = (schoolDoc) => {
  if (!schoolDoc || typeof schoolDoc !== "object") return null;
  return {
    _id: schoolDoc._id,
    id: schoolDoc._id,
    name: schoolDoc.name,
    code: schoolDoc.code,
    isActive: schoolDoc.isActive !== false,
    planName: schoolDoc.planName || "Enterprise (All Features)",
    dbMode: schoolDoc.dbMode || "shared",
    features: normalizeSchoolFeatures(schoolDoc.features),
  };
};

const publicUser = (user, schoolOverride = null) => {
  const schoolData = schoolOverride
    ? formatSchoolMeta(schoolOverride)
    : formatSchoolMeta(user.school);

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    username: user.username,
    phone: user.phone,
    role: user.role?.name || user.role,
    school: schoolData,
    teacher: user.teacher,
    student: user.student,
    parent: user.parent,
  };
};

/**
 * Helper: Find user inside currently active DB connection (Master or Dedicated Tenant)
 */
const findUserInCurrentDb = async (cleanId, schoolIdFilter = null) => {
  const rawDigits = cleanId.replace(/[^0-9]/g, "");
  const schoolFilter = schoolIdFilter ? { school: schoolIdFilter } : {};

  // 1. User directly by email, username, or phone
  let user = await User.findOne({
    ...schoolFilter,
    $or: [
      { email: cleanId },
      { username: cleanId },
      ...(cleanId ? [{ phone: cleanId }] : []),
      ...(rawDigits.length >= 7 ? [{ phone: rawDigits }] : []),
    ],
  })
    .select("+password +refreshTokenHash")
    .populate("role", "name permissions");

  // 2. Match Student's admission number or phone
  if (!user) {
    const student = await Student.findOne({
      ...schoolFilter,
      $or: [
        { admissionNumber: cleanId.toUpperCase() },
        { phone: cleanId },
        ...(rawDigits.length >= 7 ? [{ phone: rawDigits }] : []),
      ],
    }).populate("user");

    if (student?.user) {
      const userDocId = student.user._id || student.user;
      user = await User.findById(userDocId)
        .select("+password +refreshTokenHash")
        .populate("role", "name permissions");
    }
  }

  // 3. Match Parent's parentId or phone
  if (!user) {
    const parent = await Parent.findOne({
      ...schoolFilter,
      $or: [
        { parentId: cleanId.toUpperCase() },
        { phone: cleanId },
        ...(rawDigits.length >= 7 ? [{ phone: rawDigits }] : []),
      ],
    }).populate("user");

    if (parent?.user) {
      const userDocId = parent.user._id || parent.user;
      user = await User.findById(userDocId)
        .select("+password +refreshTokenHash")
        .populate("role", "name permissions");
    }
  }

  return user;
};

/**
 * Syncs identifier -> schoolId in Master DB AuthDirectory (non-blocking)
 */
const syncAuthDirectory = async (identifiers, schoolId, roleName = "") => {
  try {
    const ops = [...new Set(identifiers.filter(Boolean).map((s) => String(s).trim().toLowerCase()))]
      .filter(Boolean)
      .map((identifier) => ({
        updateOne: {
          filter: { identifier, school: schoolId },
          update: { $set: { identifier, school: schoolId, roleName } },
          upsert: true,
        },
      }));
    if (ops.length > 0) {
      await AuthDirectory.bulkWrite(ops);
    }
  } catch {
    // Non-critical lookup index sync
  }
};

const registerChairman = async (data) => {
  const { name, email, password, schoolName, schoolCode, phone, address } = data;
  if (!name || !email || !password || !schoolName || !schoolCode) {
    throw new Error("Name, email, password, school name and school code are required");
  }
  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters");
  }
  const code = schoolCode.trim().toUpperCase();
  const normalizedEmail = email.trim().toLowerCase();

  if (await School.findOne({ code })) {
    throw new Error("School code already exists");
  }
  if (await User.findOne({ email: normalizedEmail })) {
    throw new Error("Email already registered");
  }
  const role = await Role.findOne({ name: "chairman" });
  if (!role) {
    throw new Error("Chairman role not found. Run npm run seed first");
  }

  const school = await School.create({
    name: schoolName.trim(),
    code,
    phone,
    address,
    features: getDefaultSchoolFeatures(true),
  });

  try {
    const chairman = await User.create({
      school: school._id,
      name: name.trim(),
      email: normalizedEmail,
      username: normalizedEmail,
      password: await hashPassword(password),
      role: role._id,
      phone,
    });
    const tokens = await issueTokens(chairman);
    return {
      ...tokens,
      school: formatSchoolMeta(school),
      chairman: {
        id: chairman._id,
        name: chairman.name,
        email: chairman.email,
        role: "chairman",
      },
    };
  } catch (e) {
    await School.findByIdAndDelete(school._id);
    throw e;
  }
};

/**
 * Helper to execute login inside a specific dedicated school DB connection
 */
const authenticateInDedicatedSchool = async (masterSchool, cleanId, password) => {
  const plainUri = decryptUri(masterSchool.customMongoUri);
  const tenantConn = await getTenantConnection(masterSchool._id, plainUri);

  return runWithTenant(tenantConn, async () => {
    const user = await findUserInCurrentDb(cleanId, masterSchool._id);
    if (!user) return null;

    const ok = await comparePassword(password, user.password);
    if (!ok) {
      throw new Error("Invalid username/email or password");
    }

    if (!user.isActive) {
      throw new Error("Your account has been deactivated");
    }

    user.lastLogin = new Date();
    const tokens = await issueTokens(user);

    // Sync lookup directory on Master DB
    syncAuthDirectory(
      [cleanId, user.email, user.username, user.phone],
      masterSchool._id,
      user.role?.name || ""
    );

    return { ...tokens, user: publicUser(user, masterSchool) };
  });
};

/**
 * Universal Login: Supports Email, Username, Phone Number, Admission Number, Parent ID
 * AND transparently supports both Shared DB schools and Dedicated-MongoDB schools!
 */
const loginUser = async (identifier, password, schoolCode = null) => {
  if (!identifier || !password) {
    throw new Error("Username/Email and password are required");
  }

  const cleanId = String(identifier).trim().toLowerCase();
  const cleanSchoolCode = schoolCode ? String(schoolCode).trim().toUpperCase() : null;

  // Ensure default super_admin exists if someone attempts to sign in as superadmin
  const defaultSuperEmail = (process.env.SUPER_ADMIN_EMAIL || "superadmin@erp.com").trim().toLowerCase();
  if (cleanId === defaultSuperEmail || cleanId === "superadmin") {
    await ensureSuperAdmin();
  }

  // Case 1: Explicit School Code supplied -> route straight to that school
  if (cleanSchoolCode) {
    const masterSchool = await School.findOne({ code: cleanSchoolCode })
      .select("+customMongoUri")
      .lean();

    if (!masterSchool) {
      throw new Error(`School with code '${cleanSchoolCode}' not found`);
    }
    if (masterSchool.isActive === false) {
      throw new Error("This school has been suspended by the Super Admin. Please contact support.");
    }

    if (masterSchool.dbMode === "dedicated" && masterSchool.customMongoUri) {
      const result = await authenticateInDedicatedSchool(masterSchool, cleanId, password);
      if (!result) {
        throw new Error("Invalid username/email or password");
      }
      return result;
    }

    // Shared DB lookup filtered by school
    const user = await findUserInCurrentDb(cleanId, masterSchool._id);
    if (!user || !(await comparePassword(password, user.password))) {
      throw new Error("Invalid username/email or password");
    }
    if (!user.isActive) {
      throw new Error("Your account has been deactivated");
    }
    user.lastLogin = new Date();
    const tokens = await issueTokens(user);
    return { ...tokens, user: publicUser(user, masterSchool) };
  }

  // Case 2: No School Code supplied -> first check Master DB (Super Admin + Shared DB schools)
  let user = await findUserInCurrentDb(cleanId);
  if (user) {
    if (!(await comparePassword(password, user.password))) {
      throw new Error("Invalid username/email or password");
    }
    if (!user.isActive) {
      throw new Error("Your account has been deactivated");
    }

    const roleName = user.role?.name || user.role;
    let masterSchool = null;
    if (roleName !== "super_admin" && user.school) {
      masterSchool = await School.findById(user.school?._id || user.school).lean();
      if (masterSchool && masterSchool.isActive === false) {
        throw new Error("This school has been suspended by the Super Admin. Please contact support.");
      }
    }

    user.lastLogin = new Date();
    const tokens = await issueTokens(user);
    return { ...tokens, user: publicUser(user, masterSchool) };
  }

  // Case 3: Check AuthDirectory for Dedicated DB schools
  const dirMatches = await AuthDirectory.find({ identifier: cleanId }).lean();
  const checkedSchoolIds = new Set();

  for (const dirEntry of dirMatches) {
    const sid = String(dirEntry.school);
    checkedSchoolIds.add(sid);
    const masterSchool = await School.findById(sid).select("+customMongoUri").lean();
    if (!masterSchool || masterSchool.dbMode !== "dedicated" || !masterSchool.customMongoUri) {
      continue;
    }
    if (masterSchool.isActive === false) {
      throw new Error("This school has been suspended by the Super Admin. Please contact support.");
    }
    const res = await authenticateInDedicatedSchool(masterSchool, cleanId, password);
    if (res) return res;
  }

  // Case 4: Fallback check across active Dedicated DB schools (for newly imported students/parents)
  const dedicatedSchools = await School.find({
    dbMode: "dedicated",
    customMongoUri: { $ne: null },
  })
    .select("+customMongoUri")
    .lean();

  for (const sch of dedicatedSchools) {
    if (checkedSchoolIds.has(String(sch._id))) continue;
    try {
      const res = await authenticateInDedicatedSchool(sch, cleanId, password);
      if (res) {
        if (sch.isActive === false) {
          throw new Error("This school has been suspended by the Super Admin. Please contact support.");
        }
        return res;
      }
    } catch (err) {
      if (
        err.message === "Invalid username/email or password" ||
        err.message === "Your account has been deactivated" ||
        err.message.includes("suspended")
      ) {
        throw err;
      }
      // Ignore unreachable DB errors while scanning other schools
    }
  }

  throw new Error("Invalid username/email or password");
};

/**
 * Change Password for any authenticated role (runs inside active tenant context if set by protect)
 */
const changePassword = async (userId, currentPassword, newPassword) => {
  if (!newPassword || String(newPassword).length < 6) {
    throw new Error("New password must be at least 6 characters long");
  }

  const user = await User.findById(userId).select("+password");
  if (!user) {
    throw new Error("User account not found");
  }

  const isMatch = await comparePassword(currentPassword, user.password);
  if (!isMatch) {
    throw new Error("Current password is incorrect");
  }

  user.password = await hashPassword(newPassword);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.refreshTokenHash = null;
  await user.save();

  return {
    success: true,
    message: "Password changed successfully",
  };
};

const refreshUser = async (token) => {
  if (!token) throw new Error("Refresh token is required");
  const decoded = verifyRefreshToken(token);

  let masterSchool = null;
  let tenantConn = null;

  if (decoded.schoolId) {
    masterSchool = await School.findById(decoded.schoolId)
      .select("+customMongoUri")
      .lean();
    if (!masterSchool) throw new Error("Associated school not found");
    if (masterSchool.isActive === false) {
      throw new Error("This school has been suspended by the Super Admin.");
    }
    if (masterSchool.dbMode === "dedicated" && masterSchool.customMongoUri) {
      const plainUri = decryptUri(masterSchool.customMongoUri);
      tenantConn = await getTenantConnection(masterSchool._id, plainUri);
    }
  }

  const doRefresh = async () => {
    const user = await User.findById(decoded.userId)
      .select("+refreshTokenHash")
      .populate("role", "name permissions");

    if (
      !user ||
      !user.isActive ||
      user.tokenVersion !== (decoded.tokenVersion || 0) ||
      user.refreshTokenHash !== hashToken(token)
    ) {
      throw new Error("Invalid refresh token");
    }

    if (!masterSchool && user.school) {
      masterSchool = await School.findById(user.school?._id || user.school).lean();
    }

    return { ...(await issueTokens(user)), user: publicUser(user, masterSchool) };
  };

  if (tenantConn) {
    return runWithTenant(tenantConn, doRefresh);
  }
  return doRefresh();
};

const logoutUser = async (id) =>
  User.findByIdAndUpdate(id, {
    $set: { refreshTokenHash: null },
    $inc: { tokenVersion: 1 },
  });

module.exports = {
  registerChairman,
  loginUser,
  changePassword,
  refreshUser,
  logoutUser,
  syncAuthDirectory,
};
