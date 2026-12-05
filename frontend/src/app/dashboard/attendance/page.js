"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spin, Result } from "antd";
import { useAuth } from "@/context/AuthContext";

export default function AttendanceRedirectPage() {
  const router = useRouter();
  const { user, loading, isFeatureEnabled } = useAuth();

  const canFullDay = isFeatureEnabled("attendance", "fullDayAttendance");
  const canSubjectWise = isFeatureEnabled("attendance", "subjectWiseAttendance");
  const canStudentParentView = isFeatureEnabled("attendance", "studentParentView");
  const isStudentOrParent = user?.role === "student" || user?.role === "parent";

  const hasAccess =
    isFeatureEnabled("attendance") &&
    (!isStudentOrParent || canStudentParentView) &&
    (canFullDay || canSubjectWise);

  useEffect(() => {
    if (loading || !hasAccess) return;
    if (canFullDay) {
      router.replace("/dashboard/attendance/daily");
    } else if (canSubjectWise) {
      router.replace("/dashboard/attendance/lectures");
    }
  }, [loading, hasAccess, canFullDay, canSubjectWise, router]);

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div style={{ padding: 24 }}>
        <Result
          status="403"
          title="Attendance Module Unavailable"
          subTitle="Attendance tracking is currently disabled for your account or school."
        />
      </div>
    );
  }

  return (
    <div style={{ textAlign: "center", padding: 80 }}>
      <Spin size="large" tip="Opening attendance..." />
    </div>
  );
}
