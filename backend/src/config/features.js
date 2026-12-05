/**
 * Centralized Feature & Sub-Feature Catalog for Multi-Tenant School ERP.
 * Super Admin can toggle any top-level feature OR individual sub-feature ON/OFF per school.
 */

const FEATURE_CATALOG = [
  {
    key: "academics",
    name: "Academic Management",
    description: "Core institutional academic sessions, classes, sections, subjects & timetable",
    category: "Core Academics",
    coreRecommended: true,
    subFeatures: [
      {
        key: "academicYears",
        name: "Academic Sessions",
        description: "Manage academic years, current session & archival terms",
      },
      {
        key: "classesSections",
        name: "Classes & Sections",
        description: "Configure grades, section divisions, room capacities & class teachers",
      },
      {
        key: "subjects",
        name: "Subjects & Curriculum",
        description: "Subject catalog, theory/practical types & class-subject mappings",
      },
      {
        key: "timetable",
        name: "Timetable Scheduler",
        description: "Period-wise weekly class & teacher schedules with clash prevention",
      },
    ],
  },
  {
    key: "students",
    name: "Student Lifecycle & Directory",
    description: "Student enrollment, directory management, promotions & portal credentials",
    category: "Core Academics",
    coreRecommended: true,
    subFeatures: [
      {
        key: "admissions",
        name: "New Admissions & Auto IDs",
        description: "Enroll new students with auto-generated admission & roll numbers",
      },
      {
        key: "promotions",
        name: "Session Promotions",
        description: "Promote students across academic sessions with fee structure rollover",
      },
      {
        key: "portalCredentials",
        name: "Auto Portal Credentials",
        description: "Automatic username/password generation for students & parents",
      },
    ],
  },
  {
    key: "teachers",
    name: "Teachers & Staff Management",
    description: "Faculty profiles, subject/class teacher allocations & non-teaching staff",
    category: "People & HR",
    coreRecommended: true,
    subFeatures: [
      {
        key: "teacherManagement",
        name: "Teachers & Faculty Directory",
        description: "Manage teaching staff profiles, qualifications & employee IDs",
      },
      {
        key: "teacherAssignments",
        name: "Class & Subject Allocations",
        description: "Assign teachers to subjects and designate section Class Teachers",
      },
      {
        key: "staffManagement",
        name: "Non-Teaching Staff & Accounts",
        description: "Manage accountants, clerks & administrative support staff",
      },
    ],
  },
  {
    key: "parents",
    name: "Parent Directory & Portal",
    description: "Parent profiles, student linking & multi-child guardian portal",
    category: "People & HR",
    coreRecommended: true,
    subFeatures: [
      {
        key: "parentDirectory",
        name: "Parent Records & Linking",
        description: "Create and link parent records with one or more children",
      },
      {
        key: "multiChildMonitor",
        name: "Multi-Child Parent Monitor",
        description: "Unified portal view for parents to track all linked children",
      },
    ],
  },
  {
    key: "attendance",
    name: "Attendance System",
    description: "Full-day classroom roll call, subject-wise period attendance & student/parent logs",
    category: "Core Academics",
    coreRecommended: true,
    subFeatures: [
      {
        key: "fullDayAttendance",
        name: "Full Day Attendance",
        description: "Daily Class-Teacher roll call attendance for the full school day",
      },
      {
        key: "subjectWiseAttendance",
        name: "Subject-Wise Attendance",
        description: "Period / subject-level roll call by subject teachers with subject-wise % analytics",
      },
      {
        key: "attendanceHistory",
        name: "Attendance History & Audit",
        description: "Date-wise & subject-wise attendance reports & executive oversight",
      },
      {
        key: "studentParentView",
        name: "Student & Parent Attendance View",
        description: "Self-attendance view for students & child attendance monitor for parents",
      },
    ],
  },
  {
    key: "fees",
    name: "Finance & Fee Management",
    description: "Fee structures, dynamic ledgers, concessions & receipt generation",
    category: "Finance & Billing",
    coreRecommended: true,
    subFeatures: [
      {
        key: "feeStructures",
        name: "Fee Structures & Concessions",
        description: "Configure tuition, annual, lab, extra fees & discount offers",
      },
      {
        key: "studentFeeLedger",
        name: "Student Fee Ledgers",
        description: "Track student payable, paid & outstanding fee balances",
      },
      {
        key: "feeCollection",
        name: "Counter Fee Collection",
        description: "Accept Cash, UPI, Card & Bank payments with receipt codes",
      },
      {
        key: "paymentHistory",
        name: "Payment Receipts & Refunds",
        description: "View payment transactions, printable receipts & process refunds",
      },
    ],
  },
  {
    key: "exams",
    name: "Examinations & Results",
    description: "Exam scheduling, marks entry & printable digital report cards",
    category: "Core Academics",
    coreRecommended: true,
    subFeatures: [
      {
        key: "examSchedule",
        name: "Exam Setup & Timetable",
        description: "Create term/unit exams and schedule subject papers",
      },
      {
        key: "marksEntry",
        name: "Marks Entry & Publishing",
        description: "Teacher marks entry desk and result publishing controls",
      },
      {
        key: "reportCards",
        name: "Digital Report Cards",
        description: "Downloadable/printable student transcripts & grade cards",
      },
    ],
  },
  {
    key: "transport",
    name: "Transport & Bus Services",
    description: "Bus fleet management, driver details, route stops & student allocations",
    category: "Logistics & Add-Ons",
    coreRecommended: false,
    subFeatures: [
      {
        key: "fleetManagement",
        name: "Fleet, Drivers & Route Stops",
        description: "Manage buses, drivers, timings, capacities & stop schedules",
      },
      {
        key: "studentBusAssignment",
        name: "Student Bus Allocation",
        description: "Assign/unassign school buses during admission or fleet desk",
      },
      {
        key: "selfServiceTransport",
        name: "Student & Parent Bus Portal",
        description: "Self-service bus number, pickup timing & driver contact display",
      },
    ],
  },
  {
    key: "leaves",
    name: "Leave Management",
    description: "Staff/student leave applications and executive approval workflow",
    category: "Operations",
    coreRecommended: false,
    subFeatures: [
      {
        key: "applyLeave",
        name: "Leave Applications",
        description: "Submit and cancel leave requests",
      },
      {
        key: "approveLeave",
        name: "Leave Approval Workflow",
        description: "Principal/Admin review and approve/reject petitions",
      },
    ],
  },
  {
    key: "notices",
    name: "Notice Board & Notifications",
    description: "School circular broadcasts & real-time in-app notification bell",
    category: "Communications",
    coreRecommended: true,
    subFeatures: [
      {
        key: "noticeBoard",
        name: "School Notice Board",
        description: "Create, pin, publish & view institutional announcements",
      },
      {
        key: "inAppNotifications",
        name: "In-App Notification Bell",
        description: "Real-time alert drawer for fees, exams & circulars",
      },
    ],
  },
  {
    key: "whatsapp",
    name: "WhatsApp Communication Hub",
    description: "Zero-cost WhatsApp engine for receipts, dues, birthdays & broadcasts",
    category: "Communications",
    coreRecommended: false,
    subFeatures: [
      {
        key: "birthdayEngine",
        name: "Automated Birthday Wishes",
        description: "Detect daily student/staff birthdays and send WhatsApp greetings",
      },
      {
        key: "feeReceiptsWhatsapp",
        name: "Instant WhatsApp Fee Receipts",
        description: "One-click wa.me fee payment slip dispatch from accounts desk",
      },
      {
        key: "dueReminders",
        name: "Bulk Fee Due Reminders",
        description: "Class-wise & individual fee balance reminder links",
      },
      {
        key: "customBroadcast",
        name: "Custom Audience Broadcasts",
        description: "Target entire classes, staff or parents with custom messages",
      },
    ],
  },
  {
    key: "reports",
    name: "Analytics & Reports",
    description: "Institutional executive KPIs, financial charts & operational summaries",
    category: "Intelligence & Automation",
    coreRecommended: true,
    subFeatures: [
      {
        key: "dashboardSummary",
        name: "Executive KPI Summary",
        description: "Top-level student, faculty, attendance & revenue KPIs",
      },
      {
        key: "detailedReports",
        name: "Detailed Analytics Views",
        description: "Class-wise collection, defaulter lists & attendance breakdowns",
      },
    ],
  },
  {
    key: "bulkImport",
    name: "Bulk Data Import Center",
    description: "In-browser Excel/CSV bulk importer with template downloads & validation",
    category: "Intelligence & Automation",
    coreRecommended: false,
    subFeatures: [
      {
        key: "importStudents",
        name: "Bulk Student Admissions Import",
        description: "Import students via Excel with auto-generated login slips",
      },
      {
        key: "importTeachers",
        name: "Bulk Teachers Import",
        description: "Import teachers & auto-provision faculty accounts",
      },
      {
        key: "importAcademics",
        name: "Bulk Classes, Sections & Subjects",
        description: "Import academic structure & subject catalogs from spreadsheets",
      },
      {
        key: "importTransport",
        name: "Bulk Transport Fleet Import",
        description: "Import bus vehicles, drivers & intermediate stops",
      },
    ],
  },
];

