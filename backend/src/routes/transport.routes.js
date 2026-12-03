const express = require("express");
const {
  getVehicles,
  createVehicle,
  getVehicleById,
  updateVehicle,
  deleteVehicle,
  getTransportStudents,
  assignStudentTransport,
  getMyTransport,
} = require("../controllers/transport.controller");
const { protect } = require("../middleware/auth.middleware");
const { allowPermissions } = require("../middleware/permissionMiddleware");
const { requireFeature } = require("../middleware/featureMiddleware");

const router = express.Router();

// Self-service endpoint for students and parents (no special permission required beyond being logged in)
router.get("/my-transport", protect, requireFeature("transport", "selfServiceTransport"), getMyTransport);

// Fleet management & passenger routes
router.get("/vehicles", protect, requireFeature("transport"), allowPermissions("transport:view"), getVehicles);
router.post("/vehicles", protect, requireFeature("transport", "fleetManagement"), allowPermissions("transport:create"), createVehicle);
router.get("/vehicles/:id", protect, requireFeature("transport", "fleetManagement"), allowPermissions("transport:view"), getVehicleById);
router.put("/vehicles/:id", protect, requireFeature("transport", "fleetManagement"), allowPermissions("transport:update"), updateVehicle);
router.delete("/vehicles/:id", protect, requireFeature("transport", "fleetManagement"), allowPermissions("transport:delete"), deleteVehicle);

// Students enrolled in transport
router.get("/students", protect, requireFeature("transport"), allowPermissions("transport:view"), getTransportStudents);

// Assign / unassign bus for a student
router.post("/assign", protect, requireFeature("transport", "studentBusAssignment"), allowPermissions("transport:update"), assignStudentTransport);

module.exports = router;
