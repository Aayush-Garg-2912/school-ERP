const express = require("express");

const {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
  promoteStudents,
  getNextAdmissionNumber,
  getNextRollNumber,
} = require("../controllers/student.controller");

const { protect } = require("../middleware/auth.middleware");

const {
  allowPermissions,
} = require("../middleware/permissionMiddleware");
const { requireFeature } = require("../middleware/featureMiddleware");

const router = express.Router();

router.post(
  "/",
  protect,
  requireFeature("students", "admissions"),
  allowPermissions("student:create"),
  createStudent
);

router.post(
  "/promote",
  protect,
  requireFeature("students", "promotions"),
  allowPermissions("student:update"),
  promoteStudents
);

router.get(
  "/",
  protect,
  requireFeature("students"),
  allowPermissions("student:view"),
  getStudents
);

router.get(
  "/next-admission-number",
  protect,
  requireFeature("students", "admissions"),
  allowPermissions("student:view"),
  getNextAdmissionNumber
);

router.get(
  "/next-roll-number",
  protect,
  requireFeature("students", "admissions"),
  allowPermissions("student:view"),
  getNextRollNumber
);

router.get(
  "/:id",
  protect,
  requireFeature("students"),
  allowPermissions("student:view"),
  getStudentById
);

router.put(
  "/:id",
  protect,
  requireFeature("students"),
  allowPermissions("student:update"),
  updateStudent
);

router.delete(
  "/:id",
  protect,
  requireFeature("students"),
  allowPermissions("student:delete"),
  deleteStudent
);

module.exports = router;