/**
 * Generates default feature flags (all enabled by default).
 */
const getDefaultSchoolFeatures = (enableAll = true) => {
  const result = {};
  for (const feat of FEATURE_CATALOG) {
    const subMap = {};
    for (const sub of feat.subFeatures || []) {
      subMap[sub.key] = enableAll ? true : Boolean(feat.coreRecommended);
    }
    result[feat.key] = {
      enabled: enableAll ? true : Boolean(feat.coreRecommended),
      subFeatures: subMap,
    };
  }
  return result;
};

/**
 * Preset generator for Super Admin quick plans
 */
const getPresetFeatures = (presetKey) => {
  if (presetKey === "all") {
    return getDefaultSchoolFeatures(true);
  }
  if (presetKey === "none") {
    const res = {};
    for (const feat of FEATURE_CATALOG) {
      const subMap = {};
      for (const sub of feat.subFeatures || []) {
        subMap[sub.key] = false;
      }
      res[feat.key] = { enabled: false, subFeatures: subMap };
    }
    return res;
  }
  if (presetKey === "core") {
    return getDefaultSchoolFeatures(false);
  }
  if (presetKey === "standard") {
    const base = getDefaultSchoolFeatures(true);
    base.whatsapp.enabled = false;
    base.bulkImport.enabled = false;
    base.transport.enabled = false;
    return base;
  }
  return getDefaultSchoolFeatures(true);
};

