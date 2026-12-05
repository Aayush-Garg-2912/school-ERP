const express = require("express");
const {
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
  getSubscriptionsDashboard,
  recordSubscriptionPayment,
  updateSchoolSubscription,
  deleteSubscriptionPayment,
} = require("../controllers/superAdmin.controller");
const { protect } = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roleMiddleware");

const router = express.Router();

// Strictly locked to platform-wide Super Admin only
const superAdminOnly = [protect, allowRoles("super_admin")];

router.get("/feature-catalog", ...superAdminOnly, getFeatureCatalog);
router.post("/test-db", ...superAdminOnly, testDatabaseConnection);
router.get("/overview", ...superAdminOnly, getPlatformOverview);

router.get("/schools", ...superAdminOnly, getAllSchools);
router.post("/schools", ...superAdminOnly, createSchool);
router.get("/schools/:id", ...superAdminOnly, getSchoolById);
router.put("/schools/:id", ...superAdminOnly, updateSchool);
router.put("/schools/:id/database", ...superAdminOnly, updateSchoolDatabase);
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

// School Subscriptions & Billing Ledger
router.get("/subscriptions", ...superAdminOnly, getSubscriptionsDashboard);
router.post(
  "/subscriptions/payments",
  ...superAdminOnly,
  recordSubscriptionPayment
);
router.put(
  "/subscriptions/schools/:schoolId",
  ...superAdminOnly,
  updateSchoolSubscription
);
router.delete(
  "/subscriptions/payments/:paymentId",
  ...superAdminOnly,
  deleteSubscriptionPayment
);

module.exports = router;
