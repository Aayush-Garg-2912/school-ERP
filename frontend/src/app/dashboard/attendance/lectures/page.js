"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Card,
  Tabs,
  Table,
  Button,
  Tag,
  Space,
  DatePicker,
  Select,
  Radio,
  Input,
  Row,
  Col,
  Statistic,
  Typography,
  Alert,
  message,
  Progress,
  Avatar,
  Spin,
  Tooltip,
  Result,
  Empty,
} from "antd";
import {
  BookOutlined,
  CalendarOutlined,
  HistoryOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  SaveOutlined,
  UserOutlined,
  BarChartOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const { Title, Text } = Typography;
const { Option } = Select;

const STATUS_TAG_MAP = {
  present: (
    <Tag color="success" icon={<CheckCircleOutlined />}>
      Present
    </Tag>
  ),
  absent: (
    <Tag color="error" icon={<CloseCircleOutlined />}>
      Absent
    </Tag>
  ),
  late: (
    <Tag color="warning" icon={<ClockCircleOutlined />}>
      Late Arrival
    </Tag>
  ),
  leave: <Tag color="processing">Authorized Leave</Tag>,
};

const PERIOD_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8];

const formatInstructorName = (m) => {
  if (!m) return "-";
  if (m.name) return m.name;
  const fullName = [m.firstName, m.lastName].filter(Boolean).join(" ");
  return fullName || m.employeeId || "-";
};

