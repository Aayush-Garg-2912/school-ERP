"use client";

import React, { useState, useEffect } from "react";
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
} from "antd";
import {
  CheckSquareOutlined,
  CalendarOutlined,
  HistoryOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  SaveOutlined,
  UserOutlined,
  BookOutlined,
  ReadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const { Title, Text } = Typography;
const { Option } = Select;

const STATUS_TAG_MAP = {
  present: <Tag color="success" icon={<CheckCircleOutlined />}>Present</Tag>,
  absent: <Tag color="error" icon={<CloseCircleOutlined />}>Absent</Tag>,
  late: <Tag color="warning" icon={<ClockCircleOutlined />}>Late Arrival</Tag>,
  leave: <Tag color="processing">Authorized Leave</Tag>,
};

// ==========================================
// 1. STUDENT ATTENDANCE PORTAL COMPONENT
// ==========================================
function StudentAttendanceView({ user }) {
  const { isFeatureEnabled } = useAuth();
  const canFullDay = isFeatureEnabled("attendance", "fullDayAttendance");
  const canSubjectWise = isFeatureEnabled("attendance", "subjectWiseAttendance");
  const canViewPortal = isFeatureEnabled("attendance", "studentParentView");

  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState([]);
  const [subjectRecords, setSubjectRecords] = useState([]);
  const [subjectSummary, setSubjectSummary] = useState([]);
  const [studentProfile, setStudentProfile] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState(null);
  const [subjectFilter, setSubjectFilter] = useState("all");

  const defaultMode = canFullDay ? "fullday" : "subject";
  const [modeTab, setModeTab] = useState(defaultMode);

  const fetchStudentData = async () => {
    setLoading(true);
    try {
      const promises = [];

      if (canFullDay) {
        promises.push(
          api.get("/attendance").catch(() => ({ data: { success: false } }))
        );
      } else {
        promises.push(Promise.resolve({ data: { success: false } }));
      }

      if (canSubjectWise) {
        promises.push(
          api.get("/attendance/subject").catch(() => ({ data: { success: false } }))
        );
      } else {
        promises.push(Promise.resolve({ data: { success: false } }));
      }

      if (user?.student) {
        const studentId =
          typeof user.student === "object" ? user.student._id : user.student;
        promises.push(
          api.get(`/students/${studentId}`).catch(() => ({ data: { success: false } }))
        );
      } else {
        promises.push(Promise.resolve({ data: { success: false } }));
      }

      const [attRes, subjRes, stuRes] = await Promise.all(promises);

      if (attRes.data?.success) {
        setRecords(attRes.data.data?.attendance || []);
      }
      if (subjRes.data?.success) {
        setSubjectRecords(subjRes.data.data?.attendance || []);
        setSubjectSummary(subjRes.data.data?.subjectSummary || []);
      }
      if (stuRes.data?.success) {
        setStudentProfile(stuRes.data.data.student);
      }
    } catch (err) {
      console.error("Failed to load student attendance:", err);
      message.error("Failed to load attendance records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canViewPortal) {
      fetchStudentData();
    } else {
      setLoading(false);
    }
  }, [user, canFullDay, canSubjectWise, canViewPortal]);

  if (!canViewPortal || (!canFullDay && !canSubjectWise)) {
    return (
      <Result
        status="403"
        title="Attendance View Disabled"
        subTitle="Attendance portal viewing is currently disabled for your school by the Super Admin."
      />
    );
  }

  // Filter full-day records
  const filteredRecords = records.filter((rec) => {
    if (statusFilter !== "all" && rec.status !== statusFilter) return false;
    if (monthFilter) {
      const recDate = dayjs(rec.date);
      if (recDate.format("YYYY-MM") !== monthFilter.format("YYYY-MM")) return false;
    }
    return true;
  });

  // Full-day statistics
  const totalDays = records.length;
  const presentDays = records.filter((r) => r.status === "present").length;
  const absentDays = records.filter((r) => r.status === "absent").length;
  const lateDays = records.filter((r) => r.status === "late").length;
  const leaveDays = records.filter((r) => r.status === "leave").length;
  const attendanceRate =
    totalDays > 0 ? Math.round(((presentDays + lateDays * 0.5) / totalDays) * 100) : 0;

  // Filtered subject records
  const filteredSubjectRecords = subjectRecords.filter((rec) => {
    if (statusFilter !== "all" && rec.status !== statusFilter) return false;
    if (subjectFilter !== "all") {
      const sid = rec.subject?._id || rec.subject;
      if (String(sid) !== String(subjectFilter)) return false;
    }
    return true;
  });

  const fullDayColumns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      render: (d) => (
        <Space>
          <CalendarOutlined style={{ color: "#1677ff" }} />
          <Text strong>{dayjs(d).format("dddd, DD MMMM YYYY")}</Text>
        </Space>
      ),
      sorter: (a, b) => new Date(a.date) - new Date(b.date),
      defaultSortOrder: "descend",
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
      render: (t) =>
        t ? (
          <Text>
            {t.firstName} {t.lastName || ""} {t.employeeId ? `(${t.employeeId})` : ""}
          </Text>
        ) : (
          <Text type="secondary">Class Teacher</Text>
        ),
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      key: "remarks",
      render: (rem) => rem || <Text type="secondary">—</Text>,
    },
  ];

  const subjectColumns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      render: (d) => (
        <Space>
          <CalendarOutlined style={{ color: "#1677ff" }} />
          <Text strong>{dayjs(d).format("DD MMM YYYY")}</Text>
        </Space>
      ),
      sorter: (a, b) => new Date(a.date) - new Date(b.date),
      defaultSortOrder: "descend",
    },
    {
      title: "Subject",
      key: "subject",
      render: (_, r) => (
        <Tag color="geekblue">
          {r.subject?.name || "Subject"} ({r.subject?.code || ""})
        </Tag>
      ),
    },
    {
      title: "Period",
      dataIndex: "period",
      key: "period",
      width: 90,
      render: (p) => <Tag>Period {p || 1}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (st) => STATUS_TAG_MAP[st] || <Tag>{st}</Tag>,
    },
    {
      title: "Teacher",
      dataIndex: "markedBy",
      key: "markedBy",
      render: (t) =>
        t ? (
          <Text>
            {t.firstName} {t.lastName || ""}
          </Text>
        ) : (
          <Text type="secondary">Subject Teacher</Text>
        ),
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      key: "remarks",
      render: (rem) => rem || <Text type="secondary">—</Text>,
    },
  ];

  const className =
    studentProfile?.class?.name ||
    (typeof studentProfile?.class === "string" ? studentProfile.class : "Class");
  const sectionName =
    studentProfile?.section?.name ||
    (typeof studentProfile?.section === "string" ? studentProfile.section : "Section");

  const tabItems = [
    canFullDay && {
      key: "fullday",
      label: (
        <span>
          <CheckSquareOutlined /> Full Day Attendance
        </span>
      ),
      children: (
        <div>
          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={24} sm={12} lg={6}>
              <Card bordered={false} style={{ height: "100%", boxShadow: "0 2px 8px rgba(0,0,0,0.06)", textAlign: "center" }}>
                <Progress
                  type="circle"
                  percent={attendanceRate}
                  size={110}
                  strokeColor={attendanceRate >= 75 ? "#52c41a" : attendanceRate >= 60 ? "#faad14" : "#ff4d4f"}
                  format={(percent) => (
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 700 }}>{percent}%</div>
                      <div style={{ fontSize: 11, color: "#8c8c8c" }}>Full Day</div>
                    </div>
                  )}
                />
                <div style={{ marginTop: 12 }}>
                  <Tag color={attendanceRate >= 75 ? "success" : "warning"}>
                    {attendanceRate >= 75 ? "Eligible for Exams" : "Low Attendance"}
                  </Tag>
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card bordered={false} style={{ height: "100%", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
                <Statistic
                  title={<span style={{ fontWeight: 600 }}>Present Days</span>}
                  value={presentDays}
                  suffix={`/ ${totalDays}`}
                  prefix={<CheckCircleOutlined style={{ color: "#52c41a" }} />}
                  valueStyle={{ color: "#52c41a", fontWeight: 700 }}
                />
                <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 8 }}>
                  Recorded full classroom attendance
                </Text>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card bordered={false} style={{ height: "100%", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
                <Statistic
                  title={<span style={{ fontWeight: 600 }}>Absent Days</span>}
                  value={absentDays}
                  prefix={<CloseCircleOutlined style={{ color: "#ff4d4f" }} />}
                  valueStyle={{ color: "#ff4d4f", fontWeight: 700 }}
                />
                <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 8 }}>
                  Unexcused class absences
                </Text>
              </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
              <Card bordered={false} style={{ height: "100%", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
                <Statistic
                  title={<span style={{ fontWeight: 600 }}>Late / Leaves</span>}
                  value={lateDays + leaveDays}
                  prefix={<ClockCircleOutlined style={{ color: "#faad14" }} />}
                  valueStyle={{ color: "#faad14", fontWeight: 700 }}
                />
                <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 8 }}>
                  {lateDays} late entries, {leaveDays} approved leaves
                </Text>
              </Card>
            </Col>
          </Row>

          <Card
            bordered={false}
            title={
              <Space>
                <HistoryOutlined style={{ color: "#1677ff" }} />
                <span>Full Day Attendance Log</span>
              </Space>
            }
            style={{ boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
            extra={
              <Space wrap>
                <DatePicker
                  picker="month"
                  placeholder="Filter by Month"
                  value={monthFilter}
                  onChange={setMonthFilter}
                  allowClear
                />
                <Select
                  value={statusFilter}
                  onChange={setStatusFilter}
                  style={{ width: 140 }}
                >
                  <Option value="all">All Status</Option>
                  <Option value="present">Present</Option>
                  <Option value="absent">Absent</Option>
                  <Option value="late">Late Arrival</Option>
                  <Option value="leave">Leave</Option>
                </Select>
              </Space>
            }
          >
            <Table
              columns={fullDayColumns}
              dataSource={filteredRecords}
              rowKey="_id"
              loading={loading}
              pagination={{ pageSize: 10, showTotal: (total) => `Total ${total} entries` }}
            />
          </Card>
        </div>
      ),
    },
    canSubjectWise && {
      key: "subject",
      label: (
        <span>
          <BookOutlined /> Subject-Wise Attendance
        </span>
      ),
      children: (
        <div>
          {subjectSummary.length > 0 && (
            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
              {subjectSummary.map((item) => (
                <Col xs={24} sm={12} md={8} lg={6} key={item.subjectId}>
                  <Card
                    size="small"
                    hoverable
                    style={{
                      borderRadius: 10,
                      borderTop: `3px solid ${item.percentage >= 75 ? "#52c41a" : "#faad14"}`,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <Text strong>{item.subjectName}</Text>
                      <Tag color={item.percentage >= 75 ? "success" : "warning"}>
                        {item.percentage}%
                      </Tag>
                    </div>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {item.subjectCode} • {item.present}/{item.total} Classes Present
                    </Text>
                    <Progress
                      percent={item.percentage}
                      size="small"
                      showInfo={false}
                      strokeColor={item.percentage >= 75 ? "#52c41a" : "#faad14"}
                      style={{ marginTop: 8 }}
                    />
                  </Card>
                </Col>
              ))}
            </Row>
          )}

          <Card
            bordered={false}
            title={
              <Space>
                <ReadOutlined style={{ color: "#1677ff" }} />
                <span>Lecture / Subject Attendance History</span>
              </Space>
            }
            extra={
              <Space wrap>
                <Select
                  value={subjectFilter}
                  onChange={setSubjectFilter}
                  style={{ width: 190 }}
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
                  style={{ width: 130 }}
                >
                  <Option value="all">All Status</Option>
                  <Option value="present">Present</Option>
                  <Option value="absent">Absent</Option>
                  <Option value="late">Late</Option>
                  <Option value="leave">Leave</Option>
                </Select>
              </Space>
            }
          >
            <Table
              columns={subjectColumns}
              dataSource={filteredSubjectRecords}
              rowKey="_id"
              loading={loading}
              pagination={{ pageSize: 12 }}
              locale={{ emptyText: "No subject-wise attendance recorded yet." }}
            />
          </Card>
        </div>
      ),
    },
  ].filter(Boolean);

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto" }}>
      {/* Student Profile Header */}
      <Card
        bordered={false}
        style={{
          marginBottom: 24,
          borderRadius: 12,
          boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
          background: "linear-gradient(135deg, #f0f7ff 0%, #ffffff 100%)",
          border: "1px solid #d6e4ff",
        }}
      >
        <Row align="middle" justify="space-between" gutter={[16, 16]}>
          <Col xs={24} md={16}>
            <Space size="middle" align="center">
              <Avatar
                size={64}
                style={{ backgroundColor: "#1677ff", fontSize: 24, fontWeight: "bold" }}
              >
                {user?.name?.[0] || "S"}
              </Avatar>
              <div>
                <Title level={3} style={{ margin: 0 }}>
                  {user?.name || "Student"}
                </Title>
                <Space wrap style={{ marginTop: 4 }}>
                  <Tag color="blue">{className} - {sectionName}</Tag>
                  <Tag color="cyan">Roll No: {studentProfile?.rollNumber || "—"}</Tag>
                  <Tag color="geekblue">Adm No: {studentProfile?.admissionNumber || "—"}</Tag>
                </Space>
              </div>
            </Space>
          </Col>
          <Col xs={24} md={8} style={{ textAlign: "right" }}>
            <Button icon={<ReloadOutlined />} onClick={fetchStudentData} loading={loading}>
              Refresh Attendance
            </Button>
          </Col>
        </Row>
      </Card>

      <Tabs
        activeKey={tabItems.some((t) => t.key === modeTab) ? modeTab : tabItems[0]?.key}
        onChange={setModeTab}
        type="card"
        size="large"
        items={tabItems}
      />
    </div>
  );
}

