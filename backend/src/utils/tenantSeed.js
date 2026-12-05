const Permission = require("../models/Permission");
const Role = require("../models/Role");
const AcademicYear = require("../models/AcademicYear");
const seedPermissions = require("../seeds/permissions.seed");
const seedRoles = require("../seeds/roles.seed");
const { runWithTenant } = require("../config/tenantManager");

/**
 * Ensures all 26 tenant models are loaded into TENANT_SCHEMA_REGISTRY
 * so they register automatically on any new tenant connection.
 */
const ensureAllTenantModelsLoaded = () => {
  require("../models/AcademicYear");
  require("../models/Attendance");
  require("../models/SubjectAttendance");
  require("../models/Class");
  require("../models/ClassSubject");
  require("../models/Exam");
  require("../models/ExamSubject");
  require("../models/FeePayment");
  require("../models/FeeStructure");
  require("../models/Leave");
  require("../models/Notice");
  require("../models/Notification");
  require("../models/Parent");
  require("../models/ParentStudent");
  require("../models/Permission");
  require("../models/Role");
  require("../models/Section");
  require("../models/Student");
  require("../models/StudentFee");
  require("../models/StudentResult");
  require("../models/Subject");
  require("../models/Teacher");
  require("../models/TeacherAssignment");
  require("../models/Timetable");
  require("../models/TransportVehicle");
  require("../models/User");
  require("../models/WhatsAppMessage");
};

/**
 * Initializes a freshly connected dedicated school MongoDB database with
 * core Permissions, Roles, and an initial Active Academic Year.
 */
const seedTenantDatabase = async (tenantConn, schoolDoc) => {
  ensureAllTenantModelsLoaded();

  await runWithTenant(tenantConn, async () => {
    const existingRolesCount = await Role.countDocuments();
    const existingPermsCount = await Permission.countDocuments();

    if (existingPermsCount < 50) {
      await seedPermissions();
    }
    if (existingRolesCount < 7) {
      await seedRoles();
    }

    if (schoolDoc && schoolDoc._id) {
      const existingYear = await AcademicYear.findOne({ school: schoolDoc._id });
      if (!existingYear) {
        await AcademicYear.create({
          school: schoolDoc._id,
          name: schoolDoc.currentAcademicYear || "2026-27",
          startDate: new Date("2026-04-01"),
          endDate: new Date("2027-03-31"),
          isCurrent: true,
          isActive: true,
        });
      }
    }
  });
};

module.exports = {
  ensureAllTenantModelsLoaded,
  seedTenantDatabase,
};
