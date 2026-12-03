const express = require("express");

const {
  createFeePayment,
  getFeePayments,
  getFeePaymentById,
  refundFeePayment,
} = require("../controllers/feePayment.controller");

const { protect } = require("../middleware/auth.middleware");

const {
  allowPermissions,
} = require("../middleware/permissionMiddleware");
const { requireFeature } = require("../middleware/featureMiddleware");

const router = express.Router();

router.post(
  "/",
  protect,
  requireFeature("fees", "feeCollection"),
  allowPermissions("feePayment:create"),
  createFeePayment
);

router.get(
  "/",
  protect,
  requireFeature("fees", "paymentHistory"),
  allowPermissions("feePayment:view"),
  getFeePayments
);

router.post(
  "/:id/refund",
  protect,
  requireFeature("fees", "paymentHistory"),
  allowPermissions("fee:refund"),
  refundFeePayment
);

router.delete(
  "/:id",
  protect,
  requireFeature("fees", "paymentHistory"),
  allowPermissions("fee:refund"),
  refundFeePayment
);

router.get(
  "/:id",
  protect,
  requireFeature("fees", "paymentHistory"),
  allowPermissions("feePayment:view"),
  getFeePaymentById
);

module.exports = router;