// ==========================================
// 1B. PARENT ATTENDANCE PORTAL COMPONENT
// ==========================================
function ParentAttendanceView({ user }) {
  const { isFeatureEnabled } = useAuth();
  const canFullDay = isFeatureEnabled("attendance", "fullDayAttendance");
  const canSubjectWise = isFeatureEnabled("attendance", "subjectWiseAttendance");
  const canViewPortal = isFeatureEnabled("attendance", "studentParentView");

  const [loading, setLoading] = useState(true);
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [attendanceData, setAttendanceData] = useState(null);
  const [subjectData, setSubjectData] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [modeTab, setModeTab] = useState(canFullDay ? "fullday" : "subject");

  const fetchChildren = async () => {
    setLoading(true);
    try {
      const res = await api.get("/parents/me/children");
      if (res.data.success) {
        const list = res.data.data.students || [];
        setChildren(list);
        if (list.length > 0) {
          const firstId = list[0].student?._id || list[0]._id;
          setSelectedChildId(firstId);
        }
      }
    } catch (err) {
      console.error("Failed to load children:", err);
      message.error("Failed to load children records");
    } finally {
      setLoading(false);
    }
  };

  const fetchChildAttendance = async (studentId) => {
    if (!studentId) return;
    setLoading(true);
    try {
      const [fullRes, subjRes] = await Promise.all([
        canFullDay
          ? api.get(`/attendance/my-child/${studentId}`).catch(() => ({ data: { success: false } }))
          : Promise.resolve({ data: { success: false } }),
        canSubjectWise
          ? api.get(`/attendance/subject/my-child/${studentId}`).catch(() => ({ data: { success: false } }))
          : Promise.resolve({ data: { success: false } }),
      ]);

      if (fullRes.data?.success) {
        setAttendanceData(fullRes.data.data);
      }
      if (subjRes.data?.success) {
        setSubjectData(subjRes.data.data);
      }
    } catch (err) {
      console.error("Failed to load child attendance:", err);
      message.error("Failed to load attendance records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canViewPortal) {
      fetchChildren();
    } else {
      setLoading(false);
    }
  }, [user, canViewPortal]);

  useEffect(() => {
    if (selectedChildId && canViewPortal) {
      fetchChildAttendance(selectedChildId);
    }
  }, [selectedChildId, canFullDay, canSubjectWise, canViewPortal]);

  if (!canViewPortal || (!canFullDay && !canSubjectWise)) {
    return (
      <Result
        status="403"
        title="Child Attendance View Disabled"
        subTitle="Parent attendance monitoring is currently disabled for your school by the Super Admin."
      />
    );
  }

  const selectedChildObj = children.find(
    (c) => (c.student?._id || c._id) === selectedChildId
  );
  const childStudent = selectedChildObj?.student || selectedChildObj;

  const records = attendanceData?.attendance || [];
  const summary = attendanceData?.summary || {
    total: 0,
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
    percentage: 0,
  };

  const subjectRecords = subjectData?.attendance || [];
  const subjectSummary = subjectData?.subjectSummary || [];

  const filteredRecords = records.filter((rec) => {
    if (statusFilter !== "all" && rec.status !== statusFilter) return false;
    return true;
  });

  const filteredSubjectRecords = subjectRecords.filter((rec) => {
    if (statusFilter !== "all" && rec.status !== statusFilter) return false;
    if (subjectFilter !== "all") {
      const sid = rec.subject?._id || rec.subject;
      if (String(sid) !== String(subjectFilter)) return false;
    }
    return true;
  });

  const fullDayColumns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      render: (d) => (
        <Space>
          <CalendarOutlined style={{ color: "#1677ff" }} />
          <Text strong>{dayjs(d).format("dddd, DD MMMM YYYY")}</Text>
        </Space>
      ),
      sorter: (a, b) => new Date(a.date) - new Date(b.date),
      defaultSortOrder: "descend",
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (st) => STATUS_TAG_MAP[st] || <Tag>{st}</Tag>,
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      key: "remarks",
      render: (r) => r || <Text type="secondary">—</Text>,
    },
  ];

  const subjectColumns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      render: (d) => <Text strong>{dayjs(d).format("DD MMM YYYY")}</Text>,
      sorter: (a, b) => new Date(a.date) - new Date(b.date),
      defaultSortOrder: "descend",
    },
    {
      title: "Subject",
      key: "subject",
      render: (_, r) => (
        <Tag color="geekblue">
          {r.subject?.name || "Subject"} ({r.subject?.code || ""})
        </Tag>
      ),
    },
    {
      title: "Period",
      dataIndex: "period",
      key: "period",
      render: (p) => <Tag>Period {p || 1}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (st) => STATUS_TAG_MAP[st] || <Tag>{st}</Tag>,
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      key: "remarks",
      render: (r) => r || <Text type="secondary">—</Text>,
    },
  ];

  const tabItems = [
    canFullDay && {
      key: "fullday",
      label: (
        <span>
          <CheckSquareOutlined /> Full Day Attendance
        </span>
      ),
      children: (
        <div>
          <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
            <Col xs={12} sm={6}>
              <Card size="small" style={{ textAlign: "center", borderRadius: 8 }}>
                <Statistic title="Total Days" value={summary.total || 0} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" style={{ textAlign: "center", borderRadius: 8, background: "#f6ffed" }}>
                <Statistic title="Present" value={summary.present || 0} valueStyle={{ color: "#52c41a" }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" style={{ textAlign: "center", borderRadius: 8, background: "#fff1f0" }}>
                <Statistic title="Absent" value={summary.absent || 0} valueStyle={{ color: "#ff4d4f" }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small" style={{ textAlign: "center", borderRadius: 8, background: "#fffbe6" }}>
                <Statistic
                  title="Late / Leave"
                  value={(summary.late || 0) + (summary.leave || 0)}
                  valueStyle={{ color: "#faad14" }}
                />
              </Card>
            </Col>
          </Row>

          <Card
            title={
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <span>Daily Attendance Log</span>
                <Radio.Group
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  size="small"
                >
                  <Radio.Button value="all">All</Radio.Button>
                  <Radio.Button value="present">Present</Radio.Button>
                  <Radio.Button value="absent">Absent</Radio.Button>
                  <Radio.Button value="late">Late</Radio.Button>
                  <Radio.Button value="leave">Leave</Radio.Button>
                </Radio.Group>
              </div>
            }
            style={{ borderRadius: 12, boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
          >
            <Table
              dataSource={filteredRecords}
              columns={fullDayColumns}
              rowKey="_id"
              pagination={{ pageSize: 15 }}
              locale={{ emptyText: "No full-day attendance records recorded yet." }}
            />
          </Card>
        </div>
      ),
    },
    canSubjectWise && {
      key: "subject",
      label: (
        <span>
          <BookOutlined /> Subject-Wise Attendance
        </span>
      ),
      children: (
        <div>
          {subjectSummary.length > 0 && (
            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
              {subjectSummary.map((item) => (
                <Col xs={24} sm={12} md={8} lg={6} key={item.subjectId}>
                  <Card
                    size="small"
                    style={{
                      borderRadius: 10,
                      borderTop: `3px solid ${item.percentage >= 75 ? "#52c41a" : "#faad14"}`,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <Text strong>{item.subjectName}</Text>
                      <Tag color={item.percentage >= 75 ? "success" : "warning"}>
                        {item.percentage}%
                      </Tag>
                    </div>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {item.present}/{item.total} Lectures Present
                    </Text>
                    <Progress
                      percent={item.percentage}
                      size="small"
                      showInfo={false}
                      strokeColor={item.percentage >= 75 ? "#52c41a" : "#faad14"}
                      style={{ marginTop: 6 }}
                    />
                  </Card>
                </Col>
              ))}
            </Row>
          )}

          <Card
            title="Subject-Wise Lecture Log"
            extra={
              <Space wrap>
                <Select
                  value={subjectFilter}
                  onChange={setSubjectFilter}
                  style={{ width: 180 }}
                  size="small"
                >
                  <Option value="all">All Subjects</Option>
                  {subjectSummary.map((s) => (
                    <Option key={s.subjectId} value={s.subjectId}>
                      {s.subjectName}
                    </Option>
                  ))}
                </Select>
              </Space>
            }
            style={{ borderRadius: 12 }}
          >
            <Table
              dataSource={filteredSubjectRecords}
              columns={subjectColumns}
              rowKey="_id"
              pagination={{ pageSize: 12 }}
              locale={{ emptyText: "No subject-wise attendance recorded yet." }}
            />
          </Card>
        </div>
      ),
    },
  ].filter(Boolean);

  return (
    <div style={{ maxWidth: 1150, margin: "0 auto" }}>
      <div style={{ marginBottom: 20 }}>
        <Title level={3} style={{ margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
          <CheckSquareOutlined style={{ color: "#1677ff" }} /> Child Attendance Monitor
        </Title>
        <Text type="secondary">
          Track full-day and subject-wise school attendance for your children.
        </Text>
      </div>

      {children.length > 1 && (
        <Card size="small" style={{ marginBottom: 16, borderRadius: 8 }}>
          <Space align="center">
            <Text strong>Select Child:</Text>
            <Select
              style={{ width: 260 }}
              value={selectedChildId}
              onChange={setSelectedChildId}
            >
              {children.map((c) => {
                const s = c.student || c;
                return (
                  <Option key={s._id} value={s._id}>
                    {s.firstName} {s.lastName || ""} ({s.class?.name || "Class"} - {s.section?.name || "Sec"})
                  </Option>
                );
              })}
            </Select>
          </Space>
        </Card>
      )}

      {loading && !attendanceData && !subjectData ? (
        <div style={{ textAlign: "center", padding: 60 }}><Spin size="large" /></div>
      ) : (
        <>
          {childStudent && (
            <Card
              style={{
                marginBottom: 20,
                borderRadius: 12,
                background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)",
                borderColor: "#86efac",
              }}
            >
              <Row gutter={[16, 16]} align="middle">
                <Col xs={24} sm={16}>
                  <Space size="middle">
                    <Avatar size={54} style={{ backgroundColor: "#15803d", fontSize: 22 }}>
                      {(childStudent.firstName?.[0] || "C").toUpperCase()}
                    </Avatar>
                    <div>
                      <Title level={4} style={{ margin: 0, color: "#14532d" }}>
                        {childStudent.firstName} {childStudent.lastName || ""}
                      </Title>
                      <Space size="middle" style={{ marginTop: 4 }}>
                        <Tag color="green">Roll No: {childStudent.rollNumber || "N/A"}</Tag>
                        <Tag color="cyan">Adm No: {childStudent.admissionNumber}</Tag>
                        <Tag color="blue">
                          {childStudent.class?.name || "Class"} - {childStudent.section?.name || "Section"}
                        </Tag>
                      </Space>
                    </div>
                  </Space>
                </Col>
                <Col xs={24} sm={8} style={{ textAlign: "right" }}>
                  <Statistic
                    title={
                      <span style={{ color: "#166534" }}>
                        {canFullDay ? "Overall Full-Day Attendance" : "Subject Attendance Rate"}
                      </span>
                    }
                    value={`${
                      canFullDay
                        ? summary.percentage || 0
                        : subjectData?.summary?.percentage || 0
                    }%`}
                    valueStyle={{
                      fontWeight: 800,
                      color:
                        (canFullDay ? summary.percentage : subjectData?.summary?.percentage) >= 75
                          ? "#15803d"
                          : "#c2410c",
                      fontSize: 30,
                    }}
                  />
                </Col>
              </Row>
            </Card>
          )}

          <Tabs
            activeKey={tabItems.some((t) => t.key === modeTab) ? modeTab : tabItems[0]?.key}
            onChange={setModeTab}
            type="card"
            size="large"
            items={tabItems}
          />
        </>
      )}
    </div>
  );
}

// ==========================================
// 2. TEACHER / ADMIN DUAL-MODE ATTENDANCE COMPONENT
// ==========================================
function AdminTeacherAttendanceView({ user }) {
  const { isFeatureEnabled } = useAuth();
  const canFullDay = isFeatureEnabled("attendance", "fullDayAttendance");
  const canSubjectWise = isFeatureEnabled("attendance", "subjectWiseAttendance");
  const canHistory = isFeatureEnabled("attendance", "attendanceHistory");

  const [modeSection, setModeSection] = useState(
    canFullDay ? "fullday" : "subject"
  );
  const [fullDaySubTab, setFullDaySubTab] = useState("marking");
  const [subjectSubTab, setSubjectSubTab] = useState("marking");

  // Selection Filters
  const [academicYears, setAcademicYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState(null);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [sections, setSections] = useState([]);
  const [selectedSection, setSelectedSection] = useState(null);
  const [selectedDate, setSelectedDate] = useState(dayjs());

  // Subject-Wise Filters
  const [subjectsList, setSubjectsList] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState(1);
  const [subjectsLoading, setSubjectsLoading] = useState(false);

  const currentSectionObj = sections.find((s) => s._id === selectedSection);
  const teacherId = user?.teacher?._id || user?.teacher;
  const classTeacherId =
    currentSectionObj?.classTeacher?._id || currentSectionObj?.classTeacher;

  const getTeacherDisplayName = (ct) => {
    if (!ct) return "Assigned Class Teacher";
    if (typeof ct === "object" && ct.firstName) {
      return `${ct.firstName} ${ct.lastName || ""}`.trim();
    }
    return "Assigned Class Teacher";
  };

  // Full-Day Authorization: strictly assigned Class Teacher
  const isClassTeacher =
    user?.role === "teacher" &&
    canFullDay &&
    Boolean(
      teacherId && classTeacherId && String(teacherId) === String(classTeacherId)
    );

  // Subject-Wise Authorization: Subject Teacher assigned to that subject OR Class Teacher
  const currentSubjectObj = subjectsList.find((s) => s._id === selectedSubject);
  const isSubjectTeacherAuthorized =
    user?.role === "teacher" &&
    canSubjectWise &&
    Boolean(currentSubjectObj?.canMark);

  // Roster State (shared student list for section)
  const [roster, setRoster] = useState([]);
  const [sheetLoading, setSheetLoading] = useState(false);

  // Full-Day Marking State
  const [attendanceMap, setAttendanceMap] = useState({});
  const [remarksMap, setRemarksMap] = useState({});
  const [submittingFullDay, setSubmittingFullDay] = useState(false);

  // Subject-Wise Marking State
  const [subjAttendanceMap, setSubjAttendanceMap] = useState({});
  const [subjRemarksMap, setSubjRemarksMap] = useState({});
  const [submittingSubject, setSubmittingSubject] = useState(false);

  // History Log State (Full Day)
  const [historyLogs, setHistoryLogs] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyStatusFilter, setHistoryStatusFilter] = useState("all");

  // History Log State (Subject-Wise)
  const [subjHistoryLogs, setSubjHistoryLogs] = useState([]);
  const [subjHistoryLoading, setSubjHistoryLoading] = useState(false);
  const [subjSummaryStats, setSubjSummaryStats] = useState([]);

  // Fetch initial sessions
  const fetchAcademicYears = async () => {
    try {
      const { data } = await api.get("/academic-years");
      if (data.success) {
        const years = data.data.academicYears || [];
        setAcademicYears(years);
        const current = years.find((y) => y.isCurrent) || years[0];
        if (current) setSelectedYear(current._id);
      }
    } catch (err) {
      console.error("Failed to load academic sessions:", err);
    }
  };

  const fetchClasses = async (yearId) => {
    if (!yearId) return;
    try {
      const { data } = await api.get(`/classes?academicYear=${yearId}`);
      if (data.success) {
        const clsList = data.data.classes || [];
        setClasses(clsList);
        if (clsList.length > 0 && !selectedClass) {
          setSelectedClass(clsList[0]._id);
        }
      }
    } catch (err) {
      console.error("Failed to load classes:", err);
    }
  };

  const fetchSections = async (classId) => {
    if (!classId) return;
    try {
      const { data } = await api.get(`/sections?classId=${classId}`);
      if (data.success) {
        const secList = data.data.sections || [];
        setSections(secList);
        if (secList.length > 0) {
          setSelectedSection(secList[0]._id);
        } else {
          setSelectedSection(null);
        }
      }
    } catch (err) {
      console.error("Failed to load sections:", err);
    }
  };

  const fetchSubjectContext = async () => {
    if (!canSubjectWise || !selectedYear || !selectedClass || !selectedSection) return;
    setSubjectsLoading(true);
    try {
      const { data } = await api.get(
        `/attendance/subject/context?academicYear=${selectedYear}&classId=${selectedClass}&sectionId=${selectedSection}`
      );
      if (data.success) {
        const list = data.data.subjects || [];
        setSubjectsList(list);
        if (list.length > 0) {
          const stillValid = list.find((s) => s._id === selectedSubject);
          const pick = stillValid || list.find((s) => s.canMark) || list[0];
          setSelectedSubject(pick._id);
          if (pick.periods?.length > 0) {
            setSelectedPeriod(pick.periods[0]);
          }
        } else {
          setSelectedSubject(null);
        }
      }
    } catch (err) {
      console.error("Failed to load subjects context:", err);
    } finally {
      setSubjectsLoading(false);
    }
  };

  useEffect(() => {
    fetchAcademicYears();
  }, []);

  useEffect(() => {
    if (selectedYear) fetchClasses(selectedYear);
  }, [selectedYear]);

  useEffect(() => {
    if (selectedClass) fetchSections(selectedClass);
  }, [selectedClass]);

  useEffect(() => {
    if (canSubjectWise && selectedYear && selectedClass && selectedSection) {
      fetchSubjectContext();
    }
  }, [canSubjectWise, selectedYear, selectedClass, selectedSection]);

  // Load Roster & Full-Day Attendance
  const loadFullDayRoster = async () => {
    if (!selectedYear || !selectedClass || !selectedSection) return;
    setSheetLoading(true);
    try {
      const studentRes = await api.get(
        `/students?academicYear=${selectedYear}&classId=${selectedClass}&sectionId=${selectedSection}&status=active`
      );
      const studentList = studentRes.data.data?.students || [];
      setRoster(studentList);

      let existingRecords = [];
      if (canFullDay) {
        const formattedDate = selectedDate.format("YYYY-MM-DD");
        const attRes = await api
          .get(
            `/attendance?academicYear=${selectedYear}&classId=${selectedClass}&sectionId=${selectedSection}&date=${formattedDate}`
          )
          .catch(() => ({ data: { data: { attendance: [] } } }));
        existingRecords = attRes.data?.data?.attendance || [];
      }

      const newAttMap = {};
      const newRemMap = {};
      studentList.forEach((s) => {
        const record = existingRecords.find(
          (r) => (r.student?._id || r.student) === s._id
        );
        newAttMap[s._id] = record ? record.status : "present";
        newRemMap[s._id] = record ? record.remarks || "" : "";
      });
      setAttendanceMap(newAttMap);
      setRemarksMap(newRemMap);
    } catch (err) {
      console.error("Failed to load roster:", err);
      message.error("Failed to load students for this class/section");
    } finally {
      setSheetLoading(false);
    }
  };

  // Load Subject-Wise Attendance for chosen Subject & Period
  const loadSubjectAttendanceSheet = async () => {
    if (!canSubjectWise || !selectedYear || !selectedClass || !selectedSection || !selectedSubject) {
      return;
    }
    try {
      const formattedDate = selectedDate.format("YYYY-MM-DD");
      const { data } = await api.get(
        `/attendance/subject?academicYear=${selectedYear}&classId=${selectedClass}&sectionId=${selectedSection}&subjectId=${selectedSubject}&date=${formattedDate}&period=${selectedPeriod}`
      );
      const existing = data?.data?.attendance || [];
      const newMap = {};
      const newRem = {};
      roster.forEach((s) => {
        const rec = existing.find((r) => (r.student?._id || r.student) === s._id);
        newMap[s._id] = rec ? rec.status : "present";
        newRem[s._id] = rec ? rec.remarks || "" : "";
      });
      setSubjAttendanceMap(newMap);
      setSubjRemarksMap(newRem);
    } catch (err) {
      console.error("Failed to load subject sheet:", err);
    }
  };

  useEffect(() => {
    if (selectedYear && selectedClass && selectedSection) {
      loadFullDayRoster();
    }
  }, [selectedYear, selectedClass, selectedSection, selectedDate, canFullDay]);

  useEffect(() => {
    if (canSubjectWise && roster.length > 0 && selectedSubject) {
      loadSubjectAttendanceSheet();
    }
  }, [canSubjectWise, roster, selectedSubject, selectedPeriod, selectedDate]);

  // History Fetchers
  const fetchFullDayHistory = async () => {
    if (!canFullDay || !selectedClass || !selectedSection) return;
    setHistoryLoading(true);
    try {
      const formattedDate = selectedDate.format("YYYY-MM-DD");
      const { data } = await api.get(
        `/attendance?classId=${selectedClass}&sectionId=${selectedSection}&date=${formattedDate}`
      );
      if (data.success) {
        setHistoryLogs(data.data.attendance || []);
      }
    } catch (err) {
      console.error("Failed to load full-day history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const fetchSubjectHistory = async () => {
    if (!canSubjectWise || !selectedClass || !selectedSection) return;
    setSubjHistoryLoading(true);
    try {
      const formattedDate = selectedDate.format("YYYY-MM-DD");
      const { data } = await api.get(
        `/attendance/subject?academicYear=${selectedYear}&classId=${selectedClass}&sectionId=${selectedSection}&date=${formattedDate}`
      );
      if (data.success) {
        setSubjHistoryLogs(data.data.attendance || []);
        setSubjSummaryStats(data.data.subjectSummary || []);
      }
    } catch (err) {
      console.error("Failed to load subject history:", err);
    } finally {
      setSubjHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (modeSection === "fullday" && fullDaySubTab === "history") {
      fetchFullDayHistory();
    }
  }, [modeSection, fullDaySubTab, selectedClass, selectedSection, selectedDate]);

  useEffect(() => {
    if (modeSection === "subject" && subjectSubTab === "history") {
      fetchSubjectHistory();
    }
  }, [modeSection, subjectSubTab, selectedClass, selectedSection, selectedDate]);

  // Submit Full Day Attendance
  const handleSubmitFullDay = async () => {
    if (!isClassTeacher) {
      message.error(
        "Access Denied: Only the designated Class Teacher can submit full-day attendance."
      );
      return;
    }
    if (roster.length === 0) {
      message.warning("No students in the roster to mark");
      return;
    }

    setSubmittingFullDay(true);
    try {
      const payload = {
        academicYear: selectedYear,
        date: selectedDate.format("YYYY-MM-DD"),
        classId: selectedClass,
        sectionId: selectedSection,
        attendance: roster.map((s) => ({
          studentId: s._id,
          status: attendanceMap[s._id] || "present",
          remarks: remarksMap[s._id] || "",
        })),
      };

      const { data } = await api.post("/attendance", payload);
      if (data.success) {
        message.success(data.message || "Full-day attendance recorded!");
        if (fullDaySubTab === "history") fetchFullDayHistory();
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to record full-day attendance");
    } finally {
      setSubmittingFullDay(false);
    }
  };

  // Submit Subject-Wise Attendance
  const handleSubmitSubject = async () => {
    if (!isSubjectTeacherAuthorized) {
      message.error(
        "Access Denied: Only the assigned Subject Teacher or Section Class Teacher can mark subject attendance."
      );
      return;
    }
    if (!selectedSubject || roster.length === 0) {
      message.warning("Select a valid subject with enrolled students");
      return;
    }

    setSubmittingSubject(true);
    try {
      const payload = {
        academicYear: selectedYear,
        date: selectedDate.format("YYYY-MM-DD"),
        classId: selectedClass,
        sectionId: selectedSection,
        subjectId: selectedSubject,
        period: selectedPeriod,
        attendance: roster.map((s) => ({
          studentId: s._id,
          status: subjAttendanceMap[s._id] || "present",
          remarks: subjRemarksMap[s._id] || "",
        })),
      };

      const { data } = await api.post("/attendance/subject", payload);
      if (data.success) {
        message.success(data.message || "Subject-wise attendance recorded!");
        if (subjectSubTab === "history") fetchSubjectHistory();
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Failed to record subject attendance"
      );
    } finally {
      setSubmittingSubject(false);
    }
  };

  const computeStatsFromMap = (mapObj) => {
    const total = roster.length;
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;

    roster.forEach((s) => {
      const st = mapObj[s._id] || "present";
      if (st === "present") present++;
      else if (st === "absent") absent++;
      else if (st === "late") late++;
      else if (st === "leave") leave++;
    });

    const percent = total > 0 ? Math.round(((present + late * 0.5) / total) * 100) : 0;
    return { total, present, absent, late, leave, percent };
  };

  const fullDayStats = computeStatsFromMap(attendanceMap);
  const subjectStats = computeStatsFromMap(subjAttendanceMap);

  const setAllStatus = (setter, prevMap, status) => {
    const updated = { ...prevMap };
    roster.forEach((s) => {
      updated[s._id] = status;
    });
    setter(updated);
  };

  const buildRosterColumns = (canEdit, mapState, setMapState, remState, setRemState) => [
    {
      title: "Roll No",
      dataIndex: "rollNumber",
      key: "rollNumber",
      width: 90,
      sorter: (a, b) => a.rollNumber - b.rollNumber,
      defaultSortOrder: "ascend",
      render: (r) => <Tag color="blue">{r}</Tag>,
    },
    {
      title: "Adm No",
      dataIndex: "admissionNumber",
      key: "admissionNumber",
      width: 140,
      render: (adm) => <Text code>{adm}</Text>,
    },
    {
      title: "Student Name",
      key: "name",
      render: (_, r) => (
        <Space>
          <UserOutlined style={{ color: "#1677ff" }} />
          <Text strong>
            {r.firstName} {r.lastName || ""}
          </Text>
        </Space>
      ),
    },
    {
      title: "Attendance Status",
      key: "status",
      width: 320,
      render: (_, r) => {
        const val = mapState[r._id] || "present";
        return (
          <Radio.Group
            disabled={!canEdit}
            value={val}
            onChange={(e) =>
              setMapState({
                ...mapState,
                [r._id]: e.target.value,
              })
            }
            buttonStyle="solid"
            size="middle"
          >
            <Radio.Button value="present" style={{ color: val === "present" ? "#fff" : "#52c41a" }}>
              Present
            </Radio.Button>
            <Radio.Button value="absent" style={{ color: val === "absent" ? "#fff" : "#ff4d4f" }}>
              Absent
            </Radio.Button>
            <Radio.Button value="late" style={{ color: val === "late" ? "#fff" : "#faad14" }}>
              Late
            </Radio.Button>
            <Radio.Button value="leave" style={{ color: val === "leave" ? "#fff" : "#1677ff" }}>
              Leave
            </Radio.Button>
          </Radio.Group>
        );
      },
    },
    {
      title: "Remarks / Reason",
      key: "remarks",
      render: (_, r) => (
        <Input
          disabled={!canEdit}
          placeholder={canEdit ? "Optional remark..." : "—"}
          value={remState[r._id] || ""}
          onChange={(e) =>
            setRemState({
              ...remState,
              [r._id]: e.target.value,
            })
          }
          maxLength={100}
        />
      ),
    },
  ];

  const historyColumns = [
    {
      title: "Student",
      key: "student",
      render: (_, r) => (
        <div>
          <Text strong>{r.student?.firstName} {r.student?.lastName || ""}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            Roll: {r.student?.rollNumber || "N/A"} | Adm: {r.student?.admissionNumber || "N/A"}
          </Text>
        </div>
      ),
    },
    {
      title: "Class & Section",
      key: "class",
      render: (_, r) => (
        <Tag color="cyan">
          {r.class?.name} - {r.section?.name}
        </Tag>
      ),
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
      render: (t) =>
        t ? (
          <Text>
            {t.firstName} {t.lastName || ""} ({t.employeeId})
          </Text>
        ) : (
          <Text type="secondary">N/A</Text>
        ),
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      key: "remarks",
      render: (rem) => rem || <Text type="secondary">—</Text>,
    },
  ];

  const subjectHistoryColumns = [
    ...historyColumns.slice(0, 2),
    {
      title: "Subject & Period",
      key: "subject",
      render: (_, r) => (
        <Space>
          <Tag color="geekblue">{r.subject?.name || "Subject"}</Tag>
          <Tag>P{r.period || 1}</Tag>
        </Space>
      ),
    },
    ...historyColumns.slice(2),
  ];

  const filteredFullDayHistory = historyLogs.filter((log) =>
    historyStatusFilter === "all" ? true : log.status === historyStatusFilter
  );

  const filteredSubjectHistory = subjHistoryLogs.filter((log) => {
    if (historyStatusFilter !== "all" && log.status !== historyStatusFilter) return false;
    return true;
  });

  if (!canFullDay && !canSubjectWise) {
    return (
      <Result
        status="403"
        title="Attendance Sub-Modules Disabled"
        subTitle="Both Full Day Attendance and Subject-Wise Attendance have been turned off for your school by the Super Admin."
      />
    );
  }

  const renderStatBar = (statsObj) => (
    <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
      <Col xs={12} sm={6} md={4}>
        <Card size="small" style={{ background: "#f8fafc", textAlign: "center" }}>
          <Statistic title="Total Students" value={statsObj.total} />
        </Card>
      </Col>
      <Col xs={12} sm={6} md={4}>
        <Card size="small" style={{ background: "#f6ffed", textAlign: "center" }}>
          <Statistic title="Present" value={statsObj.present} valueStyle={{ color: "#52c41a" }} />
        </Card>
      </Col>
      <Col xs={12} sm={6} md={4}>
        <Card size="small" style={{ background: "#fff1f0", textAlign: "center" }}>
          <Statistic title="Absent" value={statsObj.absent} valueStyle={{ color: "#ff4d4f" }} />
        </Card>
      </Col>
      <Col xs={12} sm={6} md={4}>
        <Card size="small" style={{ background: "#fffbe6", textAlign: "center" }}>
          <Statistic title="Late" value={statsObj.late} valueStyle={{ color: "#faad14" }} />
        </Card>
      </Col>
      <Col xs={12} sm={6} md={4}>
        <Card size="small" style={{ background: "#e6f4ff", textAlign: "center" }}>
          <Statistic title="Leave" value={statsObj.leave} valueStyle={{ color: "#1677ff" }} />
        </Card>
      </Col>
      <Col xs={12} sm={6} md={4}>
        <Card size="small" style={{ background: "#fafafa", textAlign: "center" }}>
          <Statistic
            title="Attendance Rate"
            value={`${statsObj.percent}%`}
            valueStyle={{ color: statsObj.percent >= 75 ? "#52c41a" : "#faad14" }}
          />
        </Card>
      </Col>
    </Row>
  );

  const topModeTabs = [
    canFullDay && {
      key: "fullday",
      label: (
        <span style={{ fontWeight: 600 }}>
          <CheckSquareOutlined /> 1. Full Day Attendance
        </span>
      ),
      children: (
        <Tabs
          activeKey={fullDaySubTab}
          onChange={setFullDaySubTab}
          items={[
            {
              key: "marking",
              label: (
                <span>
                  <CheckSquareOutlined /> Daily Roll Call Sheet
                </span>
              ),
              children: (
                <div>
                  {currentSectionObj && (
                    <Alert
                      type={isClassTeacher ? "success" : "info"}
                      showIcon
                      style={{ marginBottom: 16, borderRadius: 8 }}
                      message={
                        isClassTeacher
                          ? "Designated Class Teacher Access Verified"
                          : "Read-Only Full Day Attendance View"
                      }
                      description={
                        isClassTeacher
                          ? `You are the assigned Class Teacher for ${currentSectionObj.name}. You have authority to submit Full Day attendance.`
                          : `Only the designated Class Teacher (${getTeacherDisplayName(currentSectionObj.classTeacher)}) can mark Full Day attendance.`
                      }
                    />
                  )}

                  {renderStatBar(fullDayStats)}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 16,
                      flexWrap: "wrap",
                      gap: 8,
                    }}
                  >
                    <Space wrap>
                      <Text strong>Quick Actions:</Text>
                      <Button
                        size="small"
                        disabled={!isClassTeacher}
                        onClick={() => setAllStatus(setAttendanceMap, attendanceMap, "present")}
                      >
                        Mark All Present
                      </Button>
                      <Button
                        size="small"
                        disabled={!isClassTeacher}
                        onClick={() => setAllStatus(setAttendanceMap, attendanceMap, "absent")}
                      >
                        Mark All Absent
                      </Button>
                      <Button
                        size="small"
                        disabled={!isClassTeacher}
                        onClick={() => setAllStatus(setAttendanceMap, attendanceMap, "late")}
                      >
                        Mark All Late
                      </Button>
                    </Space>

                    {isClassTeacher ? (
                      <Button
                        type="primary"
                        icon={<SaveOutlined />}
                        onClick={handleSubmitFullDay}
                        loading={submittingFullDay}
                      >
                        Submit Full Day Attendance
                      </Button>
                    ) : (
                      <Tooltip
                        title={`Only designated Class Teacher (${getTeacherDisplayName(currentSectionObj?.classTeacher)}) can submit Full Day attendance.`}
                      >
                        <span>
                          <Button disabled icon={<SaveOutlined />}>
                            Submit Full Day Attendance (Read-Only)
                          </Button>
                        </span>
                      </Tooltip>
                    )}
                  </div>

                  <Table
                    columns={buildRosterColumns(
                      isClassTeacher,
                      attendanceMap,
                      setAttendanceMap,
                      remarksMap,
                      setRemarksMap
                    )}
                    dataSource={roster}
                    rowKey="_id"
                    loading={sheetLoading}
                    pagination={false}
                  />
                </div>
              ),
            },
            canHistory && {
              key: "history",
              label: (
                <span>
                  <HistoryOutlined /> Full Day History Logs
                </span>
              ),
              children: (
                <div>
                  <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
                    <Col>
                      <Space>
                        <Select
                          value={historyStatusFilter}
                          onChange={setHistoryStatusFilter}
                          style={{ width: 160 }}
                        >
                          <Option value="all">All Statuses</Option>
                          <Option value="present">Present Only</Option>
                          <Option value="absent">Absent Only</Option>
                          <Option value="late">Late Only</Option>
                          <Option value="leave">On Leave Only</Option>
                        </Select>
                        <Button icon={<ReloadOutlined />} onClick={fetchFullDayHistory}>
                          Refresh
                        </Button>
                      </Space>
                    </Col>
                    <Col>
                      <Text type="secondary">
                        Showing {filteredFullDayHistory.length} records for {selectedDate.format("DD MMM YYYY")}
                      </Text>
                    </Col>
                  </Row>

                  <Table
                    columns={historyColumns}
                    dataSource={filteredFullDayHistory}
                    rowKey="_id"
                    loading={historyLoading}
                    pagination={{ pageSize: 15 }}
                  />
                </div>
              ),
            },
          ].filter(Boolean)}
        />
      ),
    },
    canSubjectWise && {
      key: "subject",
      label: (
        <span style={{ fontWeight: 600 }}>
          <BookOutlined /> 2. Subject-Wise Attendance
        </span>
      ),
      children: (
        <div>
          {/* Subject & Period Selector Bar */}
          <Card
            size="small"
            style={{
              marginBottom: 16,
              background: "#f0f7ff",
              borderColor: "#bae0ff",
              borderRadius: 8,
            }}
          >
            <Row gutter={[16, 12]} align="middle">
              <Col xs={24} md={12}>
                <Text strong style={{ display: "block", marginBottom: 4 }}>
                  Select Subject:
                </Text>
                <Select
                  style={{ width: "100%" }}
                  loading={subjectsLoading}
                  value={selectedSubject}
                  onChange={(val) => {
                    setSelectedSubject(val);
                    const found = subjectsList.find((s) => s._id === val);
                    if (found?.periods?.length > 0) setSelectedPeriod(found.periods[0]);
                  }}
                  placeholder="Select Subject"
                >
                  {subjectsList.map((subj) => (
                    <Option key={subj._id} value={subj._id}>
                      {subj.name} ({subj.code})
                      {subj.assignedTeacher
                        ? ` • Teacher: ${subj.assignedTeacher.firstName} ${subj.assignedTeacher.lastName || ""}`
                        : ""}
                      {subj.canMark ? " ✓" : ""}
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col xs={24} md={6}>
                <Text strong style={{ display: "block", marginBottom: 4 }}>
                  Lecture / Period No:
                </Text>
                <Select
                  style={{ width: "100%" }}
                  value={selectedPeriod}
                  onChange={setSelectedPeriod}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                    <Option key={p} value={p}>
                      Period {p}
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col xs={24} md={6} style={{ textAlign: "right" }}>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={() => {
                    fetchSubjectContext();
                    loadSubjectAttendanceSheet();
                  }}
                >
                  Reload Subject Sheet
                </Button>
              </Col>
            </Row>
          </Card>

          <Tabs
            activeKey={subjectSubTab}
            onChange={setSubjectSubTab}
            items={[
              {
                key: "marking",
                label: (
                  <span>
                    <BookOutlined /> Subject Roll Call Sheet
                  </span>
                ),
                children: (
                  <div>
                    {currentSubjectObj && (
                      <Alert
                        type={isSubjectTeacherAuthorized ? "success" : "info"}
                        showIcon
                        style={{ marginBottom: 16, borderRadius: 8 }}
                        message={
                          isSubjectTeacherAuthorized
                            ? `Authorized for ${currentSubjectObj.name} (Period ${selectedPeriod})`
                            : `Read-Only Subject View — ${currentSubjectObj.name}`
                        }
                        description={
                          isSubjectTeacherAuthorized
                            ? "You are authorized as the Subject Teacher or Section Class Teacher to submit attendance for this lecture."
                            : `Only the assigned Subject Teacher (${
                                currentSubjectObj.assignedTeacher
                                  ? `${currentSubjectObj.assignedTeacher.firstName} ${currentSubjectObj.assignedTeacher.lastName || ""}`
                                  : "Assigned Subject Faculty"
                              }) or Class Teacher can submit subject-wise attendance.`
                        }
                      />
                    )}

                    {renderStatBar(subjectStats)}

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 16,
                        flexWrap: "wrap",
                        gap: 8,
                      }}
                    >
                      <Space wrap>
                        <Text strong>Quick Actions:</Text>
                        <Button
                          size="small"
                          disabled={!isSubjectTeacherAuthorized}
                          onClick={() =>
                            setAllStatus(setSubjAttendanceMap, subjAttendanceMap, "present")
                          }
                        >
                          Mark All Present
                        </Button>
                        <Button
                          size="small"
                          disabled={!isSubjectTeacherAuthorized}
                          onClick={() =>
                            setAllStatus(setSubjAttendanceMap, subjAttendanceMap, "absent")
                          }
                        >
                          Mark All Absent
                        </Button>
                        <Button
                          size="small"
                          disabled={!isSubjectTeacherAuthorized}
                          onClick={() =>
                            setAllStatus(setSubjAttendanceMap, subjAttendanceMap, "late")
                          }
                        >
                          Mark All Late
                        </Button>
                      </Space>

                      {isSubjectTeacherAuthorized ? (
                        <Button
                          type="primary"
                          icon={<SaveOutlined />}
                          onClick={handleSubmitSubject}
                          loading={submittingSubject}
                        >
                          Submit {currentSubjectObj?.name || "Subject"} Attendance
                        </Button>
                      ) : (
                        <Tooltip title="Only the assigned Subject Teacher or Section Class Teacher can submit subject attendance.">
                          <span>
                            <Button disabled icon={<SaveOutlined />}>
                              Submit Subject Attendance (Read-Only)
                            </Button>
                          </span>
                        </Tooltip>
                      )}
                    </div>

                    <Table
                      columns={buildRosterColumns(
                        isSubjectTeacherAuthorized,
                        subjAttendanceMap,
                        setSubjAttendanceMap,
                        subjRemarksMap,
                        setSubjRemarksMap
                      )}
                      dataSource={roster}
                      rowKey="_id"
                      loading={sheetLoading}
                      pagination={false}
                    />
                  </div>
                ),
              },
              canHistory && {
                key: "history",
                label: (
                  <span>
                    <HistoryOutlined /> Subject History & Analytics
                  </span>
                ),
                children: (
                  <div>
                    {subjSummaryStats.length > 0 && (
                      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                        {subjSummaryStats.map((st) => (
                          <Col xs={12} sm={8} md={6} key={st.subjectId}>
                            <Card size="small" style={{ borderRadius: 8 }}>
                              <Text strong>{st.subjectName}</Text>
                              <br />
                              <Tag color={st.percentage >= 75 ? "success" : "warning"}>
                                {st.percentage}% ({st.present}/{st.total})
                              </Tag>
                            </Card>
                          </Col>
                        ))}
                      </Row>
                    )}

                    <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
                      <Col>
                        <Space>
                          <Select
                            value={historyStatusFilter}
                            onChange={setHistoryStatusFilter}
                            style={{ width: 160 }}
                          >
                            <Option value="all">All Statuses</Option>
                            <Option value="present">Present Only</Option>
                            <Option value="absent">Absent Only</Option>
                            <Option value="late">Late Only</Option>
                            <Option value="leave">On Leave Only</Option>
                          </Select>
                          <Button icon={<ReloadOutlined />} onClick={fetchSubjectHistory}>
                            Refresh
                          </Button>
                        </Space>
                      </Col>
                      <Col>
                        <Text type="secondary">
                          Showing {filteredSubjectHistory.length} subject lecture records for {selectedDate.format("DD MMM YYYY")}
                        </Text>
                      </Col>
                    </Row>

                    <Table
                      columns={subjectHistoryColumns}
                      dataSource={filteredSubjectHistory}
                      rowKey="_id"
                      loading={subjHistoryLoading}
                      pagination={{ pageSize: 15 }}
                    />
                  </div>
                ),
              },
            ].filter(Boolean)}
          />
        </div>
      ),
    },
  ].filter(Boolean);

  const activeModeKey = topModeTabs.some((t) => t.key === modeSection)
    ? modeSection
    : topModeTabs[0]?.key;

  return (
    <div style={{ maxWidth: 1320, margin: "0 auto" }}>
      {/* Top Banner */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 20,
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
            <CheckSquareOutlined style={{ color: "#1677ff" }} /> Attendance Management System
          </Title>
          <Text type="secondary">
            Manage Full Day Class-Teacher roll calls and Subject-Wise period attendance logs.
          </Text>
        </div>
        <Space wrap>
          {canFullDay && <Tag color="blue">Full Day Enabled</Tag>}
          {canSubjectWise && <Tag color="geekblue">Subject-Wise Enabled</Tag>}
          <Button icon={<ReloadOutlined />} onClick={loadFullDayRoster} loading={sheetLoading}>
            Refresh Roster
          </Button>
        </Space>
      </div>

      {/* Filter Selection Panel */}
      <Card bordered={false} style={{ marginBottom: 20, boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={6}>
            <Text strong style={{ display: "block", marginBottom: 6 }}>
              Academic Session:
            </Text>
            <Select
              style={{ width: "100%" }}
              value={selectedYear}
              onChange={setSelectedYear}
              placeholder="Select Session"
            >
              {academicYears.map((y) => (
                <Option key={y._id} value={y._id}>
                  {y.name} {y.isCurrent ? "(Current)" : ""}
                </Option>
              ))}
            </Select>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Text strong style={{ display: "block", marginBottom: 6 }}>
              Grade / Class:
            </Text>
            <Select
              style={{ width: "100%" }}
              value={selectedClass}
              onChange={(val) => {
                setSelectedClass(val);
                setSelectedSection(null);
              }}
              placeholder="Select Class"
            >
              {classes.map((c) => (
                <Option key={c._id} value={c._id}>
                  {c.name} ({c.code})
                </Option>
              ))}
            </Select>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Text strong style={{ display: "block", marginBottom: 6 }}>
              Section / Division:
            </Text>
            <Select
              style={{ width: "100%" }}
              value={selectedSection}
              onChange={setSelectedSection}
              placeholder="Select Section"
              disabled={sections.length === 0}
            >
              {sections.map((s) => (
                <Option key={s._id} value={s._id}>
                  {s.name} ({s.code})
                  {s.classTeacher ? ` • CT: ${getTeacherDisplayName(s.classTeacher)}` : ""}
                </Option>
              ))}
            </Select>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Text strong style={{ display: "block", marginBottom: 6 }}>
              Attendance Date:
            </Text>
            <DatePicker
              style={{ width: "100%" }}
              value={selectedDate}
              onChange={(d) => setSelectedDate(d || dayjs())}
              format="DD MMM YYYY"
              allowClear={false}
            />
          </Col>
        </Row>
      </Card>

      {/* Main Sub-Sections Container: Full Day vs Subject-Wise */}
      <Card bordered={false} style={{ boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
        <Tabs
          activeKey={activeModeKey}
          onChange={setModeSection}
          type="card"
          size="large"
          items={topModeTabs}
        />
      </Card>
    </div>
  );
}

// ==========================================
// 3. MAIN ATTENDANCE PAGE DISPATCHER
// ==========================================
export default function AttendancePage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: 400,
          background: "#fff",
          borderRadius: 12,
        }}
      >
        <Spin size="large" tip="Loading attendance workspace..." />
      </div>
    );
  }

  if (user?.role === "student") {
    return <StudentAttendanceView user={user} />;
  }

  if (user?.role === "parent") {
    return <ParentAttendanceView user={user} />;
  }

  return <AdminTeacherAttendanceView user={user} />;
}
