const express = require("express");

const {
  markAttendance,
  getAttendance,
  updateAttendance,
  deleteAttendance,
  getMyChildAttendance,
  getSubjectAttendanceContext,
  markSubjectAttendance,
  getSubjectAttendance,
  getMyChildSubjectAttendance,
} = require("../controllers/attendance.controller");

const { protect } = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roleMiddleware");
const { allowPermissions } = require("../middleware/permissionMiddleware");
const { requireFeature } = require("../middleware/featureMiddleware");

const router = express.Router();

// ==========================================
// 1. SUBJECT-WISE ATTENDANCE ROUTES (Must precede /:id)
// ==========================================
router.get(
  "/subject/context",
  protect,
  requireFeature("attendance", "subjectWiseAttendance"),
  allowPermissions("attendance:view"),
  getSubjectAttendanceContext
);

router.get(
  "/subject/my-child/:studentId",
  protect,
  requireFeature("attendance", "studentParentView"),
  requireFeature("attendance", "subjectWiseAttendance"),
  getMyChildSubjectAttendance
);

router.get(
  "/subject",
  protect,
  requireFeature("attendance", "subjectWiseAttendance"),
  allowPermissions("attendance:view"),
  getSubjectAttendance
);

router.post(
  "/subject",
  protect,
  requireFeature("attendance", "subjectWiseAttendance"),
  allowRoles("teacher"),
  allowPermissions("attendance:create"),
  markSubjectAttendance
);

// ==========================================
// 2. FULL DAY ATTENDANCE ROUTES
// ==========================================
// Only designated Class Teacher can submit full-day attendance
router.post(
  "/",
  protect,
  requireFeature("attendance", "fullDayAttendance"),
  allowRoles("teacher"),
  allowPermissions("attendance:create"),
  markAttendance
);

router.get(
  "/",
  protect,
  requireFeature("attendance", "fullDayAttendance"),
  allowPermissions("attendance:view"),
  getAttendance
);

router.get(
  "/my-child/:studentId",
  protect,
  requireFeature("attendance", "studentParentView"),
  requireFeature("attendance", "fullDayAttendance"),
  getMyChildAttendance
);

router.put(
  "/:id",
  protect,
  requireFeature("attendance", "fullDayAttendance"),
  allowRoles("teacher"),
  allowPermissions("attendance:update"),
  updateAttendance
);

router.delete(
  "/:id",
  protect,
  requireFeature("attendance", "fullDayAttendance"),
  allowRoles("teacher"),
  allowPermissions("attendance:delete"),
  deleteAttendance
);

module.exports = router;
