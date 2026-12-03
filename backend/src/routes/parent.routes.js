const express = require("express");

const {
  createParent,
  getParents,
  getParentById,
  updateParent,
  deleteParent,
    getMyChildren,
      getMyChildById,
      getMyChildFees,
} = require("../controllers/parent.controller");

const { protect } = require("../middleware/auth.middleware");

const {
  allowPermissions,
} = require("../middleware/permissionMiddleware");
const { requireFeature } = require("../middleware/featureMiddleware");

const router = express.Router();

router.post(
  "/",
  protect,
  requireFeature("parents", "parentDirectory"),
  allowPermissions("parent:create"),
  createParent
);

router.get(
  "/",
  protect,
  requireFeature("parents", "parentDirectory"),
  allowPermissions("parent:view"),
  getParents
);

router.get(
  "/me/children",
  protect,
  requireFeature("parents", "multiChildMonitor"),
  getMyChildren
);
router.get(
  "/me/children/:studentId",
  protect,
  requireFeature("parents", "multiChildMonitor"),
  getMyChildById
);

router.get(
  "/me/children/:studentId/fees",
  protect,
  requireFeature("parents", "multiChildMonitor"),
  requireFeature("fees"),
  getMyChildFees
);

router.get(
  "/:id",
  protect,
  requireFeature("parents", "parentDirectory"),
  allowPermissions("parent:view"),
  getParentById
);

router.put(
  "/:id",
  protect,
  requireFeature("parents", "parentDirectory"),
  allowPermissions("parent:update"),
  updateParent
);

router.delete(
  "/:id",
  protect,
  requireFeature("parents", "parentDirectory"),
  allowPermissions("parent:delete"),
  deleteParent
);

module.exports = router;