/**
 * Normalizes any partial or legacy school.features object against the full catalog.
 */
const normalizeSchoolFeatures = (rawFeatures) => {
  const defaults = getDefaultSchoolFeatures(true);
  if (!rawFeatures || typeof rawFeatures !== "object") {
    return defaults;
  }

  const plainRaw =
    rawFeatures instanceof Map
      ? Object.fromEntries(rawFeatures.entries())
      : rawFeatures;

  const normalized = {};
  for (const feat of FEATURE_CATALOG) {
    const incomingFeat = plainRaw[feat.key];
    const incomingSub =
      incomingFeat?.subFeatures instanceof Map
        ? Object.fromEntries(incomingFeat.subFeatures.entries())
        : incomingFeat?.subFeatures || {};

    const subMap = {};
    for (const sub of feat.subFeatures || []) {
      if (typeof incomingSub[sub.key] === "boolean") {
        subMap[sub.key] = incomingSub[sub.key];
      } else if (
        feat.key === "attendance" &&
        sub.key === "fullDayAttendance" &&
        typeof incomingSub.markAttendance === "boolean"
      ) {
        subMap[sub.key] = incomingSub.markAttendance;
      } else {
        subMap[sub.key] = defaults[feat.key].subFeatures[sub.key];
      }
    }

    normalized[feat.key] = {
      enabled:
        typeof incomingFeat?.enabled === "boolean"
          ? incomingFeat.enabled
          : defaults[feat.key].enabled,
      subFeatures: subMap,
    };
  }

  return normalized;
};

/**
 * Checks whether a feature (and optional sub-feature) is enabled for a school.
 */
const isFeatureEnabled = (school, featureKey, subFeatureKey = null) => {
  if (!school) return true;
  if (school.isActive === false) return false;

  const features = normalizeSchoolFeatures(school.features);
  const featConfig = features[featureKey];

  if (!featConfig) return true;
  if (!featConfig.enabled) return false;

  if (subFeatureKey) {
    if (
      featConfig.subFeatures &&
      Object.prototype.hasOwnProperty.call(featConfig.subFeatures, subFeatureKey)
    ) {
      return Boolean(featConfig.subFeatures[subFeatureKey]);
    }
  }

  return true;
};

const getFeatureDisplayName = (featureKey, subFeatureKey = null) => {
  const feat = FEATURE_CATALOG.find((f) => f.key === featureKey);
  if (!feat) return featureKey;
  if (!subFeatureKey) return feat.name;
  const sub = (feat.subFeatures || []).find((s) => s.key === subFeatureKey);
  return sub ? `${feat.name} → ${sub.name}` : feat.name;
};

module.exports = {
  FEATURE_CATALOG,
  getDefaultSchoolFeatures,
  getPresetFeatures,
  normalizeSchoolFeatures,
  isFeatureEnabled,
  getFeatureDisplayName,
};
