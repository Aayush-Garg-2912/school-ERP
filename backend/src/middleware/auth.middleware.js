const { verifyAccessToken } = require("../utils/jwt");
const User = require("../models/User");
const School = require("../models/School");
const { normalizeSchoolFeatures } = require("../config/features");
const { decryptUri } = require("../utils/cryptoUri");
const { getTenantConnection, runWithTenant } = require("../config/tenantManager");

const buildSchoolSummary = (masterSchool) => ({
  _id: masterSchool._id,
  id: masterSchool._id,
  name: masterSchool.name,
  code: masterSchool.code,
  isActive: masterSchool.isActive !== false,
  planName: masterSchool.planName || "Enterprise (All Features)",
  dbMode: masterSchool.dbMode || "shared",
  features: normalizeSchoolFeatures(masterSchool.features),
});

const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const token = header.substring(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Access token is required",
      });
    }

    // 1. Verify JWT
    let decoded;

    try {
      decoded = verifyAccessToken(token);
    } catch (error) {
      console.error("JWT verification error:", error.message);

      return res.status(401).json({
        success: false,
        message:
          error.name === "TokenExpiredError"
            ? "Access token expired"
            : "Invalid access token",
      });
    }

    // 2. If token carries a schoolId, inspect Master School record for status & DB mode
    let schoolSummary = null;
    let tenantConn = null;

    if (decoded.schoolId) {
      const masterSchool = await School.findById(decoded.schoolId)
        .select("+customMongoUri")
        .lean();

      if (!masterSchool) {
        return res.status(401).json({
          success: false,
          message: "Associated school not found",
        });
      }

      if (masterSchool.isActive === false) {
        return res.status(403).json({
          success: false,
          code: "SCHOOL_SUSPENDED",
          message: "Your school account has been suspended by the Super Admin.",
        });
      }

      schoolSummary = buildSchoolSummary(masterSchool);

      if (masterSchool.dbMode === "dedicated" && masterSchool.customMongoUri) {
        try {
          const plainUri = decryptUri(masterSchool.customMongoUri);
          tenantConn = await getTenantConnection(masterSchool._id, plainUri);
        } catch (connErr) {
          console.error("Dedicated DB connection failed:", connErr.message);
          return res.status(503).json({
            success: false,
            code: "TENANT_DB_UNAVAILABLE",
            message:
              "Unable to connect to your school's dedicated MongoDB database. Please contact Super Admin.",
          });
        }
      }
    }

    const loadUserAndProceed = async () => {
      const user = await User.findById(decoded.userId)
        .populate({
          path: "role",
          select: "name permissions",
          populate: {
            path: "permissions",
            select: "name module action",
          },
        })
        .populate("teacher")
        .populate("student")
        .populate("parent");

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "User not found",
        });
      }

      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: "Account is inactive",
        });
      }

      const roleName = user.role?.name || user.role;

      if (roleName !== "super_admin") {
        if (!schoolSummary && user.school) {
          const fallbackSchool = await School.findById(user.school).lean();
          if (fallbackSchool) {
            if (fallbackSchool.isActive === false) {
              return res.status(403).json({
                success: false,
                code: "SCHOOL_SUSPENDED",
                message:
                  "Your school account has been suspended by the Super Admin.",
              });
            }
            schoolSummary = buildSchoolSummary(fallbackSchool);
          }
        }

        if (
          decoded.schoolId &&
          user.school &&
          String(decoded.schoolId) !== String(user.school?._id || user.school)
        ) {
          return res.status(401).json({
            success: false,
            message: "Invalid token context",
          });
        }
      }

      const userObj = user.toObject ? user.toObject() : { ...user };
      userObj.school = roleName === "super_admin" ? null : schoolSummary;

      req.user = userObj;
      req.auth = {
        userId: decoded.userId,
        schoolId: decoded.schoolId,
        roleId: decoded.roleId,
      };
      req.tenantConn = tenantConn;

      return next();
    };

    if (tenantConn) {
      return runWithTenant(tenantConn, loadUserAndProceed);
    }

    return loadUserAndProceed();
  } catch (e) {
    console.error("AUTH ERROR:", e);

    return res.status(500).json({
      success: false,
      message: "Authentication processing failed",
    });
  }
};

module.exports = { protect };
