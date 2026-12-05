"use client";

import React, { useState, useEffect } from "react";
import {
  Layout,
  Menu,
  Button,
  Avatar,
  Dropdown,
  Typography,
  Tag,
  Space,
  Spin,
  Modal,
  Form,
  Input,
  message,
  Result,
} from "antd";
import {
  DashboardOutlined,
  UserOutlined,
  TeamOutlined,
  BookOutlined,
  CalendarOutlined,
  ScheduleOutlined,
  DollarOutlined,
  FileTextOutlined,
  NotificationOutlined,
  SettingOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  BankOutlined,
  CheckSquareOutlined,
  IdcardOutlined,
  LineChartOutlined,
  SolutionOutlined,
  WhatsAppOutlined,
  MessageOutlined,
  CarOutlined,
  KeyOutlined,
  CloudUploadOutlined,
  CrownOutlined,
} from "@ant-design/icons";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import NotificationBell from "@/components/NotificationBell";
import api from "@/lib/api";
import { getRequiredFeatureForPath } from "@/config/features";

const { Header, Sider, Content } = Layout;
const { Text, Title } = Typography;

export default function DashboardLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [changePasswordLoading, setChangePasswordLoading] = useState(false);
  const [passwordForm] = Form.useForm();
  const { user, loading, logout, isFeatureEnabled } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const handleChangePassword = async (values) => {
    setChangePasswordLoading(true);
    try {
      const { data } = await api.put("/auth/change-password", {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      if (data.success) {
        message.success("Password changed successfully!");
        setChangePasswordOpen(false);
        passwordForm.resetFields();
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to change password");
    } finally {
      setChangePasswordLoading(false);
    }
  };

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f0f2f5",
        }}
      >
        <Space orientation="vertical" align="center">
          <Spin size="large" />
          <Text type="secondary">Loading ERP Workspace...</Text>
        </Space>
      </div>
    );
  }

  const role = user.role;

  // Build role-tailored & feature-gated navigation menu
  const getMenuItems = () => {
    if (role === "super_admin") {
      return [
        {
          key: "/dashboard/super-admin",
          icon: <CrownOutlined style={{ color: "#faad14" }} />,
          label: <Link href="/dashboard/super-admin">Schools & Feature Control</Link>,
        },
        {
          key: "/dashboard/super-admin/subscriptions",
          icon: <DollarOutlined style={{ color: "#10b981" }} />,
          label: (
            <Link href="/dashboard/super-admin/subscriptions">
              Subscriptions & Billing
            </Link>
          ),
        },
        {
          key: "/dashboard",
          icon: <DashboardOutlined />,
          label: <Link href="/dashboard">Platform Overview</Link>,
        },
      ];
    }

    const items = [
      {
        key: "/dashboard",
        icon: <DashboardOutlined />,
        label: <Link href="/dashboard">Dashboard</Link>,
      },
    ];

    if (["chairman", "principal", "admin"].includes(role)) {
      const academicChildren = [
        isFeatureEnabled("academics", "academicYears") && {
          key: "/dashboard/academic-years",
          label: <Link href="/dashboard/academic-years">Academic Sessions</Link>,
        },
        isFeatureEnabled("academics", "classesSections") && {
          key: "/dashboard/classes",
          label: <Link href="/dashboard/classes">Classes & Sections</Link>,
        },
        isFeatureEnabled("academics", "subjects") && {
          key: "/dashboard/subjects",
          label: <Link href="/dashboard/subjects">Subjects Master</Link>,
        },
        isFeatureEnabled("academics", "timetable") && {
          key: "/dashboard/timetable",
          label: <Link href="/dashboard/timetable">Timetable Schedule</Link>,
        },
      ].filter(Boolean);

      if (academicChildren.length > 0) {
        items.push({
          key: "academics-sub",
          icon: <BookOutlined />,
          label: "Academics",
          children: academicChildren,
        });
      }

      const peopleChildren = [
        isFeatureEnabled("students") && {
          key: "/dashboard/students",
          icon: <UserOutlined />,
          label: <Link href="/dashboard/students">Students</Link>,
        },
        isFeatureEnabled("teachers", "teacherManagement") && {
          key: "/dashboard/teachers",
          icon: <IdcardOutlined />,
          label: <Link href="/dashboard/teachers">Teachers & Faculty</Link>,
        },
        isFeatureEnabled("teachers", "staffManagement") && {
          key: "/dashboard/staff",
          icon: <SolutionOutlined />,
          label: <Link href="/dashboard/staff">Staff & Accounts</Link>,
        },
        isFeatureEnabled("parents", "parentDirectory") && {
          key: "/dashboard/parents",
          icon: <TeamOutlined />,
          label: <Link href="/dashboard/parents">Parents</Link>,
        },
      ].filter(Boolean);

      if (peopleChildren.length > 0) {
        items.push({
          key: "people-sub",
          icon: <TeamOutlined />,
          label: "People Directory",
          children: peopleChildren,
        });
      }

      if (isFeatureEnabled("attendance")) {
        const attendanceChildren = [];
        if (isFeatureEnabled("attendance", "fullDayAttendance")) {
          attendanceChildren.push({
            key: "/dashboard/attendance/daily",
            label: <Link href="/dashboard/attendance/daily">Daily Roll Call</Link>,
          });
        }
        if (isFeatureEnabled("attendance", "subjectWiseAttendance")) {
          attendanceChildren.push({
            key: "/dashboard/attendance/lectures",
            label: (
              <Link href="/dashboard/attendance/lectures">
                Lecture & Subject Log
              </Link>
            ),
          });
        }
        if (attendanceChildren.length > 0) {
          items.push({
            key: "attendance-sub",
            icon: <CheckSquareOutlined />,
            label: "Attendance",
            children: attendanceChildren,
          });
        }
      }
      if (isFeatureEnabled("exams")) {
        items.push({
          key: "/dashboard/exams",
          icon: <CalendarOutlined />,
          label: <Link href="/dashboard/exams">Exams & Results</Link>,
        });
      }
      if (isFeatureEnabled("fees")) {
        items.push({
          key: "/dashboard/fees",
          icon: <DollarOutlined />,
          label: <Link href="/dashboard/fees">Fee Management</Link>,
        });
      }
      if (isFeatureEnabled("transport")) {
        items.push({
          key: "/dashboard/transport",
          icon: <CarOutlined />,
          label: <Link href="/dashboard/transport">Transport Services</Link>,
        });
      }
      if (isFeatureEnabled("leaves")) {
        items.push({
          key: "/dashboard/leaves",
          icon: <ScheduleOutlined />,
          label: <Link href="/dashboard/leaves">Leave Requests</Link>,
        });
      }
      if (isFeatureEnabled("notices", "noticeBoard")) {
        items.push({
          key: "/dashboard/notices",
          icon: <NotificationOutlined />,
          label: <Link href="/dashboard/notices">Notice Board</Link>,
        });
      }
      if (isFeatureEnabled("whatsapp")) {
        items.push({
          key: "/dashboard/whatsapp",
          icon: <WhatsAppOutlined style={{ color: "#25D366" }} />,
          label: <Link href="/dashboard/whatsapp">WhatsApp Broadcasts</Link>,
        });
      }
      if (isFeatureEnabled("reports")) {
        items.push({
          key: "/dashboard/reports",
          icon: <LineChartOutlined />,
          label: <Link href="/dashboard/reports">Analytics & Reports</Link>,
        });
      }
      if (isFeatureEnabled("bulkImport")) {
        items.push({
          key: "/dashboard/import",
          icon: <CloudUploadOutlined />,
          label: <Link href="/dashboard/import">Data Import Center</Link>,
        });
      }
    } else if (role === "accountant") {
      if (isFeatureEnabled("fees")) {
        items.push({
          key: "/dashboard/fees",
          icon: <DollarOutlined />,
          label: <Link href="/dashboard/fees">Fee Structures & Dues</Link>,
        });
      }
      if (isFeatureEnabled("fees", "paymentHistory")) {
        items.push({
          key: "/dashboard/fees/payments",
          icon: <FileTextOutlined />,
          label: <Link href="/dashboard/fees/payments">Payment Receipts</Link>,
        });
      }
      if (isFeatureEnabled("transport")) {
        items.push({
          key: "/dashboard/transport",
          icon: <CarOutlined />,
          label: <Link href="/dashboard/transport">Transport Allocations</Link>,
        });
      }
      if (isFeatureEnabled("students")) {
        items.push({
          key: "/dashboard/students",
          icon: <UserOutlined />,
          label: <Link href="/dashboard/students">Student Directory</Link>,
        });
      }
      if (isFeatureEnabled("whatsapp")) {
        items.push({
          key: "/dashboard/whatsapp",
          icon: <WhatsAppOutlined style={{ color: "#25D366" }} />,
          label: <Link href="/dashboard/whatsapp">WhatsApp & Reminders</Link>,
        });
      }
      if (isFeatureEnabled("reports")) {
        items.push({
          key: "/dashboard/reports",
          icon: <LineChartOutlined />,
          label: <Link href="/dashboard/reports">Financial Reports</Link>,
        });
      }
      if (isFeatureEnabled("notices", "noticeBoard")) {
        items.push({
          key: "/dashboard/notices",
          icon: <NotificationOutlined />,
          label: <Link href="/dashboard/notices">Notice Board</Link>,
        });
      }
    } else if (role === "teacher") {
      if (isFeatureEnabled("students")) {
        items.push({
          key: "/dashboard/students",
          icon: <UserOutlined />,
          label: <Link href="/dashboard/students">Student Directory</Link>,
        });
      }
      if (isFeatureEnabled("attendance")) {
        const attendanceChildren = [];
        if (isFeatureEnabled("attendance", "fullDayAttendance")) {
          attendanceChildren.push({
            key: "/dashboard/attendance/daily",
            label: <Link href="/dashboard/attendance/daily">Daily Roll Call</Link>,
          });
        }
        if (isFeatureEnabled("attendance", "subjectWiseAttendance")) {
          attendanceChildren.push({
            key: "/dashboard/attendance/lectures",
            label: (
              <Link href="/dashboard/attendance/lectures">
                Lecture & Subject Log
              </Link>
            ),
          });
        }
        if (attendanceChildren.length > 0) {
          items.push({
            key: "attendance-sub",
            icon: <CheckSquareOutlined />,
            label: "Attendance",
            children: attendanceChildren,
          });
        }
      }
      if (isFeatureEnabled("exams", "marksEntry")) {
        items.push({
          key: "/dashboard/results",
          icon: <CalendarOutlined />,
          label: <Link href="/dashboard/results">Enter Exam Marks</Link>,
        });
      }
      if (isFeatureEnabled("academics", "timetable")) {
        items.push({
          key: "/dashboard/timetable",
          icon: <ScheduleOutlined />,
          label: <Link href="/dashboard/timetable">My Timetable</Link>,
        });
      }
      if (isFeatureEnabled("leaves", "applyLeave")) {
        items.push({
          key: "/dashboard/leaves",
          icon: <FileTextOutlined />,
          label: <Link href="/dashboard/leaves">Apply For Leave</Link>,
        });
      }
      if (isFeatureEnabled("whatsapp")) {
        items.push({
          key: "/dashboard/whatsapp",
          icon: <WhatsAppOutlined style={{ color: "#25D366" }} />,
          label: <Link href="/dashboard/whatsapp">WhatsApp Messages</Link>,
        });
      }
      if (isFeatureEnabled("notices", "noticeBoard")) {
        items.push({
          key: "/dashboard/notices",
          icon: <NotificationOutlined />,
          label: <Link href="/dashboard/notices">School Notices</Link>,
        });
      }
    } else if (role === "parent") {
      if (isFeatureEnabled("parents", "multiChildMonitor")) {
        items.push({
          key: "/dashboard/my-children",
          icon: <UserOutlined />,
          label: <Link href="/dashboard/my-children">My Children</Link>,
        });
      }
      if (isFeatureEnabled("transport", "selfServiceTransport")) {
        items.push({
          key: "/dashboard/transport",
          icon: <CarOutlined />,
          label: <Link href="/dashboard/transport">Bus & Transport</Link>,
        });
      }
      if (isFeatureEnabled("attendance", "studentParentView")) {
        const attendanceChildren = [];
        if (isFeatureEnabled("attendance", "fullDayAttendance")) {
          attendanceChildren.push({
            key: "/dashboard/attendance/daily",
            label: <Link href="/dashboard/attendance/daily">Daily Roll Call</Link>,
          });
        }
        if (isFeatureEnabled("attendance", "subjectWiseAttendance")) {
          attendanceChildren.push({
            key: "/dashboard/attendance/lectures",
            label: (
              <Link href="/dashboard/attendance/lectures">
                Lecture & Subject Log
              </Link>
            ),
          });
        }
        if (attendanceChildren.length > 0) {
          items.push({
            key: "attendance-sub",
            icon: <CheckSquareOutlined />,
            label: "Attendance",
            children: attendanceChildren,
          });
        }
      }
      if (isFeatureEnabled("fees")) {
        items.push({
          key: "/dashboard/fees",
          icon: <DollarOutlined />,
          label: <Link href="/dashboard/fees">Child Fee Dues</Link>,
        });
      }
      if (isFeatureEnabled("exams", "reportCards")) {
        items.push({
          key: "/dashboard/results",
          icon: <CalendarOutlined />,
          label: <Link href="/dashboard/results">Report Cards</Link>,
        });
      }
      if (isFeatureEnabled("notices", "noticeBoard")) {
        items.push({
          key: "/dashboard/notices",
          icon: <NotificationOutlined />,
          label: <Link href="/dashboard/notices">School Notices</Link>,
        });
      }
    } else if (role === "student") {
      if (isFeatureEnabled("transport", "selfServiceTransport")) {
        items.push({
          key: "/dashboard/transport",
          icon: <CarOutlined />,
          label: <Link href="/dashboard/transport">My School Bus</Link>,
        });
      }
      if (isFeatureEnabled("attendance", "studentParentView")) {
        const attendanceChildren = [];
        if (isFeatureEnabled("attendance", "fullDayAttendance")) {
          attendanceChildren.push({
            key: "/dashboard/attendance/daily",
            label: <Link href="/dashboard/attendance/daily">Daily Roll Call</Link>,
          });
        }
        if (isFeatureEnabled("attendance", "subjectWiseAttendance")) {
          attendanceChildren.push({
            key: "/dashboard/attendance/lectures",
            label: (
              <Link href="/dashboard/attendance/lectures">
                Lecture & Subject Log
              </Link>
            ),
          });
        }
        if (attendanceChildren.length > 0) {
          items.push({
            key: "attendance-sub",
            icon: <CheckSquareOutlined />,
            label: "Attendance",
            children: attendanceChildren,
          });
        }
      }
      if (isFeatureEnabled("academics", "timetable")) {
        items.push({
          key: "/dashboard/timetable",
          icon: <ScheduleOutlined />,
          label: <Link href="/dashboard/timetable">Class Schedule</Link>,
        });
      }
      if (isFeatureEnabled("exams")) {
        items.push({
          key: "/dashboard/results",
          icon: <CalendarOutlined />,
          label: <Link href="/dashboard/results">Exam Results</Link>,
        });
      }
      if (isFeatureEnabled("notices", "noticeBoard")) {
        items.push({
          key: "/dashboard/notices",
          icon: <NotificationOutlined />,
          label: <Link href="/dashboard/notices">Notice Board</Link>,
        });
      }
    }

    return items;
  };

  const userMenu = {
    items: [
      {
        key: "info",
        label: (
          <div style={{ padding: "4px 8px" }}>
            <Text strong>{user.name}</Text>
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {user.username ? `@${user.username} • ` : ""}{user.email}
            </Text>
          </div>
        ),
      },
      { type: "divider" },
      {
        key: "change-password",
        icon: <KeyOutlined />,
        label: "Change Password",
        onClick: () => {
          passwordForm.resetFields();
          setChangePasswordOpen(true);
        },
      },
      { type: "divider" },
      {
        key: "logout",
        icon: <LogoutOutlined />,
        danger: true,
        label: "Sign Out",
        onClick: logout,
      },
    ],
  };

  const roleColorMap = {
    super_admin: "gold",
    chairman: "purple",
    principal: "geekblue",
    admin: "blue",
    accountant: "green",
    teacher: "cyan",
    parent: "orange",
    student: "magenta",
  };

  const requiredFeat = getRequiredFeatureForPath(pathname);
  const isRouteBlockedByFeature =
    role !== "super_admin" &&
    requiredFeat &&
    !isFeatureEnabled(requiredFeat.feature, requiredFeat.subFeature);

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        trigger={null}
        width={240}
        style={{
          overflow: "auto",
          height: "100vh",
          position: "sticky",
          top: 0,
          left: 0,
          zIndex: 10,
        }}
      >
        <div
          style={{
            height: 64,
            display: "flex",
            alignItems: "center",
            padding: collapsed ? "0 20px" : "0 20px",
            background: "#002140",
            color: "#fff",
            gap: 12,
          }}
        >
          <BankOutlined style={{ fontSize: 24, color: "#1677ff" }} />
          {!collapsed && (
            <div style={{ overflow: "hidden" }}>
              <Title
                level={5}
                style={{
                  color: "#fff",
                  margin: 0,
                  whiteSpace: "nowrap",
                  textOverflow: "ellipsis",
                  overflow: "hidden",
                }}
              >
                {role === "super_admin" ? "Super Admin ERP" : user.school?.name || "School ERP"}
              </Title>
              {role === "super_admin" ? (
                <Text style={{ color: "#fbbf24", fontSize: 11 }}>
                  PLATFORM CONSOLE
                </Text>
              ) : user.school?.code ? (
                <Text style={{ color: "#9ca3af", fontSize: 11 }}>
                  CODE: {user.school.code}
                </Text>
              ) : null}
            </div>
          )}
        </div>

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[pathname]}
          defaultOpenKeys={
            pathname?.startsWith("/dashboard/attendance") ? ["attendance-sub"] : []
          }
          items={getMenuItems()}
          style={{ borderRight: 0, marginTop: 8 }}
        />
      </Sider>

      <Layout style={{ minWidth: 0 }}>
        <Header
          style={{
            padding: "0 24px",
            background: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 1px 4px rgba(0,21,41,.08)",
            position: "sticky",
            top: 0,
            zIndex: 9,
          }}
        >
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            style={{ fontSize: 16, width: 44, height: 44 }}
          />

          <Space size="middle" align="center">
            {role === "super_admin" ? (
              <Tag color="gold" icon={<CrownOutlined />} style={{ fontSize: 13, padding: "2px 10px", borderRadius: 12, fontWeight: 600 }}>
                SUPER ADMIN CONSOLE
              </Tag>
            ) : (
              user.school?.name && (
                <Tag color="blue" style={{ fontSize: 13, padding: "2px 10px", borderRadius: 12 }}>
                  {user.school.name}
                </Tag>
              )
            )}

            {role !== "super_admin" && isFeatureEnabled("notices", "inAppNotifications") && (
              <NotificationBell />
            )}

            <Dropdown menu={userMenu} placement="bottomRight">
              <Space
                style={{
                  cursor: "pointer",
                  padding: "4px 8px",
                  borderRadius: 6,
                  transition: "background 0.2s",
                }}
              >
                <Avatar
                  style={{ backgroundColor: "#1677ff" }}
                  icon={<UserOutlined />}
                >
                  {user.name?.[0]?.toUpperCase()}
                </Avatar>
                <div style={{ lineHeight: 1.2, textAlign: "left" }}>
                  <Text strong style={{ fontSize: 13 }}>
                    {user.name}
                  </Text>
                  <br />
                  <Tag
                    color={roleColorMap[user.role] || "default"}
                    style={{
                      fontSize: 10,
                      margin: 0,
                      textTransform: "uppercase",
                      padding: "0 4px",
                    }}
                  >
                    {user.role}
                  </Tag>
                </div>
              </Space>
            </Dropdown>
          </Space>
        </Header>

        <Content
          style={{
            margin: "24px",
            minHeight: 280,
            minWidth: 0,
          }}
        >
          {isRouteBlockedByFeature ? (
            <Result
              status="403"
              title="Module Disabled For Your School"
              subTitle="This feature or sub-feature has been turned off for your institution by the Platform Super Admin. Contact your administrator if you need access."
              extra={
                <Link href="/dashboard">
                  <Button type="primary">Return to Dashboard</Button>
                </Link>
              }
            />
          ) : (
            children
          )}
        </Content>
      </Layout>

      {/* Universal Change Password Modal */}
      <Modal
        title={
          <Space>
            <KeyOutlined style={{ color: "#1677ff" }} />
            <span>Change Account Password</span>
          </Space>
        }
        open={changePasswordOpen}
        onCancel={() => {
          setChangePasswordOpen(false);
          passwordForm.resetFields();
        }}
        footer={null}
        destroyOnClose
      >
        <div style={{ marginBottom: 16 }}>
          <Text type="secondary">
            Update your login credentials. You will need your current password to set a new password.
          </Text>
        </div>
        <Form
          form={passwordForm}
          layout="vertical"
          onFinish={handleChangePassword}
          requiredMark={false}
        >
          <Form.Item
            name="currentPassword"
            label="Current Password"
            rules={[{ required: true, message: "Please enter your current password" }]}
          >
            <Input.Password placeholder="Enter current password" />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label="New Password"
            rules={[
              { required: true, message: "Please enter your new password" },
              { min: 6, message: "Password must be at least 6 characters" },
            ]}
          >
            <Input.Password placeholder="At least 6 characters" />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Confirm New Password"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Please confirm your new password" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("The two passwords do not match!"));
                },
              }),
            ]}
          >
            <Input.Password placeholder="Re-enter new password" />
          </Form.Item>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 24 }}>
            <Button
              onClick={() => {
                setChangePasswordOpen(false);
                passwordForm.resetFields();
              }}
            >
              Cancel
            </Button>
            <Button type="primary" htmlType="submit" loading={changePasswordLoading}>
              Update Password
            </Button>
          </div>
        </Form>
      </Modal>
    </Layout>
  );
}
