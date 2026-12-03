const express = require("express");
const {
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
} = require("../controllers/superAdmin.controller");
const { protect } = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roleMiddleware");

const router = express.Router();

// Strictly locked to platform-wide Super Admin only
const superAdminOnly = [protect, allowRoles("super_admin")];

router.get("/feature-catalog", ...superAdminOnly, getFeatureCatalog);
router.get("/overview", ...superAdminOnly, getPlatformOverview);

router.get("/schools", ...superAdminOnly, getAllSchools);
router.post("/schools", ...superAdminOnly, createSchool);
router.get("/schools/:id", ...superAdminOnly, getSchoolById);
router.put("/schools/:id", ...superAdminOnly, updateSchool);
router.patch("/schools/:id/status", ...superAdminOnly, toggleSchoolStatus);

router.put("/schools/:id/features", ...superAdminOnly, updateSchoolFeatures);
router.patch(
  "/schools/:id/features/toggle",
  ...superAdminOnly,
  toggleSingleSchoolFeature
);

router.post(
  "/schools/:id/users",
  ...superAdminOnly,
  createSchoolUser
);

router.post(
  "/schools/:id/users/:userId/reset-password",
  ...superAdminOnly,
  resetSchoolUserPassword
);

module.exports = router;
