"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Card,
  Row,
  Col,
  Statistic,
  Table,
  Tag,
  Button,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  AutoComplete,
  DatePicker,
  Switch,
  Tabs,
  Typography,
  Progress,
  Tooltip,
  Popconfirm,
  Result,
  Spin,
  Divider,
  Alert,
  message,
} from "antd";
import {
  DollarOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  BankOutlined,
  EditOutlined,
  DeleteOutlined,
  FileTextOutlined,
  PrinterOutlined,
  CreditCardOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;

const CYCLE_LABELS = {
  monthly: "Monthly",
  quarterly: "Quarterly (3 Mo)",
  half_yearly: "Half-Yearly (6 Mo)",
  yearly: "Yearly (12 Mo)",
  trial: "14-Day Trial",
  custom: "Custom Period",
};

const METHOD_LABELS = {
  upi: "UPI",
  bank_transfer: "Bank Transfer / NEFT",
  card: "Credit / Debit Card",
  cash: "Cash",
  cheque: "Cheque",
  razorpay: "Razorpay / Gateway",
  other: "Other",
};

const PLAN_PRESETS = [
  "Enterprise (All Features)",
  "Standard Plan",
  "Core Academics Plan",
  "14-Day Trial",
];

const calcEndDateFromCycle = (startVal, cycle) => {
  if (!startVal) return null;
  const s = dayjs(startVal);
  if (cycle === "monthly") return s.add(1, "month");
  if (cycle === "quarterly") return s.add(3, "month");
  if (cycle === "half_yearly") return s.add(6, "month");
  if (cycle === "yearly") return s.add(1, "year");
  if (cycle === "trial") return s.add(14, "day");
  return s.add(1, "month");
};

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN")}`;

export default function SuperAdminSubscriptionsPage() {
  const { user, loading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [schools, setSchools] = useState([]);
  const [payments, setPayments] = useState([]);

  // Filters
  const [searchText, setSearchText] = useState("");
  const [subStatusFilter, setSubStatusFilter] = useState("all");
  const [ledgerSchoolFilter, setLedgerSchoolFilter] = useState("all");
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState("all");

  // Record Payment / Renew Modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [savingPay, setSavingPay] = useState(false);
  const [payForm] = Form.useForm();

  // Edit Subscription Period Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState(null);
  const [savingPeriod, setSavingPeriod] = useState(false);
  const [editForm] = Form.useForm();

  // Receipt Viewer Modal
  const [receiptPayment, setReceiptPayment] = useState(null);

  const fetchSubscriptions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/super-admin/subscriptions");
      if (data.success) {
        setSummary(data.data?.summary || null);
        setSchools(data.data?.schools || []);
        setPayments(data.data?.payments || []);
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Failed to load subscription & billing data"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "super_admin") {
      fetchSubscriptions();
    }
  }, [user, fetchSubscriptions]);

  const filteredSchools = useMemo(() => {
    return schools.filter((s) => {
      if (subStatusFilter !== "all" && s.computedStatus !== subStatusFilter) {
        return false;
      }
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const hit =
          s.name?.toLowerCase().includes(q) ||
          s.code?.toLowerCase().includes(q) ||
          s.email?.toLowerCase().includes(q) ||
          s.planName?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [schools, searchText, subStatusFilter]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      const pSchoolId = p.school?._id || p.school;
      if (ledgerSchoolFilter !== "all" && pSchoolId !== ledgerSchoolFilter) {
        return false;
      }
      if (ledgerStatusFilter !== "all" && p.status !== ledgerStatusFilter) {
        return false;
      }
      return true;
    });
  }, [payments, ledgerSchoolFilter, ledgerStatusFilter]);

  // Open Record Payment Modal (optionally pre-filled for a specific school renewal)
  const openRecordPaymentModal = (schoolRecord = null) => {
    payForm.resetFields();
    const cycle = schoolRecord?.subscription?.billingCycle || "yearly";
    const existingEnd = schoolRecord?.subscription?.endDate
      ? dayjs(schoolRecord.subscription.endDate)
      : null;
    // Suggest starting from existing expiry if still in future, else today
    const suggestedStart =
      existingEnd && existingEnd.isAfter(dayjs()) ? existingEnd : dayjs();
    const suggestedEnd = calcEndDateFromCycle(suggestedStart, cycle);

    payForm.setFieldsValue({
      schoolId: schoolRecord?._id || schools[0]?._id || undefined,
      planName: schoolRecord?.planName || "Enterprise (All Features)",
      billingCycle: cycle,
      amount: schoolRecord?.subscription?.planAmount || undefined,
      paymentDate: dayjs(),
      periodStart: suggestedStart,
      periodEnd: suggestedEnd,
      paymentMethod: "upi",
      status: "paid",
      updateSchoolPlan: true,
    });
    setPayModalOpen(true);
  };

  const handlePayValuesChange = (changedValues, allValues) => {
    if (changedValues.billingCycle || changedValues.periodStart) {
      const start = allValues.periodStart;
      const cycle = allValues.billingCycle;
      if (start && cycle && cycle !== "custom") {
        const computedEnd = calcEndDateFromCycle(start, cycle);
        if (computedEnd) {
          payForm.setFieldsValue({ periodEnd: computedEnd });
        }
      }
    }
    if (changedValues.schoolId) {
      const sch = schools.find((s) => s._id === changedValues.schoolId);
      if (sch) {
        const cycle = sch.subscription?.billingCycle || "yearly";
        const start =
          sch.subscription?.endDate && dayjs(sch.subscription.endDate).isAfter(dayjs())
            ? dayjs(sch.subscription.endDate)
            : dayjs();
        payForm.setFieldsValue({
          planName: sch.planName || "Enterprise (All Features)",
          billingCycle: cycle,
          amount: sch.subscription?.planAmount || undefined,
          periodStart: start,
          periodEnd: calcEndDateFromCycle(start, cycle),
        });
      }
    }
  };

  const handleRecordPaymentSubmit = async (values) => {
    setSavingPay(true);
    try {
      const payload = {
        schoolId: values.schoolId,
        planName: values.planName,
        billingCycle: values.billingCycle,
        amount: Number(values.amount),
        paymentDate: values.paymentDate
          ? values.paymentDate.format("YYYY-MM-DD")
          : undefined,
        periodStart: values.periodStart.format("YYYY-MM-DD"),
        periodEnd: values.periodEnd.format("YYYY-MM-DD"),
        paymentMethod: values.paymentMethod,
        transactionRef: values.transactionRef || "",
        status: values.status,
        notes: values.notes || "",
        updateSchoolPlan: values.updateSchoolPlan ?? true,
      };
      const { data } = await api.post("/super-admin/subscriptions/payments", payload);
      if (data.success) {
        message.success(data.message);
        setPayModalOpen(false);
        fetchSubscriptions();
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Failed to record subscription payment"
      );
    } finally {
      setSavingPay(false);
    }
  };

  // Edit Subscription Period Modal
  const openEditPeriodModal = (schoolRecord) => {
    setEditingSchool(schoolRecord);
    const sub = schoolRecord.subscription || {};
    editForm.setFieldsValue({
      planName: schoolRecord.planName || "Enterprise (All Features)",
      billingCycle: sub.billingCycle || "yearly",
      planAmount: sub.planAmount ?? 0,
      startDate: sub.startDate ? dayjs(sub.startDate) : dayjs(),
      endDate: sub.endDate
        ? dayjs(sub.endDate)
        : calcEndDateFromCycle(dayjs(), sub.billingCycle || "yearly"),
      status: sub.status || "active",
      autoRenew: Boolean(sub.autoRenew),
    });
    setEditModalOpen(true);
  };

  const handleEditValuesChange = (changedValues, allValues) => {
    if (changedValues.billingCycle || changedValues.startDate) {
      const start = allValues.startDate;
      const cycle = allValues.billingCycle;
      if (start && cycle && cycle !== "custom") {
        editForm.setFieldsValue({
          endDate: calcEndDateFromCycle(start, cycle),
        });
      }
    }
  };

  const handleEditPeriodSubmit = async (values) => {
    if (!editingSchool) return;
    setSavingPeriod(true);
    try {
      const { data } = await api.put(
        `/super-admin/subscriptions/schools/${editingSchool._id}`,
        {
          planName: values.planName,
          billingCycle: values.billingCycle,
          planAmount: Number(values.planAmount || 0),
          startDate: values.startDate ? values.startDate.format("YYYY-MM-DD") : null,
          endDate: values.endDate ? values.endDate.format("YYYY-MM-DD") : null,
          status: values.status,
          autoRenew: Boolean(values.autoRenew),
        }
      );
      if (data.success) {
        message.success(data.message);
        setEditModalOpen(false);
        fetchSubscriptions();
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Failed to update subscription period"
      );
    } finally {
      setSavingPeriod(false);
    }
  };

  const handleDeletePayment = async (paymentId) => {
    try {
      const { data } = await api.delete(
        `/super-admin/subscriptions/payments/${paymentId}`
      );
      if (data.success) {
        message.success("Payment record deleted");
        fetchSubscriptions();
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to delete payment");
    }
  };

  if (authLoading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 80 }}>
        <Spin size="large" tip="Loading Subscriptions..." />
      </div>
    );
  }

  if (user?.role !== "super_admin") {
    return (
      <Result
        status="403"
        title="Super Admin Access Required"
        subTitle="Subscription & billing management is restricted to the Platform Super Administrator."
      />
    );
  }

  const schoolSubColumns = [
    {
      title: "School / Institution",
      key: "school",
      width: 240,
      render: (_, r) => (
        <div>
          <Space size={6} wrap>
            <BankOutlined style={{ color: "#1677ff" }} />
            <Text strong>{r.name}</Text>
            <Tag color="blue" style={{ margin: 0 }}>
              {r.code}
            </Tag>
          </Space>
          <div style={{ marginTop: 4 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.email || "No email"}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: "Plan & Cycle",
      key: "plan",
      width: 200,
      render: (_, r) => (
        <Space direction="vertical" size={4}>
          <Tag color="purple" style={{ margin: 0 }}>
            {r.planName || "Enterprise (All Features)"}
          </Tag>
          <Space size={4}>
            <Tag color="cyan" style={{ margin: 0 }}>
              {CYCLE_LABELS[r.subscription?.billingCycle] || "Yearly"}
            </Tag>
            {r.subscription?.planAmount > 0 && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                {formatINR(r.subscription.planAmount)}
              </Text>
            )}
          </Space>
        </Space>
      ),
    },
    {
      title: "Subscription Time Period",
      key: "period",
      width: 250,
      render: (_, r) => {
        const start = r.subscription?.startDate
          ? dayjs(r.subscription.startDate)
          : null;
        const end = r.subscription?.endDate ? dayjs(r.subscription.endDate) : null;

        if (!end) {
          return (
            <Text type="secondary" style={{ fontSize: 12 }}>
              No expiry period set yet
            </Text>
          );
        }

        const totalDays = start ? Math.max(1, end.diff(start, "day")) : 365;
        const elapsedDays = start
          ? Math.max(0, Math.min(totalDays, dayjs().diff(start, "day")))
          : 0;
        const pct = Math.min(100, Math.round((elapsedDays / totalDays) * 100));
        const rem = r.daysRemaining;

        return (
          <div>
            <div style={{ fontSize: 12, marginBottom: 4 }}>
              <CalendarOutlined style={{ marginRight: 6, color: "#64748b" }} />
              <Text strong>
                {start ? start.format("DD MMM YY") : "-"} →{" "}
                {end.format("DD MMM YYYY")}
              </Text>
            </div>
            <Progress
              percent={pct}
              size="small"
              showInfo={false}
              strokeColor={
                rem < 0 ? "#ef4444" : rem <= 15 ? "#f59e0b" : "#10b981"
              }
            />
            <div style={{ marginTop: 2 }}>
              {rem < 0 ? (
                <Text type="danger" style={{ fontSize: 11 }}>
                  Expired {Math.abs(rem)} day(s) ago
                </Text>
              ) : rem === 0 ? (
                <Text type="warning" style={{ fontSize: 11 }}>
                  Expires today!
                </Text>
              ) : (
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {rem} day(s) remaining
                </Text>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: "Total Paid",
      key: "totalPaid",
      width: 170,
      render: (_, r) => (
        <div>
          <Text strong style={{ fontSize: 15, color: "#059669" }}>
            {formatINR(r.totalPaid)}
          </Text>
          <div>
            <Text type="secondary" style={{ fontSize: 11 }}>
              {r.paymentCount || 0} invoice(s)
              {r.subscription?.lastPaymentDate
                ? ` • Last ${dayjs(r.subscription.lastPaymentDate).format("DD MMM")}`
                : ""}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: "Status",
      key: "status",
      width: 130,
      align: "center",
      render: (_, r) => {
        const st = r.computedStatus;
        if (st === "active")
          return (
            <Tag color="success" icon={<CheckCircleOutlined />}>
              Active
            </Tag>
          );
        if (st === "expiring_soon")
          return (
            <Tag color="warning" icon={<ClockCircleOutlined />}>
              Expiring Soon
            </Tag>
          );
        if (st === "expired")
          return (
            <Tag color="error" icon={<ExclamationCircleOutlined />}>
              Expired
            </Tag>
          );
        if (st === "trial") return <Tag color="processing">Trial</Tag>;
        if (st === "cancelled") return <Tag color="default">Cancelled</Tag>;
        return <Tag color="default">Not Configured</Tag>;
      },
    },
    {
      title: "Actions",
      key: "actions",
      width: 210,
      render: (_, r) => (
        <Space size={6} wrap={false}>
          <Button
            type="primary"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => openRecordPaymentModal(r)}
          >
            Renew / Pay
          </Button>
          <Tooltip title="Edit Plan & Time Period">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => openEditPeriodModal(r)}
            >
              Period
            </Button>
          </Tooltip>
        </Space>
      ),
    },
  ];

  const paymentColumns = [
    {
      title: "Invoice #",
      dataIndex: "invoiceNumber",
      key: "invoiceNumber",
      width: 160,
      render: (inv) => <Text code>{inv}</Text>,
    },
    {
      title: "School",
      key: "school",
      width: 210,
      render: (_, r) => (
        <div>
          <Text strong>{r.school?.name || "Unknown"}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 11 }}>
            {r.school?.code || ""}
          </Text>
        </div>
      ),
    },
    {
      title: "Plan & Cycle",
      key: "plan",
      width: 190,
      render: (_, r) => (
        <Space direction="vertical" size={2}>
          <Text strong style={{ fontSize: 13 }}>
            {r.planName}
          </Text>
          <Tag color="cyan" style={{ margin: 0, width: "fit-content" }}>
            {CYCLE_LABELS[r.billingCycle] || r.billingCycle}
          </Tag>
        </Space>
      ),
    },
    {
      title: "Time Period Covered",
      key: "period",
      width: 190,
      render: (_, r) => (
        <Text style={{ fontSize: 12 }}>
          {dayjs(r.periodStart).format("DD MMM YY")} →{" "}
          {dayjs(r.periodEnd).format("DD MMM YYYY")}
        </Text>
      ),
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      width: 120,
      render: (amt, r) => (
        <Text
          strong
          style={{
            fontSize: 14,
            color: r.status === "paid" ? "#059669" : "#d97706",
          }}
        >
          {formatINR(amt)}
        </Text>
      ),
    },
    {
      title: "Method & Ref",
      key: "method",
      width: 165,
      render: (_, r) => (
        <div>
          <Tag style={{ margin: 0 }}>
            {METHOD_LABELS[r.paymentMethod] || r.paymentMethod}
          </Tag>
          {r.transactionRef && (
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
              Ref: {r.transactionRef}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Paid Date",
      dataIndex: "paymentDate",
      key: "paymentDate",
      width: 120,
      render: (d) => (d ? dayjs(d).format("DD MMM YYYY") : "-"),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (st) => {
        const colorMap = {
          paid: "success",
          pending: "warning",
          failed: "error",
          refunded: "default",
        };
        return (
          <Tag color={colorMap[st] || "default"} style={{ textTransform: "uppercase" }}>
            {st}
          </Tag>
        );
      },
    },
    {
      title: "Actions",
      key: "actions",
      width: 100,
      render: (_, r) => (
        <Space size={4}>
          <Tooltip title="View Subscription Receipt">
            <Button
              size="small"
              type="text"
              icon={<FileTextOutlined />}
              onClick={() => setReceiptPayment(r)}
            />
          </Tooltip>
          <Popconfirm
            title="Delete payment entry?"
            description="This deletes the payment log entry (school active dates stay unchanged)."
            onConfirm={() => handleDeletePayment(r._id)}
            okButtonProps={{ danger: true }}
          >
            <Button size="small" type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ width: "100%", maxWidth: 1380, margin: "0 auto", paddingBottom: 32 }}>
      {/* Hero Banner */}
      <Card
        style={{
          marginBottom: 20,
          borderRadius: 14,
          background: "linear-gradient(135deg, #064e3b 0%, #047857 55%, #10b981 100%)",
          color: "#fff",
          border: "none",
        }}
        styles={{ body: { padding: "24px 28px" } }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <div style={{ flex: "1 1 420px", minWidth: 0 }}>
            <Tag color="gold" icon={<CreditCardOutlined />} style={{ fontWeight: 700, marginBottom: 8 }}>
              SUPER ADMIN BILLING & SUBSCRIPTIONS
            </Tag>
            <Title level={3} style={{ color: "#fff", margin: 0 }}>
              School Subscriptions & Revenue Control
            </Title>
            <Paragraph style={{ color: "rgba(255,255,255,0.86)", margin: "6px 0 0", fontSize: 13 }}>
              Track how much each school has paid, manage subscription start/expiry time periods, record renewals, and inspect invoice history.
            </Paragraph>
          </div>
          <Space wrap style={{ flexShrink: 0 }}>
            <Button
              icon={<ReloadOutlined />}
              onClick={fetchSubscriptions}
              loading={loading}
              ghost
              style={{ color: "#fff", borderColor: "rgba(255,255,255,0.45)" }}
            >
              Refresh
            </Button>
            <Button
              type="primary"
              size="large"
              icon={<PlusOutlined />}
              onClick={() => openRecordPaymentModal()}
              style={{
                background: "#fbbf24",
                borderColor: "#fbbf24",
                color: "#0f172a",
                fontWeight: 700,
              }}
            >
              Record Payment / Renewal
            </Button>
          </Space>
        </div>
      </Card>

      {/* KPI Row */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card
            bordered={false}
            style={{ height: "100%", borderRadius: 12, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}
            styles={{ body: { height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between" } }}
          >
            <Statistic
              title="Total Revenue Collected"
              value={summary?.totalRevenue || 0}
              prefix="₹"
              valueStyle={{ fontWeight: 700, color: "#059669" }}
            />
            <Text type="secondary" style={{ fontSize: 12, marginTop: 10 }}>
              Across {summary?.paidTransactions || 0} completed invoice(s)
            </Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            bordered={false}
            style={{ height: "100%", borderRadius: 12, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}
            styles={{ body: { height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between" } }}
          >
            <Statistic
              title="This Month's Revenue"
              value={summary?.revenueThisMonth || 0}
              prefix="₹"
              valueStyle={{ fontWeight: 700, color: "#1677ff" }}
            />
            <Text type="secondary" style={{ fontSize: 12, marginTop: 10 }}>
              Pending dues: {formatINR(summary?.pendingAmount || 0)}
            </Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            bordered={false}
            style={{ height: "100%", borderRadius: 12, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}
            styles={{ body: { height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between" } }}
          >
            <Statistic
              title="Active Subscriptions"
              value={summary?.activeSubscriptions || 0}
              suffix={`/ ${summary?.totalSchools || 0}`}
              prefix={<CheckCircleOutlined style={{ color: "#10b981" }} />}
              valueStyle={{ fontWeight: 700 }}
            />
            <Text type="secondary" style={{ fontSize: 12, marginTop: 10 }}>
              {summary?.trialCount || 0} currently in trial period
            </Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            bordered={false}
            style={{ height: "100%", borderRadius: 12, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}
            styles={{ body: { height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between" } }}
          >
            <Statistic
              title="Renewals Due / Expired"
              value={(summary?.expiringSoonCount || 0) + (summary?.expiredCount || 0)}
              prefix={<ClockCircleOutlined style={{ color: "#f59e0b" }} />}
              valueStyle={{ fontWeight: 700, color: "#d97706" }}
            />
            <div style={{ marginTop: 10 }}>
              <Tag color="warning">{summary?.expiringSoonCount || 0} Expiring ≤15d</Tag>
              <Tag color="error">{summary?.expiredCount || 0} Expired</Tag>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Main Content Tabs */}
      <Card bordered={false} style={{ borderRadius: 12, boxShadow: "0 2px 10px rgba(0,0,0,0.05)" }}>
        <Tabs
          defaultActiveKey="schools"
          items={[
            {
              key: "schools",
              label: (
                <span>
                  <BankOutlined /> School Subscriptions & Time Periods ({schools.length})
                </span>
              ),
              children: (
                <>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 12,
                      marginBottom: 16,
                    }}
                  >
                    <Space wrap>
                      <Input
                        placeholder="Search school, code, or plan..."
                        prefix={<SearchOutlined />}
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        style={{ width: 260 }}
                        allowClear
                      />
                      <Select
                        value={subStatusFilter}
                        onChange={setSubStatusFilter}
                        style={{ width: 175 }}
                      >
                        <Option value="all">All Subscription States</Option>
                        <Option value="active">Active</Option>
                        <Option value="expiring_soon">Expiring Soon (≤15d)</Option>
                        <Option value="expired">Expired</Option>
                        <Option value="trial">Trial</Option>
                        <Option value="not_configured">Not Configured</Option>
                      </Select>
                    </Space>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Click <strong>Renew / Pay</strong> to extend a school's period and record payment
                    </Text>
                  </div>

                  <Table
                    columns={schoolSubColumns}
                    dataSource={filteredSchools}
                    rowKey="_id"
                    loading={loading}
                    pagination={{ pageSize: 10 }}
                    scroll={{ x: 1100 }}
                  />
                </>
              ),
            },
            {
              key: "ledger",
              label: (
                <span>
                  <DollarOutlined /> Payment & Invoice History ({payments.length})
                </span>
              ),
              children: (
                <>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 12,
                      marginBottom: 16,
                    }}
                  >
                    <Space wrap>
                      <Select
                        value={ledgerSchoolFilter}
                        onChange={setLedgerSchoolFilter}
                        style={{ width: 230 }}
                      >
                        <Option value="all">All Schools</Option>
                        {schools.map((s) => (
                          <Option key={s._id} value={s._id}>
                            {s.name} ({s.code})
                          </Option>
                        ))}
                      </Select>
                      <Select
                        value={ledgerStatusFilter}
                        onChange={setLedgerStatusFilter}
                        style={{ width: 150 }}
                      >
                        <Option value="all">All Statuses</Option>
                        <Option value="paid">Paid</Option>
                        <Option value="pending">Pending</Option>
                        <Option value="failed">Failed</Option>
                        <Option value="refunded">Refunded</Option>
                      </Select>
                    </Space>
                    <Text strong style={{ color: "#059669" }}>
                      Showing {filteredPayments.length} payment(s)
                    </Text>
                  </div>

                  <Table
                    columns={paymentColumns}
                    dataSource={filteredPayments}
                    rowKey="_id"
                    loading={loading}
                    pagination={{ pageSize: 12 }}
                    scroll={{ x: 1120 }}
                  />
                </>
              ),
            },
          ]}
        />
      </Card>

      {/* Record Payment / Renew Modal */}
      <Modal
        title={
          <Space>
            <DollarOutlined style={{ color: "#059669" }} />
            <span>Record School Subscription Payment / Renewal</span>
          </Space>
        }
        open={payModalOpen}
        onCancel={() => setPayModalOpen(false)}
        footer={null}
        width={640}
        destroyOnClose
      >
        <Form
          form={payForm}
          layout="vertical"
          onFinish={handleRecordPaymentSubmit}
          onValuesChange={handlePayValuesChange}
          style={{ marginTop: 12 }}
        >
          <Row gutter={16}>
            <Col xs={24} sm={14}>
              <Form.Item
                name="schoolId"
                label="Select School"
                rules={[{ required: true, message: "Select school" }]}
              >
                <Select placeholder="Choose School" showSearch optionFilterProp="children">
                  {schools.map((s) => (
                    <Option key={s._id} value={s._id}>
                      {s.name} ({s.code})
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={10}>
              <Form.Item
                name="billingCycle"
                label="Billing Cycle / Duration"
                rules={[{ required: true }]}
              >
                <Select>
                  {Object.entries(CYCLE_LABELS).map(([k, label]) => (
                    <Option key={k} value={k}>
                      {label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={14}>
              <Form.Item
                name="planName"
                label="Subscription Plan Name"
                rules={[{ required: true, message: "Enter plan name" }]}
              >
                <AutoComplete
                  options={PLAN_PRESETS.map((p) => ({ value: p }))}
                  placeholder="Select preset or type custom plan"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={10}>
              <Form.Item
                name="amount"
                label="Amount Paid (₹)"
                rules={[{ required: true, message: "Enter payment amount" }]}
              >
                <InputNumber
                  min={0}
                  style={{ width: "100%" }}
                  placeholder="e.g. 25000"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={8}>
              <Form.Item
                name="periodStart"
                label="Valid From"
                rules={[{ required: true, message: "Select start date" }]}
              >
                <DatePicker style={{ width: "100%" }} format="DD MMM YYYY" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                name="periodEnd"
                label="Valid Until (Expiry)"
                rules={[{ required: true, message: "Select end date" }]}
              >
                <DatePicker style={{ width: "100%" }} format="DD MMM YYYY" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="paymentDate" label="Payment Date">
                <DatePicker style={{ width: "100%" }} format="DD MMM YYYY" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={8}>
              <Form.Item name="paymentMethod" label="Payment Method">
                <Select>
                  {Object.entries(METHOD_LABELS).map(([k, label]) => (
                    <Option key={k} value={k}>
                      {label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="transactionRef" label="Transaction / UTR Ref">
                <Input placeholder="e.g. UTR12345678" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="status" label="Payment Status">
                <Select>
                  <Option value="paid">Paid</Option>
                  <Option value="pending">Pending</Option>
                  <Option value="failed">Failed</Option>
                  <Option value="refunded">Refunded</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={2} placeholder="Billing remarks, discount details, or GST reference..." />
          </Form.Item>

          <Form.Item
            name="updateSchoolPlan"
            label="Update School Active Plan & Expiry Period Automatically?"
            valuePropName="checked"
          >
            <Switch checkedChildren="Yes, Activate" unCheckedChildren="Log Only" />
          </Form.Item>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button onClick={() => setPayModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={savingPay}>
              Save Payment & Update Period
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Edit School Subscription Period Modal */}
      <Modal
        title={`Configure Subscription Period — ${editingSchool?.name}`}
        open={editModalOpen}
        onCancel={() => setEditModalOpen(false)}
        footer={null}
        width={560}
        destroyOnClose
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={handleEditPeriodSubmit}
          onValuesChange={handleEditValuesChange}
          style={{ marginTop: 12 }}
        >
          <Row gutter={16}>
            <Col xs={24} sm={14}>
              <Form.Item name="planName" label="Plan Name" rules={[{ required: true }]}>
                <Input placeholder="Enterprise (All Features)" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={10}>
              <Form.Item name="billingCycle" label="Billing Cycle">
                <Select>
                  {Object.entries(CYCLE_LABELS).map(([k, label]) => (
                    <Option key={k} value={k}>
                      {label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="planAmount" label="Recurring Fee (₹)">
                <InputNumber min={0} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="status" label="Subscription Status">
                <Select>
                  <Option value="active">Active</Option>
                  <Option value="trial">Trial</Option>
                  <Option value="grace">Grace Period</Option>
                  <Option value="expired">Expired</Option>
                  <Option value="cancelled">Cancelled</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="startDate" label="Period Start Date">
                <DatePicker style={{ width: "100%" }} format="DD MMM YYYY" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="endDate" label="Period End / Expiry Date">
                <DatePicker style={{ width: "100%" }} format="DD MMM YYYY" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="autoRenew" label="Auto-Renew Flag" valuePropName="checked">
            <Switch />
          </Form.Item>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button onClick={() => setEditModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={savingPeriod}>
              Save Period Settings
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Subscription Receipt Modal */}
      <Modal
        title="Platform Subscription Receipt"
        open={Boolean(receiptPayment)}
        onCancel={() => setReceiptPayment(null)}
        footer={
          <Space>
            <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
              Print Receipt
            </Button>
            <Button type="primary" onClick={() => setReceiptPayment(null)}>
              Close
            </Button>
          </Space>
        }
        width={560}
      >
        {receiptPayment && (
          <Card size="small" style={{ background: "#f8fafc", borderRadius: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  INVOICE NUMBER
                </Text>
                <div>
                  <Text strong style={{ fontSize: 16 }}>
                    {receiptPayment.invoiceNumber}
                  </Text>
                </div>
              </div>
              <Tag color={receiptPayment.status === "paid" ? "success" : "warning"}>
                {receiptPayment.status?.toUpperCase()}
              </Tag>
            </div>
            <Divider style={{ margin: "12px 0" }} />
            <Row gutter={[12, 10]}>
              <Col span={12}>
                <Text type="secondary" style={{ fontSize: 12 }}>School</Text>
                <div><Text strong>{receiptPayment.school?.name}</Text> ({receiptPayment.school?.code})</div>
              </Col>
              <Col span={12}>
                <Text type="secondary" style={{ fontSize: 12 }}>Payment Date</Text>
                <div><Text strong>{dayjs(receiptPayment.paymentDate).format("DD MMM YYYY")}</Text></div>
              </Col>
              <Col span={12}>
                <Text type="secondary" style={{ fontSize: 12 }}>Plan & Billing Cycle</Text>
                <div>
                  <Text strong>{receiptPayment.planName}</Text> ({CYCLE_LABELS[receiptPayment.billingCycle] || receiptPayment.billingCycle})
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary" style={{ fontSize: 12 }}>Subscription Period</Text>
                <div>
                  <Text strong>
                    {dayjs(receiptPayment.periodStart).format("DD MMM YYYY")} → {dayjs(receiptPayment.periodEnd).format("DD MMM YYYY")}
                  </Text>
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary" style={{ fontSize: 12 }}>Method & Reference</Text>
                <div>
                  {METHOD_LABELS[receiptPayment.paymentMethod] || receiptPayment.paymentMethod}
                  {receiptPayment.transactionRef ? ` (${receiptPayment.transactionRef})` : ""}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary" style={{ fontSize: 12 }}>Amount Paid</Text>
                <div>
                  <Text strong style={{ fontSize: 18, color: "#059669" }}>
                    {formatINR(receiptPayment.amount)}
                  </Text>
                </div>
              </Col>
            </Row>
            {receiptPayment.notes && (
              <>
                <Divider style={{ margin: "12px 0" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Notes: {receiptPayment.notes}
                </Text>
              </>
            )}
          </Card>
        )}
      </Modal>
    </div>
  );
}
