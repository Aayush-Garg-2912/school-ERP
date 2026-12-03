const express = require("express");

const {
  createStudentFee,
  getStudentFees,
  getStudentFeeById,
  updateStudentFee,
  deleteStudentFee,
  sendSingleFeeReminder,
} = require("../controllers/studentFee.controller");

const { protect } = require("../middleware/auth.middleware");

const {
  allowPermissions,
} = require("../middleware/permissionMiddleware");
const { requireFeature } = require("../middleware/featureMiddleware");

const router = express.Router();

router.post(
  "/",
  protect,
  requireFeature("fees", "studentFeeLedger"),
  allowPermissions("studentFee:create"),
  createStudentFee
);

router.get(
  "/",
  protect,
  requireFeature("fees", "studentFeeLedger"),
  allowPermissions("studentFee:view"),
  getStudentFees
);

router.get(
  "/:id",
  protect,
  requireFeature("fees", "studentFeeLedger"),
  allowPermissions("studentFee:view"),
  getStudentFeeById
);

router.put(
  "/:id",
  protect,
  requireFeature("fees", "studentFeeLedger"),
  allowPermissions("studentFee:update"),
  updateStudentFee
);

router.delete(
  "/:id",
  protect,
  requireFeature("fees", "studentFeeLedger"),
  allowPermissions("studentFee:delete"),
  deleteStudentFee
);

router.post(
  "/:id/remind",
  protect,
  requireFeature("fees"),
  requireFeature("whatsapp", "dueReminders"),
  allowPermissions("whatsapp:send", "studentFee:view", "fee:view"),
  sendSingleFeeReminder
);

module.exports = router;
