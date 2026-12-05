/**
 * Client-side Feature & Route Mapping for School ERP Multi-Tenant Feature Control.
 * Mirrors backend/src/config/features.js
 */

export const PATH_FEATURE_MAP = {
  "/dashboard/academic-years": { feature: "academics", subFeature: "academicYears" },
  "/dashboard/classes": { feature: "academics", subFeature: "classesSections" },
  "/dashboard/subjects": { feature: "academics", subFeature: "subjects" },
  "/dashboard/timetable": { feature: "academics", subFeature: "timetable" },
  "/dashboard/students": { feature: "students" },
  "/dashboard/teachers": { feature: "teachers", subFeature: "teacherManagement" },
  "/dashboard/staff": { feature: "teachers", subFeature: "staffManagement" },
  "/dashboard/parents": { feature: "parents", subFeature: "parentDirectory" },
  "/dashboard/my-children": { feature: "parents", subFeature: "multiChildMonitor" },
  "/dashboard/attendance/daily": { feature: "attendance", subFeature: "fullDayAttendance" },
  "/dashboard/attendance/lectures": { feature: "attendance", subFeature: "subjectWiseAttendance" },
  "/dashboard/attendance": { feature: "attendance" },
  "/dashboard/exams": { feature: "exams", subFeature: "examSchedule" },
  "/dashboard/results": { feature: "exams" },
  "/dashboard/fees": { feature: "fees" },
  "/dashboard/fees/payments": { feature: "fees", subFeature: "paymentHistory" },
  "/dashboard/transport": { feature: "transport" },
  "/dashboard/leaves": { feature: "leaves" },
  "/dashboard/notices": { feature: "notices", subFeature: "noticeBoard" },
  "/dashboard/whatsapp": { feature: "whatsapp" },
  "/dashboard/reports": { feature: "reports" },
  "/dashboard/import": { feature: "bulkImport" },
};

export function checkFeatureEnabled(user, featureKey, subFeatureKey = null) {
  if (!user) return false;
  if (user.role === "super_admin") return true;

  const features = user.school?.features;
  // Backward compatibility if school.features has not loaded yet
  if (!features || typeof features !== "object") return true;

  const feat = features[featureKey];
  if (!feat) return true;
  if (feat.enabled === false) return false;

  if (subFeatureKey && feat.subFeatures) {
    if (Object.prototype.hasOwnProperty.call(feat.subFeatures, subFeatureKey)) {
      return Boolean(feat.subFeatures[subFeatureKey]);
    }
    // Backward compatibility fallback for legacy markAttendance -> fullDayAttendance
    if (
      featureKey === "attendance" &&
      subFeatureKey === "fullDayAttendance" &&
      Object.prototype.hasOwnProperty.call(feat.subFeatures, "markAttendance")
    ) {
      return Boolean(feat.subFeatures.markAttendance);
    }
  }

  return true;
}

export function getRequiredFeatureForPath(pathname) {
  if (!pathname) return null;
  if (PATH_FEATURE_MAP[pathname]) return PATH_FEATURE_MAP[pathname];

  // Check prefix match for nested routes
  const matchedKey = Object.keys(PATH_FEATURE_MAP)
    .sort((a, b) => b.length - a.length)
    .find((key) => pathname.startsWith(key));

  return matchedKey ? PATH_FEATURE_MAP[matchedKey] : null;
}
