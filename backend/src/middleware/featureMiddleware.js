const { isFeatureEnabled, getFeatureDisplayName } = require("../config/features");

/**
 * Middleware to enforce Super Admin school-level feature & sub-feature toggles.
 * Super Admins bypass this gate.
 */
const requireFeature = (featureKey, subFeatureKey = null) => {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const roleName = req.user.role?.name || req.user.role;
    if (roleName === "super_admin") {
      return next();
    }

    const school = req.user.school;
    if (!school) {
      return res.status(403).json({
        success: false,
        message: "No school associated with this account",
      });
    }

    if (school.isActive === false) {
      return res.status(403).json({
        success: false,
        code: "SCHOOL_SUSPENDED",
        message: "Your school has been suspended by the Super Admin.",
      });
    }

    if (!isFeatureEnabled(school, featureKey, subFeatureKey)) {
      const displayName = getFeatureDisplayName(featureKey, subFeatureKey);
      return res.status(403).json({
        success: false,
        code: "FEATURE_DISABLED",
        feature: featureKey,
        subFeature: subFeatureKey,
        message: `The '${displayName}' feature is currently disabled for your school by the Super Admin.`,
      });
    }

    next();
  };
};

module.exports = { requireFeature };