// ==========================================
// 1. STUDENT LECTURE & SUBJECT ATTENDANCE VIEW
// ==========================================
function StudentLectureAttendanceView({ user }) {
  const { isFeatureEnabled } = useAuth();
  const canViewPortal = isFeatureEnabled("attendance", "studentParentView");
  const canSubjectWise = isFeatureEnabled("attendance", "subjectWiseAttendance");
  const canAnalytics = isFeatureEnabled("attendance", "reportsAnalytics");

  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState([]);
  const [subjectSummary, setSubjectSummary] = useState([]);
  const [studentProfile, setStudentProfile] = useState(null);
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState(null);

  const fetchStudentLectures = useCallback(async () => {
    setLoading(true);
    try {
      const promises = [
        canSubjectWise
          ? api.get("/attendance/subject").catch(() => ({ data: { success: false } }))
          : Promise.resolve({ data: { success: false } }),
        user?.student
          ? api
              .get(
                `/students/${
                  typeof user.student === "object" ? user.student._id : user.student
                }`
              )
              .catch(() => ({ data: { success: false } }))
          : Promise.resolve({ data: { success: false } }),
      ];

      const [attRes, stuRes] = await Promise.all(promises);
      if (attRes.data?.success) {
        setRecords(attRes.data.data?.attendance || []);
        setSubjectSummary(attRes.data.data?.subjectSummary || []);
      }
      if (stuRes.data?.success) {
        setStudentProfile(stuRes.data.data?.student || null);
      }
    } catch {
      message.error("Failed to load lecture attendance records");
    } finally {
      setLoading(false);
    }
  }, [canSubjectWise, user]);

  useEffect(() => {
    if (canViewPortal && canSubjectWise) {
      fetchStudentLectures();
    } else {
      setLoading(false);
    }
  }, [canViewPortal, canSubjectWise, fetchStudentLectures]);

  if (!canViewPortal || !canSubjectWise) {
    return (
      <div style={{ padding: 24 }}>
        <Result
          status="403"
          title="Lecture & Subject Attendance Unavailable"
          subTitle="This attendance module is currently disabled by your school administrator."
        />
      </div>
    );
  }

  const filteredRecords = records.filter((rec) => {
    const recSubjectId = rec.subject?._id || rec.subject;
    const matchSubject = subjectFilter === "all" || recSubjectId === subjectFilter;
    const matchStatus = statusFilter === "all" || rec.status === statusFilter;
    const matchMonth =
      !monthFilter ||
      dayjs(rec.date).format("YYYY-MM") === monthFilter.format("YYYY-MM");
    return matchSubject && matchStatus && matchMonth;
  });

  const totalLectures = records.length;
  const presentCount = records.filter((r) => r.status === "present").length;
  const lateCount = records.filter((r) => r.status === "late").length;
  const absentCount = records.filter((r) => r.status === "absent").length;
  const overallRate =
    totalLectures > 0
      ? Math.round(((presentCount + lateCount) / totalLectures) * 100)
      : 0;

  const columns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      render: (d) => <Text strong>{dayjs(d).format("DD MMM YYYY (ddd)")}</Text>,
    },
    {
      title: "Subject",
      dataIndex: "subject",
      key: "subject",
      render: (sub) => (
        <Space direction="vertical" size={0}>
          <Text strong>{sub?.name || "Subject"}</Text>
          {sub?.code && <Text type="secondary" style={{ fontSize: 12 }}>{sub.code}</Text>}
        </Space>
      ),
    },
    {
      title: "Session / Period",
      dataIndex: "period",
      key: "period",
      render: (p) => <Tag color="geekblue">Lecture {p || 1}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (s) => STATUS_TAG_MAP[s] || <Tag>{s}</Tag>,
    },
    {
      title: "Instructor",
      dataIndex: "markedBy",
      key: "markedBy",
      render: (m) => formatInstructorName(m),
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      key: "remarks",
      render: (r) => r || "-",
    },
  ];

  return (
    <div style={{ padding: "0 4px" }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 20 }}>
        <Col>
          <Title level={3} style={{ margin: 0 }}>
            <BookOutlined style={{ marginRight: 8, color: "#1677ff" }} />
            Lecture & Subject Attendance
          </Title>
          <Text type="secondary">
            {studentProfile
              ? `${studentProfile.firstName} ${studentProfile.lastName} • ${
                  studentProfile.class?.name || studentProfile.currentClass?.name || ""
                } ${
                  studentProfile.section?.name || studentProfile.currentSection?.name || ""
                }`
              : "Per-lecture attendance breakdown across your enrolled subjects"}
          </Text>
        </Col>
        <Col>
          <Button
            icon={<ReloadOutlined />}
            onClick={fetchStudentLectures}
            loading={loading}
          >
            Refresh
          </Button>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={12} sm={6}>
          <Card bordered={false}>
            <Statistic title="Total Lectures" value={totalLectures} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card bordered={false}>
            <Statistic
              title="Present"
              value={presentCount}
              valueStyle={{ color: "#3f8600" }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card bordered={false}>
            <Statistic
              title="Absent"
              value={absentCount}
              valueStyle={{ color: "#cf1322" }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card bordered={false}>
            <Statistic
              title="Overall Lecture Rate"
              value={overallRate}
              suffix="%"
              valueStyle={{
                color: overallRate >= 75 ? "#3f8600" : "#cf1322",
              }}
            />
          </Card>
        </Col>
      </Row>

      {canAnalytics && subjectSummary.length > 0 && (
        <Card
          title="Subject-Wise Attendance Summary"
          bordered={false}
          style={{ marginBottom: 20 }}
        >
          <Row gutter={[16, 16]}>
            {subjectSummary.map((sub) => (
              <Col xs={24} sm={12} md={8} key={sub.subjectId}>
                <Card
                  size="small"
                  style={{ borderRadius: 8, background: "#fafafa" }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 6,
                    }}
                  >
                    <Text strong>{sub.subjectName}</Text>
                    <Tag color={sub.percentage >= 75 ? "success" : "warning"}>
                      {sub.percentage}%
                    </Tag>
                  </div>
                  <Progress
                    percent={sub.percentage}
                    size="small"
                    status={sub.percentage >= 75 ? "active" : "exception"}
                  />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Present: {sub.present} • Late: {sub.late} • Absent: {sub.absent} • Total:{" "}
                    {sub.total}
                  </Text>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      <Card
        title="Lecture Attendance Log"
        bordered={false}
        extra={
          <Space wrap>
            <Select
              value={subjectFilter}
              onChange={setSubjectFilter}
              style={{ width: 180 }}
            >
              <Option value="all">All Subjects</Option>
              {subjectSummary.map((s) => (
                <Option key={s.subjectId} value={s.subjectId}>
                  {s.subjectName}
                </Option>
              ))}
            </Select>
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: 140 }}
            >
              <Option value="all">All Statuses</Option>
              <Option value="present">Present</Option>
              <Option value="absent">Absent</Option>
              <Option value="late">Late Arrival</Option>
              <Option value="leave">Authorized Leave</Option>
            </Select>
            <DatePicker
              picker="month"
              value={monthFilter}
              onChange={setMonthFilter}
              placeholder="Filter Month"
              allowClear
            />
          </Space>
        }
      >
        <Table
          rowKey="_id"
          loading={loading}
          dataSource={filteredRecords}
          columns={columns}
          pagination={{ pageSize: 12 }}
        />
      </Card>
    </div>
  );
}

// ==========================================
// 2. PARENT LECTURE & SUBJECT ATTENDANCE VIEW
// ==========================================
function ParentLectureAttendanceView() {
  const { isFeatureEnabled } = useAuth();
  const canViewPortal = isFeatureEnabled("attendance", "studentParentView");
  const canSubjectWise = isFeatureEnabled("attendance", "subjectWiseAttendance");

  const [loadingChildren, setLoadingChildren] = useState(true);
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [loadingAtt, setLoadingAtt] = useState(false);
  const [records, setRecords] = useState([]);
  const [subjectSummary, setSubjectSummary] = useState([]);
  const [subjectFilter, setSubjectFilter] = useState("all");

  useEffect(() => {
    if (!canViewPortal || !canSubjectWise) {
      setLoadingChildren(false);
      return;
    }
    api
      .get("/parents/me/children")
      .then((res) => {
        if (res.data?.success) {
          const rawList =
            res.data.data?.students ||
            res.data.data?.children ||
            (Array.isArray(res.data.data) ? res.data.data : []);
          const normalized = rawList
            .map((item) => item?.student || item)
            .filter((s) => s && s._id);
          setChildren(normalized);
          if (normalized.length > 0) {
            setSelectedChildId(normalized[0]._id);
          }
        }
      })
      .catch(() => message.error("Failed to fetch linked students"))
      .finally(() => setLoadingChildren(false));
  }, [canViewPortal, canSubjectWise]);

  const fetchChildLectures = useCallback(async (studentId) => {
    if (!studentId) return;
    setLoadingAtt(true);
    try {
      const res = await api.get(`/attendance/subject/my-child/${studentId}`);
      if (res.data?.success) {
        setRecords(res.data.data?.attendance || []);
        setSubjectSummary(res.data.data?.subjectSummary || []);
      }
    } catch {
      message.error("Failed to fetch child's lecture attendance");
    } finally {
      setLoadingAtt(false);
    }
  }, []);

  useEffect(() => {
    if (selectedChildId) {
      fetchChildLectures(selectedChildId);
    }
  }, [selectedChildId, fetchChildLectures]);

  if (!canViewPortal || !canSubjectWise) {
    return (
      <div style={{ padding: 24 }}>
        <Result
          status="403"
          title="Lecture & Subject Attendance Unavailable"
          subTitle="This attendance module is currently disabled by your school administrator."
        />
      </div>
    );
  }

  const filteredRecords = records.filter((rec) => {
    const recSubId = rec.subject?._id || rec.subject;
    return subjectFilter === "all" || recSubId === subjectFilter;
  });

  const columns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      render: (d) => <Text strong>{dayjs(d).format("DD MMM YYYY")}</Text>,
    },
    {
      title: "Subject",
      dataIndex: "subject",
      key: "subject",
      render: (s) => <Text strong>{s?.name || "Subject"}</Text>,
    },
    {
      title: "Lecture",
      dataIndex: "period",
      key: "period",
      render: (p) => <Tag color="geekblue">Period {p || 1}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (st) => STATUS_TAG_MAP[st] || <Tag>{st}</Tag>,
    },
    {
      title: "Instructor",
      dataIndex: "markedBy",
      key: "markedBy",
      render: (m) => formatInstructorName(m),
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      key: "remarks",
      render: (r) => r || "-",
    },
  ];

  return (
    <div style={{ padding: "0 4px" }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 20 }}>
        <Col>
          <Title level={3} style={{ margin: 0 }}>
            <BookOutlined style={{ marginRight: 8, color: "#1677ff" }} />
            Child Lecture & Subject Attendance
          </Title>
          <Text type="secondary">
            Monitor period-by-period subject attendance for your ward
          </Text>
        </Col>
        <Col>
          <Space>
            {children.length > 0 && (
              <Select
                value={selectedChildId}
                onChange={setSelectedChildId}
                style={{ width: 220 }}
                loading={loadingChildren}
              >
                {children.map((c) => (
                  <Option key={c._id} value={c._id}>
                    {c.firstName} {c.lastName} (
                    {c.class?.name || c.currentClass?.name || ""})
                  </Option>
                ))}
              </Select>
            )}
            <Button
              icon={<ReloadOutlined />}
              onClick={() => fetchChildLectures(selectedChildId)}
              loading={loadingAtt}
              disabled={!selectedChildId}
            >
              Refresh
            </Button>
          </Space>
        </Col>
      </Row>

      {loadingChildren ? (
        <Card>
          <Spin />
        </Card>
      ) : children.length === 0 ? (
        <Card>
          <Empty description="No linked students found for your parent account." />
        </Card>
      ) : (
        <>
          {subjectSummary.length > 0 && (
            <Card
              title="Subject Attendance Overview"
              bordered={false}
              style={{ marginBottom: 20 }}
            >
              <Row gutter={[16, 16]}>
                {subjectSummary.map((sub) => (
                  <Col xs={24} sm={12} md={8} key={sub.subjectId}>
                    <Card
                      size="small"
                      style={{ borderRadius: 8, background: "#fafafa" }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: 6,
                        }}
                      >
                        <Text strong>{sub.subjectName}</Text>
                        <Tag color={sub.percentage >= 75 ? "success" : "warning"}>
                          {sub.percentage}%
                        </Tag>
                      </div>
                      <Progress
                        percent={sub.percentage}
                        size="small"
                        status={sub.percentage >= 75 ? "active" : "exception"}
                      />
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Present: {sub.present} • Late: {sub.late} • Absent: {sub.absent}
                      </Text>
                    </Card>
                  </Col>
                ))}
              </Row>
            </Card>
          )}

          <Card
            title="Lecture Attendance History"
            bordered={false}
            extra={
              <Select
                value={subjectFilter}
                onChange={setSubjectFilter}
                style={{ width: 180 }}
              >
                <Option value="all">All Subjects</Option>
                {subjectSummary.map((s) => (
                  <Option key={s.subjectId} value={s.subjectId}>
                    {s.subjectName}
                  </Option>
                ))}
              </Select>
            }
          >
            <Table
              rowKey="_id"
              loading={loadingAtt}
              dataSource={filteredRecords}
              columns={columns}
              pagination={{ pageSize: 12 }}
            />
          </Card>
        </>
      )}
    </div>
  );
}

