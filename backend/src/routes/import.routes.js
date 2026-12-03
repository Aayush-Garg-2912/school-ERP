const express = require("express");
const {
  importStudents,
  importTeachers,
  importClassesAndSections,
  importSubjects,
  importTransport,
} = require("../controllers/import.controller");
const { protect } = require("../middleware/auth.middleware");
const { allowRoles } = require("../middleware/roleMiddleware");
const { requireFeature } = require("../middleware/featureMiddleware");

const router = express.Router();

// Bulk data import is exclusively restricted to executive administration (Chairman, Principal, Admin)
const importAccess = [protect, allowRoles("chairman", "principal", "admin", "super_admin")];

router.post("/students", ...importAccess, requireFeature("bulkImport", "importStudents"), importStudents);
router.post("/teachers", ...importAccess, requireFeature("bulkImport", "importTeachers"), importTeachers);
router.post("/classes-sections", ...importAccess, requireFeature("bulkImport", "importAcademics"), importClassesAndSections);
router.post("/subjects", ...importAccess, requireFeature("bulkImport", "importAcademics"), importSubjects);
router.post("/transport", ...importAccess, requireFeature("bulkImport", "importTransport"), importTransport);

module.exports = router;
