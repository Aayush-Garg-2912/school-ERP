const express = require("express");

const {
  createLeave,
  getLeaves,
  reviewLeave,
  cancelLeave,
} = require("../controllers/leave.controller");

const { protect } = require("../middleware/auth.middleware");

const {
  allowPermissions,
} = require("../middleware/permissionMiddleware");
const { requireFeature } = require("../middleware/featureMiddleware");

const router = express.Router();

router.post(
  "/",
  protect,
  requireFeature("leaves", "applyLeave"),
  allowPermissions("leave:create"),
  createLeave
);

router.get(
  "/",
  protect,
  requireFeature("leaves"),
  allowPermissions("leave:view"),
  getLeaves
);

router.patch(
  "/:id/review",
  protect,
  requireFeature("leaves", "approveLeave"),
  allowPermissions("leave:approve"),
  reviewLeave
);

router.patch(
  "/:id/cancel",
  protect,
  requireFeature("leaves", "applyLeave"),
  allowPermissions("leave:cancel"),
  cancelLeave
);

module.exports = router;