// ==========================================
// 3. ADMIN / TEACHER LECTURE & SUBJECT ATTENDANCE VIEW
// ==========================================
function AdminTeacherLectureAttendanceView() {
  const { isFeatureEnabled } = useAuth();
  const canSubjectWise = isFeatureEnabled("attendance", "subjectWiseAttendance");
  const canHistory = isFeatureEnabled("attendance", "historyReports");
  const canAnalytics = isFeatureEnabled("attendance", "reportsAnalytics");

  const [academicYears, setAcademicYears] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);

  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);
  const [selectedSection, setSelectedSection] = useState(null);
  const [selectedDate, setSelectedDate] = useState(dayjs());

  const [subjects, setSubjects] = useState([]);
  const [isClassTeacher, setIsClassTeacher] = useState(false);
  const [loadingContext, setLoadingContext] = useState(false);

  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState(1);

  const [students, setStudents] = useState([]);
  const [attendanceState, setAttendanceState] = useState({});
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);

  // History / Analytics Tab State
  const [historyDate, setHistoryDate] = useState(null);
  const [historySubject, setHistorySubject] = useState("all");
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historySummary, setHistorySummary] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Fetch Academic Years initially
  useEffect(() => {
    api
      .get("/academic-years")
      .then((res) => {
        if (res.data?.success) {
          const raw = res.data.data;
          const list = Array.isArray(raw) ? raw : raw?.academicYears || [];
          setAcademicYears(list);
          const current = list.find((y) => y.isCurrent) || list[0];
          if (current) setSelectedYear(current._id);
        }
      })
      .catch((err) =>
        message.error(
          err.response?.data?.message || "Failed to fetch academic years"
        )
      );
  }, []);

  // Fetch Classes for selected Academic Year
  useEffect(() => {
    if (!selectedYear) return;
    api
      .get(`/classes?academicYear=${selectedYear}`)
      .then((res) => {
        if (res.data?.success) {
          const raw = res.data.data;
          const clsList = Array.isArray(raw) ? raw : raw?.classes || [];
          setClasses(clsList);
          setSelectedClass(clsList[0]?._id || null);
        }
      })
      .catch((err) =>
        message.error(err.response?.data?.message || "Failed to fetch classes")
      );
  }, [selectedYear]);

  // Fetch Sections when Class changes
  useEffect(() => {
    if (!selectedClass) {
      setSections([]);
      setSelectedSection(null);
      return;
    }
    api
      .get(`/sections?classId=${selectedClass}`)
      .then((res) => {
        if (res.data?.success) {
          const raw = res.data.data;
          const secList = Array.isArray(raw) ? raw : raw?.sections || [];
          setSections(secList);
          setSelectedSection(secList[0]?._id || null);
        }
      })
      .catch((err) =>
        message.error(err.response?.data?.message || "Failed to fetch sections")
      );
  }, [selectedClass]);

  // Fetch Subject Context for Class + Section
  useEffect(() => {
    if (!selectedYear || !selectedClass || !selectedSection) {
      setSubjects([]);
      setSelectedSubject(null);
      return;
    }
    setLoadingContext(true);
    api
      .get(
        `/attendance/subject/context?academicYear=${selectedYear}&classId=${selectedClass}&sectionId=${selectedSection}`
      )
      .then((res) => {
        if (res.data?.success) {
          const list = res.data.data?.subjects || [];
          setSubjects(list);
          setIsClassTeacher(Boolean(res.data.data?.isClassTeacher));
          const firstMarkable = list.find((s) => s.canMark) || list[0];
          setSelectedSubject(firstMarkable?._id || null);
          if (firstMarkable?.periods?.length > 0) {
            setSelectedPeriod(firstMarkable.periods[0]);
          } else {
            setSelectedPeriod(1);
          }
        }
      })
      .catch(() => {
        setSubjects([]);
        setSelectedSubject(null);
      })
      .finally(() => setLoadingContext(false));
  }, [selectedYear, selectedClass, selectedSection]);

  const activeSubjectObj = subjects.find((s) => s._id === selectedSubject) || null;
  const availablePeriods =
    activeSubjectObj?.periods?.length > 0 ? activeSubjectObj.periods : PERIOD_OPTIONS;

  // Load Lecture Attendance Roll Sheet
  const loadLectureSheet = useCallback(async () => {
    if (!selectedYear || !selectedClass || !selectedSection || !selectedSubject) {
      setStudents([]);
      setAttendanceState({});
      return;
    }
    setLoadingSheet(true);
    try {
      const dateStr = selectedDate.format("YYYY-MM-DD");
      const [stuRes, attRes] = await Promise.all([
        api.get(
          `/students?academicYear=${selectedYear}&classId=${selectedClass}&sectionId=${selectedSection}&status=active`
        ),
        api.get(
          `/attendance/subject?academicYear=${selectedYear}&classId=${selectedClass}&sectionId=${selectedSection}&subjectId=${selectedSubject}&date=${dateStr}&period=${selectedPeriod}`
        ),
      ]);

      const rawStudents = stuRes.data?.data;
      const stuList = Array.isArray(rawStudents)
        ? rawStudents
        : rawStudents?.students || [];
      const existing = attRes.data?.data?.attendance || [];
      const existingMap = {};
      existing.forEach((rec) => {
        const sid = rec.student?._id || rec.student;
        existingMap[sid] = {
          status: rec.status || "present",
          remarks: rec.remarks || "",
        };
      });

      const initialState = {};
      stuList.forEach((stu) => {
        initialState[stu._id] = existingMap[stu._id] || {
          status: "present",
          remarks: "",
        };
      });

      setStudents(stuList);
      setAttendanceState(initialState);
    } catch {
      message.error("Failed to load lecture attendance sheet");
    } finally {
      setLoadingSheet(false);
    }
  }, [
    selectedYear,
    selectedClass,
    selectedSection,
    selectedSubject,
    selectedDate,
    selectedPeriod,
  ]);

  useEffect(() => {
    if (canSubjectWise) {
      loadLectureSheet();
    }
  }, [canSubjectWise, loadLectureSheet]);

  const handleSubjectChange = (subId) => {
    setSelectedSubject(subId);
    const sub = subjects.find((s) => s._id === subId);
    if (sub?.periods?.length > 0) {
      setSelectedPeriod(sub.periods[0]);
    } else {
      setSelectedPeriod(1);
    }
  };

  const handleMarkAll = (status) => {
    const next = {};
    students.forEach((stu) => {
      next[stu._id] = {
        status,
        remarks: attendanceState[stu._id]?.remarks || "",
      };
    });
    setAttendanceState(next);
  };

  const handleSaveLectureAttendance = async () => {
    if (!selectedSubject || students.length === 0) return;
    setSaving(true);
    try {
      const payload = {
        academicYear: selectedYear,
        date: selectedDate.format("YYYY-MM-DD"),
        classId: selectedClass,
        sectionId: selectedSection,
        subjectId: selectedSubject,
        period: selectedPeriod,
        attendance: students.map((stu) => ({
          studentId: stu._id,
          status: attendanceState[stu._id]?.status || "present",
          remarks: attendanceState[stu._id]?.remarks || "",
        })),
      };

      const res = await api.post("/attendance/subject", payload);
      if (res.data?.success) {
        message.success(
          `Saved lecture attendance for ${activeSubjectObj?.name || "subject"} (Period ${selectedPeriod})`
        );
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Failed to save lecture attendance"
      );
    } finally {
      setSaving(false);
    }
  };

  const loadHistoryLogs = useCallback(async () => {
    if (!selectedYear || !selectedClass || !selectedSection) return;
    setLoadingHistory(true);
    try {
      let url = `/attendance/subject?academicYear=${selectedYear}&classId=${selectedClass}&sectionId=${selectedSection}`;
      if (historySubject !== "all") url += `&subjectId=${historySubject}`;
      if (historyDate) url += `&date=${historyDate.format("YYYY-MM-DD")}`;

      const res = await api.get(url);
      if (res.data?.success) {
        setHistoryRecords(res.data.data?.attendance || []);
        setHistorySummary(res.data.data?.subjectSummary || []);
      }
    } catch {
      message.error("Failed to load lecture attendance analytics");
    } finally {
      setLoadingHistory(false);
    }
  }, [selectedYear, selectedClass, selectedSection, historySubject, historyDate]);

  useEffect(() => {
    if (canHistory && selectedYear && selectedClass && selectedSection) {
      loadHistoryLogs();
    }
  }, [canHistory, selectedYear, selectedClass, selectedSection, loadHistoryLogs]);

  if (!canSubjectWise) {
    return (
      <div style={{ padding: 24 }}>
        <Result
          status="403"
          title="Lecture & Subject Attendance Disabled"
          subTitle="Your Super Admin has turned off Lecture & Subject Attendance for this school."
        />
      </div>
    );
  }

  const canMarkSelected = activeSubjectObj ? activeSubjectObj.canMark : false;

  const sheetColumns = [
    {
      title: "Roll No",
      dataIndex: "rollNumber",
      key: "rollNumber",
      width: 90,
      render: (r) => <Text strong>{r || "-"}</Text>,
    },
    {
      title: "Student",
      key: "student",
      render: (_, record) => (
        <Space>
          <Avatar icon={<UserOutlined />} src={record.photo} size="small" />
          <div>
            <Text strong>
              {record.firstName} {record.lastName}
            </Text>
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {record.admissionNumber || ""}
              </Text>
            </div>
          </div>
        </Space>
      ),
    },
    {
      title: "Attendance Status",
      key: "status",
      width: 360,
      render: (_, record) => (
        <Radio.Group
          disabled={!canMarkSelected}
          value={attendanceState[record._id]?.status || "present"}
          onChange={(e) =>
            setAttendanceState((prev) => ({
              ...prev,
              [record._id]: {
                ...prev[record._id],
                status: e.target.value,
              },
            }))
          }
          optionType="button"
          buttonStyle="solid"
          size="small"
        >
          <Radio.Button value="present">Present</Radio.Button>
          <Radio.Button value="absent">Absent</Radio.Button>
          <Radio.Button value="late">Late</Radio.Button>
          <Radio.Button value="leave">Leave</Radio.Button>
        </Radio.Group>
      ),
    },
    {
      title: "Remarks",
      key: "remarks",
      render: (_, record) => (
        <Input
          disabled={!canMarkSelected}
          placeholder="Optional lecture note..."
          value={attendanceState[record._id]?.remarks || ""}
          onChange={(e) =>
            setAttendanceState((prev) => ({
              ...prev,
              [record._id]: {
                ...prev[record._id],
                remarks: e.target.value,
              },
            }))
          }
          size="small"
        />
      ),
    },
  ];

  const historyColumns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      render: (d) => dayjs(d).format("DD MMM YYYY"),
    },
    {
      title: "Student",
      dataIndex: "student",
      key: "student",
      render: (s) =>
        s ? `${s.firstName} ${s.lastName} (${s.rollNumber || "-"})` : "-",
    },
    {
      title: "Subject",
      dataIndex: "subject",
      key: "subject",
      render: (sub) => <Text strong>{sub?.name || "-"}</Text>,
    },
    {
      title: "Period",
      dataIndex: "period",
      key: "period",
      render: (p) => <Tag color="geekblue">Period {p || 1}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (st) => STATUS_TAG_MAP[st] || <Tag>{st}</Tag>,
    },
    {
      title: "Marked By",
      dataIndex: "markedBy",
      key: "markedBy",
      render: (m) => formatInstructorName(m),
    },
  ];

  const presentCount = Object.values(attendanceState).filter(
    (s) => s.status === "present"
  ).length;
  const absentCount = Object.values(attendanceState).filter(
    (s) => s.status === "absent"
  ).length;

  const tabItems = [
    {
      key: "sheet",
      label: (
        <span>
          <CalendarOutlined /> Lecture Roll Call Sheet
        </span>
      ),
      children: (
        <>
          <Card bordered={false} style={{ marginBottom: 16 }}>
            <Row gutter={[12, 12]} align="bottom">
              <Col xs={24} sm={12} md={4}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Academic Session
                </Text>
                <Select
                  style={{ width: "100%", marginTop: 4 }}
                  value={selectedYear}
                  onChange={setSelectedYear}
                >
                  {academicYears.map((y) => (
                    <Option key={y._id} value={y._id}>
                      {y.name}
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col xs={12} sm={6} md={4}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Class
                </Text>
                <Select
                  style={{ width: "100%", marginTop: 4 }}
                  value={selectedClass}
                  onChange={setSelectedClass}
                >
                  {classes.map((c) => (
                    <Option key={c._id} value={c._id}>
                      {c.name}
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col xs={12} sm={6} md={3}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Section
                </Text>
                <Select
                  style={{ width: "100%", marginTop: 4 }}
                  value={selectedSection}
                  onChange={setSelectedSection}
                >
                  {sections.map((s) => (
                    <Option key={s._id} value={s._id}>
                      {s.name}
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Subject
                </Text>
                <Select
                  style={{ width: "100%", marginTop: 4 }}
                  value={selectedSubject}
                  onChange={handleSubjectChange}
                  loading={loadingContext}
                  placeholder="Select Subject"
                >
                  {subjects.map((sub) => (
                    <Option key={sub._id} value={sub._id}>
                      {sub.name} {sub.code ? `(${sub.code})` : ""}{" "}
                      {!sub.canMark ? " — View Only" : ""}
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col xs={12} sm={6} md={3}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Lecture / Period
                </Text>
                <Select
                  style={{ width: "100%", marginTop: 4 }}
                  value={selectedPeriod}
                  onChange={setSelectedPeriod}
                >
                  {availablePeriods.map((p) => (
                    <Option key={p} value={p}>
                      Period {p}
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col xs={12} sm={6} md={4}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Lecture Date
                </Text>
                <DatePicker
                  style={{ width: "100%", marginTop: 4 }}
                  value={selectedDate}
                  onChange={(d) => d && setSelectedDate(d)}
                  allowClear={false}
                />
              </Col>
            </Row>

            {activeSubjectObj && !canMarkSelected && (
              <Alert
                style={{ marginTop: 16 }}
                type="info"
                showIcon
                message="Read-Only Subject Access"
                description={`You are viewing ${activeSubjectObj.name}. Only the assigned subject teacher${
                  isClassTeacher ? "" : " or Class Teacher"
                } can submit attendance for this lecture.`}
              />
            )}

            {subjects.length === 0 && !loadingContext && (
              <Alert
                style={{ marginTop: 16 }}
                type="warning"
                showIcon
                message="No Subjects Mapped"
                description="No subjects are configured for this class/section yet. Ask the administrator to map subjects or assign timetable slots."
              />
            )}
          </Card>

          <Card
            bordered={false}
            title={
              <Space>
                <span>
                  {activeSubjectObj
                    ? `${activeSubjectObj.name} — Period ${selectedPeriod}`
                    : "Lecture Roster"}
                </span>
                {students.length > 0 && (
                  <>
                    <Tag color="blue">Students: {students.length}</Tag>
                    <Tag color="green">Present: {presentCount}</Tag>
                    <Tag color="red">Absent: {absentCount}</Tag>
                  </>
                )}
              </Space>
            }
            extra={
              <Space wrap>
                <Tooltip title="Mark everyone present for this lecture">
                  <Button
                    size="small"
                    disabled={!canMarkSelected || students.length === 0}
                    onClick={() => handleMarkAll("present")}
                  >
                    Mark All Present
                  </Button>
                </Tooltip>
                <Button
                  size="small"
                  danger
                  disabled={!canMarkSelected || students.length === 0}
                  onClick={() => handleMarkAll("absent")}
                >
                  Mark All Absent
                </Button>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  loading={saving}
                  disabled={!canMarkSelected || students.length === 0}
                  onClick={handleSaveLectureAttendance}
                >
                  Save Lecture Attendance
                </Button>
              </Space>
            }
          >
            <Table
              rowKey="_id"
              loading={loadingSheet}
              dataSource={students}
              columns={sheetColumns}
              pagination={false}
            />
          </Card>
        </>
      ),
    },
  ];

  if (canHistory) {
    tabItems.push({
      key: "history",
      label: (
        <span>
          <HistoryOutlined /> Lecture Analytics & History
        </span>
      ),
      children: (
        <>
          {canAnalytics && historySummary.length > 0 && (
            <Card
              title={
                <Space>
                  <BarChartOutlined />
                  <span>Subject Attendance Health (Selected Class & Section)</span>
                </Space>
              }
              bordered={false}
              style={{ marginBottom: 16 }}
            >
              <Row gutter={[16, 16]}>
                {historySummary.map((sub) => (
                  <Col xs={24} sm={12} md={8} key={sub.subjectId}>
                    <Card
                      size="small"
                      style={{ borderRadius: 8, background: "#fafafa" }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: 6,
                        }}
                      >
                        <Text strong>{sub.subjectName}</Text>
                        <Tag color={sub.percentage >= 75 ? "success" : "warning"}>
                          {sub.percentage}%
                        </Tag>
                      </div>
                      <Progress
                        percent={sub.percentage}
                        size="small"
                        status={sub.percentage >= 75 ? "active" : "exception"}
                      />
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Present: {sub.present} • Late: {sub.late} • Absent: {sub.absent} • Records:{" "}
                        {sub.total}
                      </Text>
                    </Card>
                  </Col>
                ))}
              </Row>
            </Card>
          )}

          <Card
            title="Lecture Attendance History"
            bordered={false}
            extra={
              <Space wrap>
                <Select
                  value={historySubject}
                  onChange={setHistorySubject}
                  style={{ width: 180 }}
                >
                  <Option value="all">All Subjects</Option>
                  {subjects.map((sub) => (
                    <Option key={sub._id} value={sub._id}>
                      {sub.name}
                    </Option>
                  ))}
                </Select>
                <DatePicker
                  value={historyDate}
                  onChange={setHistoryDate}
                  placeholder="Filter by Date"
                  allowClear
                />
                <Button
                  icon={<ReloadOutlined />}
                  onClick={loadHistoryLogs}
                  loading={loadingHistory}
                >
                  Refresh
                </Button>
              </Space>
            }
          >
            <Table
              rowKey="_id"
              loading={loadingHistory}
              dataSource={historyRecords}
              columns={historyColumns}
              pagination={{ pageSize: 15 }}
            />
          </Card>
        </>
      ),
    });
  }

  return (
    <div style={{ padding: "0 4px" }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
        <Col>
          <Title level={3} style={{ margin: 0 }}>
            <BookOutlined style={{ marginRight: 8, color: "#1677ff" }} />
            Lecture & Subject Attendance
          </Title>
          <Text type="secondary">
            Record and analyze period-wise attendance for individual subjects and lectures
          </Text>
        </Col>
      </Row>

      <Tabs defaultActiveKey="sheet" items={tabItems} />
    </div>
  );
}

// ==========================================
// 4. ROOT ROUTE DISPATCHER
// ==========================================
export default function LectureSubjectAttendancePage() {
  const { user, loading, isFeatureEnabled } = useAuth();

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!isFeatureEnabled("attendance", "subjectWiseAttendance")) {
    return (
      <div style={{ padding: 24 }}>
        <Result
          status="403"
          title="Lecture & Subject Attendance Disabled"
          subTitle="Your Super Admin has turned off Lecture & Subject Attendance for this school."
        />
      </div>
    );
  }

  if (user?.role === "student") {
    return <StudentLectureAttendanceView user={user} />;
  }

  if (user?.role === "parent") {
    return <ParentLectureAttendanceView />;
  }

  return <AdminTeacherLectureAttendanceView />;
}
