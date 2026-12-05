"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Card,
  Row,
  Col,
  Statistic,
  Table,
  Tag,
  Button,
  Space,
  Switch,
  Drawer,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Tabs,
  Typography,
  Badge,
  Alert,
  Divider,
  Tooltip,
  Popconfirm,
  Progress,
  Result,
  Spin,
  Radio,
  Collapse,
  message,
} from "antd";
import {
  CrownOutlined,
  BankOutlined,
  SettingOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  StopOutlined,
  TeamOutlined,
  UserOutlined,
  DollarOutlined,
  AppstoreOutlined,
  SlidersOutlined,
  CopyOutlined,
  EditOutlined,
  EyeOutlined,
  KeyOutlined,
  SaveOutlined,
  SafetyCertificateOutlined,
  CheckSquareOutlined,
  DatabaseOutlined,
  LinkOutlined,
} from "@ant-design/icons";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;

export default function SuperAdminPortalPage() {
  const { user, loading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [schools, setSchools] = useState([]);
  const [catalog, setCatalog] = useState([]);

  // Filters
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Feature Drawer State
  const [featureDrawerOpen, setFeatureDrawerOpen] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [draftFeatures, setDraftFeatures] = useState({});
  const [featureSearch, setFeatureSearch] = useState("");
  const [savingFeatures, setSavingFeatures] = useState(false);
  const [copySourceSchoolId, setCopySourceSchoolId] = useState(null);

  // Create School Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creatingSchool, setCreatingSchool] = useState(false);
  const [createForm] = Form.useForm();

  // Edit School Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState(false);
  const [editForm] = Form.useForm();

  // School Details & Users Modal
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [schoolDetails, setSchoolDetails] = useState(null);
  const [resetUserModal, setResetUserModal] = useState(null);
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [resettingPwd, setResettingPwd] = useState(false);
  const [showCreateUserBox, setShowCreateUserBox] = useState(false);
  const [creatingSchoolUser, setCreatingSchoolUser] = useState(false);
  const [createSchoolUserForm] = Form.useForm();

  // Dedicated MongoDB URI Configuration Modal & Live Test
  const [dbModalOpen, setDbModalOpen] = useState(false);
  const [dbSaving, setDbSaving] = useState(false);
  const [dbTesting, setDbTesting] = useState(false);
  const [dbTestStatus, setDbTestStatus] = useState(null);
  const [dbForm] = Form.useForm();
  const [createDbMode, setCreateDbMode] = useState("shared");
  const [createTestStatus, setCreateTestStatus] = useState(null);
  const [modalDbMode, setModalDbMode] = useState("shared");

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [ovRes, schRes] = await Promise.all([
        api.get("/super-admin/overview"),
        api.get("/super-admin/schools"),
      ]);
      if (ovRes.data?.success) {
        setOverview(ovRes.data.data);
      }
      if (schRes.data?.success) {
        setSchools(schRes.data.data.schools || []);
        setCatalog(schRes.data.data.catalog || []);
      }
    } catch (err) {
      console.error("Super Admin fetch error:", err);
      message.error(
        err.response?.data?.message || "Failed to load Super Admin platform data"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "super_admin") {
      fetchAllData();
    }
  }, [user]);

  // Filtered Schools
  const filteredSchools = useMemo(() => {
    return schools.filter((s) => {
      if (statusFilter === "active" && s.isActive === false) return false;
      if (statusFilter === "suspended" && s.isActive !== false) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const match =
          s.name?.toLowerCase().includes(q) ||
          s.code?.toLowerCase().includes(q) ||
          s.email?.toLowerCase().includes(q) ||
          s.planName?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [schools, searchText, statusFilter]);

  // Toggle School Active / Suspended
  const handleToggleSchoolStatus = async (schoolRecord) => {
    try {
      const nextActive = !(schoolRecord.isActive !== false);
      const { data } = await api.patch(
        `/super-admin/schools/${schoolRecord._id}/status`,
        { isActive: nextActive }
      );
      if (data.success) {
        message.success(data.message);
        setSchools((prev) =>
          prev.map((s) =>
            s._id === schoolRecord._id ? { ...s, isActive: data.data.isActive } : s
          )
        );
        fetchAllData();
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to toggle school status");
    }
  };

  // Open Feature Config Drawer
  const openFeatureDrawer = (schoolRecord) => {
    setSelectedSchool(schoolRecord);
    setDraftFeatures(JSON.parse(JSON.stringify(schoolRecord.features || {})));
    setFeatureSearch("");
    setCopySourceSchoolId(null);
    setFeatureDrawerOpen(true);
  };

  // Toggle Parent Feature in Draft
  const handleDraftParentToggle = (featureKey, checked) => {
    setDraftFeatures((prev) => ({
      ...prev,
      [featureKey]: {
        ...(prev[featureKey] || {}),
        enabled: checked,
      },
    }));
  };

  // Toggle Sub-Feature in Draft
  const handleDraftSubToggle = (featureKey, subKey, checked) => {
    setDraftFeatures((prev) => {
      const currFeat = prev[featureKey] || { enabled: true, subFeatures: {} };
      return {
        ...prev,
        [featureKey]: {
          ...currFeat,
          enabled: checked ? true : currFeat.enabled,
          subFeatures: {
            ...(currFeat.subFeatures || {}),
            [subKey]: checked,
          },
        },
      };
    });
  };

  // Toggle All Sub-Features for a specific Parent Feature
  const handleToggleAllSubFeatures = (featItem, checked) => {
    setDraftFeatures((prev) => {
      const nextSub = {};
      (featItem.subFeatures || []).forEach((s) => {
        nextSub[s.key] = checked;
      });
      return {
        ...prev,
        [featItem.key]: {
          enabled: checked,
          subFeatures: nextSub,
        },
      };
    });
  };

  // Apply Preset directly to Draft
  const applyPresetToDraft = (presetKey) => {
    const next = {};
    catalog.forEach((feat) => {
      const subMap = {};
      let featEnabled = true;
      if (presetKey === "all") {
        featEnabled = true;
      } else if (presetKey === "none") {
        featEnabled = false;
      } else if (presetKey === "core") {
        featEnabled = Boolean(feat.coreRecommended);
      } else if (presetKey === "standard") {
        featEnabled = !["whatsapp", "bulkImport", "transport"].includes(feat.key);
      }
      (feat.subFeatures || []).forEach((s) => {
        subMap[s.key] = featEnabled;
      });
      next[feat.key] = {
        enabled: featEnabled,
        subFeatures: subMap,
      };
    });
    setDraftFeatures(next);
    message.info(`Previewing '${presetKey.toUpperCase()}' preset — click Save to apply`);
  };

  // Copy Features from another School into Draft
  const handleCopyFromSchool = (sourceId) => {
    setCopySourceSchoolId(sourceId);
    const src = schools.find((s) => s._id === sourceId);
    if (src?.features) {
      setDraftFeatures(JSON.parse(JSON.stringify(src.features)));
      message.info(`Loaded feature configuration from '${src.name}' — click Save to apply`);
    }
  };

  // Save Feature Changes to Backend
  const handleSaveFeatures = async () => {
    if (!selectedSchool) return;
    setSavingFeatures(true);
    try {
      const { data } = await api.put(
        `/super-admin/schools/${selectedSchool._id}/features`,
        { features: draftFeatures }
      );
      if (data.success) {
        message.success(data.message || "Features saved successfully!");
        setFeatureDrawerOpen(false);
        fetchAllData();
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Failed to save feature configuration"
      );
    } finally {
      setSavingFeatures(false);
    }
  };

  // Live single toggle from Matrix Tab
  const handleMatrixToggle = async (schoolId, featureKey, subFeatureKey, checked) => {
    try {
      const { data } = await api.patch(
        `/super-admin/schools/${schoolId}/features/toggle`,
        {
          featureKey,
          subFeatureKey: subFeatureKey || undefined,
          enabled: checked,
        }
      );
      if (data.success) {
        message.success("Feature updated");
        setSchools((prev) =>
          prev.map((s) =>
            s._id === schoolId
              ? {
                  ...s,
                  features: data.data.features,
                  featureUsage: data.data.featureUsage,
                  planName: data.data.planName,
                }
              : s
          )
        );
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to toggle feature");
    }
  };

  // Create School Submit
  const handleCreateSchool = async (values) => {
    setCreatingSchool(true);
    try {
      const { data } = await api.post("/super-admin/schools", values);
      if (data.success) {
        message.success("New school onboarded successfully!");
        setCreateModalOpen(false);
        createForm.resetFields();
        fetchAllData();
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to create school");
    } finally {
      setCreatingSchool(false);
    }
  };

  // Edit School Submit
  const openEditSchoolModal = (schoolRecord) => {
    setSelectedSchool(schoolRecord);
    editForm.setFieldsValue({
      name: schoolRecord.name,
      code: schoolRecord.code,
      email: schoolRecord.email,
      phone: schoolRecord.phone,
      address: schoolRecord.address,
      website: schoolRecord.website,
      currentAcademicYear: schoolRecord.currentAcademicYear || "2026-27",
      planName: schoolRecord.planName,
      maxStudents: schoolRecord.maxStudents || 5000,
      notes: schoolRecord.notes || "",
    });
    setEditModalOpen(true);
  };

  const handleEditSchoolSubmit = async (values) => {
    if (!selectedSchool) return;
    setEditingSchool(true);
    try {
      const { data } = await api.put(
        `/super-admin/schools/${selectedSchool._id}`,
        values
      );
      if (data.success) {
        message.success("School details updated");
        setEditModalOpen(false);
        fetchAllData();
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to update school");
    } finally {
      setEditingSchool(false);
    }
  };

  // Open School Details & Users Modal
  const openDetailsModal = async (schoolRecord) => {
    setDetailsModalOpen(true);
    setDetailsLoading(true);
    try {
      const { data } = await api.get(`/super-admin/schools/${schoolRecord._id}`);
      if (data.success) {
        setSchoolDetails(data.data);
      }
    } catch (err) {
      message.error("Failed to load school users");
      setDetailsModalOpen(false);
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleResetUserPassword = async () => {
    if (!resetUserModal || !schoolDetails?.school?._id) return;
    if (!resetPasswordVal || resetPasswordVal.length < 6) {
      message.warning("Password must be at least 6 characters");
      return;
    }
    setResettingPwd(true);
    try {
      const { data } = await api.post(
        `/super-admin/schools/${schoolDetails.school._id}/users/${resetUserModal._id}/reset-password`,
        { newPassword: resetPasswordVal }
      );
      if (data.success) {
        message.success(data.message);
        setResetUserModal(null);
        setResetPasswordVal("");
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to reset password");
    } finally {
      setResettingPwd(false);
    }
  };

  const handleCreateSchoolUserSubmit = async (values) => {
    if (!schoolDetails?.school?._id) return;
    setCreatingSchoolUser(true);
    try {
      const { data } = await api.post(
        `/super-admin/schools/${schoolDetails.school._id}/users`,
        values
      );
      if (data.success) {
        message.success(data.message);
        setShowCreateUserBox(false);
        createSchoolUserForm.resetFields();
        // Reload school details
        const res = await api.get(`/super-admin/schools/${schoolDetails.school._id}`);
        if (res.data?.success) setSchoolDetails(res.data.data);
        fetchAllData();
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to create account");
    } finally {
      setCreatingSchoolUser(false);
    }
  };

  // Test MongoDB URI live
  const handleTestMongoUri = async (uriValue, target = "modal") => {
    if (!uriValue || !String(uriValue).trim()) {
      message.warning("Please enter a MongoDB Connection URI first");
      return;
    }
    setDbTesting(true);
    if (target === "create") setCreateTestStatus(null);
    else setDbTestStatus(null);

    try {
      const { data } = await api.post("/super-admin/test-db", {
        mongoUri: uriValue,
      });
      if (data.success) {
        const resultObj = { ok: true, msg: data.message, data: data.data };
        if (target === "create") setCreateTestStatus(resultObj);
        else setDbTestStatus(resultObj);
        message.success(data.message);
      }
    } catch (err) {
      const errMsg = err.response?.data?.message || "Connection test failed";
      const resultObj = { ok: false, msg: errMsg };
      if (target === "create") setCreateTestStatus(resultObj);
      else setDbTestStatus(resultObj);
      message.error(errMsg);
    } finally {
      setDbTesting(false);
    }
  };

  const openDbConfigModal = (schoolRecord) => {
    setSelectedSchool(schoolRecord);
    const mode = schoolRecord.dbMode || "shared";
    setModalDbMode(mode);
    setDbTestStatus(null);
    dbForm.resetFields();
    dbForm.setFieldsValue({
      dbMode: mode,
      mongoUri: "",
      initialAdminRole: "chairman",
    });
    setDbModalOpen(true);
  };

  const handleSaveSchoolDatabase = async (values) => {
    if (!selectedSchool) return;
    setDbSaving(true);
    try {
      const { data } = await api.put(
        `/super-admin/schools/${selectedSchool._id}/database`,
        values
      );
      if (data.success) {
        message.success(data.message);
        setDbModalOpen(false);
        fetchAllData();
      }
    } catch (err) {
      message.error(
        err.response?.data?.message || "Failed to save database configuration"
      );
    } finally {
      setDbSaving(false);
    }
  };

  // Draft stats calculation
  const draftSummary = useMemo(() => {
    let enabledMods = 0;
    let enabledSubs = 0;
    let totalSubs = 0;
    catalog.forEach((f) => {
      const fState = draftFeatures[f.key];
      const subs = f.subFeatures || [];
      totalSubs += subs.length;
      if (fState?.enabled) {
        enabledMods++;
        subs.forEach((s) => {
          if (fState.subFeatures?.[s.key]) enabledSubs++;
        });
      }
    });
    return {
      enabledMods,
      totalMods: catalog.length,
      enabledSubs,
      totalSubs,
    };
  }, [draftFeatures, catalog]);

  if (authLoading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: 400 }}>
        <Spin size="large" tip="Loading Super Admin Console..." />
      </div>
    );
  }

  if (user?.role !== "super_admin") {
    return (
      <Result
        status="403"
        title="Super Admin Access Required"
        subTitle="This portal is restricted exclusively to the platform Super Administrator."
      />
    );
  }

  const schoolColumns = [
    {
      title: "School / Institution",
      key: "school",
      width: 260,
      render: (_, r) => (
        <div style={{ minWidth: 0 }}>
          <Space size={6} wrap>
            <BankOutlined style={{ color: "#1677ff" }} />
            <Text strong style={{ fontSize: 14 }}>
              {r.name}
            </Text>
            <Tag color="blue" style={{ marginInlineEnd: 0 }}>
              {r.code}
            </Tag>
          </Space>
          <div style={{ marginTop: 4 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.email || "No email"}
              {r.phone ? ` • ${r.phone}` : ""}
            </Text>
            <br />
            <Text type="secondary" style={{ fontSize: 11 }}>
              Session: {r.currentAcademicYear || "2026-27"}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: "Plan & Database",
      key: "planAndDb",
      width: 210,
      render: (_, r) => (
        <Space direction="vertical" size={4} style={{ width: "100%" }}>
          <div>
            <Tag color={r.planName?.includes("Enterprise") ? "purple" : "cyan"}>
              {r.planName || "Enterprise (All Features)"}
            </Tag>
            <Text type="secondary" style={{ fontSize: 11, display: "block" }}>
              Cap: {r.maxStudents || 5000} students
            </Text>
          </div>
          <div>
            {r.dbMode === "dedicated" ? (
              <Tooltip title={r.dbClusterLabel || "Custom Atlas URI"}>
                <Tag
                  color={r.dbStatus === "error" ? "error" : "success"}
                  icon={<DatabaseOutlined />}
                >
                  Dedicated DB
                </Tag>
              </Tooltip>
            ) : (
              <Tag icon={<DatabaseOutlined />}>Shared DB</Tag>
            )}
          </div>
        </Space>
      ),
    },
    {
      title: "Campus Metrics",
      key: "metrics",
      width: 150,
      render: (_, r) => (
        <Space direction="vertical" size={4}>
          <Tag icon={<UserOutlined />} color="geekblue" style={{ margin: 0 }}>
            {r.stats?.students || 0} Students
          </Tag>
          <Tag icon={<TeamOutlined />} color="green" style={{ margin: 0 }}>
            {r.stats?.teachers || 0} Teachers
          </Tag>
        </Space>
      ),
    },
    {
      title: "Features Enabled",
      key: "features",
      width: 200,
      render: (_, r) => {
        const usage = r.featureUsage || {
          enabledFeatures: 0,
          totalFeatures: catalog.length || 13,
          enabledSubFeatures: 0,
          totalSubFeatures: 38,
        };
        const pct =
          usage.totalFeatures > 0
            ? Math.round((usage.enabledFeatures / usage.totalFeatures) * 100)
            : 100;
        return (
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 12,
                marginBottom: 4,
              }}
            >
              <Text strong>
                {usage.enabledFeatures}/{usage.totalFeatures} Mod
              </Text>
              <Text type="secondary">
                {usage.enabledSubFeatures}/{usage.totalSubFeatures} Sub
              </Text>
            </div>
            <Progress
              percent={pct}
              size="small"
              showInfo={false}
              strokeColor={
                pct === 100 ? "#52c41a" : pct > 50 ? "#1677ff" : "#faad14"
              }
            />
          </div>
        );
      },
    },
    {
      title: "Status",
      key: "status",
      width: 110,
      align: "center",
      render: (_, r) => (
        <Popconfirm
          title={
            r.isActive !== false
              ? `Suspend '${r.name}'? All school users will be blocked from logging in.`
              : `Activate '${r.name}'?`
          }
          onConfirm={() => handleToggleSchoolStatus(r)}
        >
          <Switch
            checked={r.isActive !== false}
            checkedChildren="Active"
            unCheckedChildren="Suspended"
          />
        </Popconfirm>
      ),
    },
    {
      title: "Controls",
      key: "actions",
      width: 240,
      render: (_, r) => (
        <Space size={6} wrap={false}>
          <Button
            type="primary"
            icon={<SlidersOutlined />}
            size="small"
            onClick={() => openFeatureDrawer(r)}
          >
            Features
          </Button>
          <Tooltip title="Configure Dedicated MongoDB URI">
            <Button
              icon={<DatabaseOutlined />}
              size="small"
              onClick={() => openDbConfigModal(r)}
              style={
                r.dbMode === "dedicated"
                  ? { borderColor: "#10b981", color: "#059669" }
                  : {}
              }
            >
              DB
            </Button>
          </Tooltip>
          <Tooltip title="Inspect School Users & Accounts">
            <Button
              icon={<EyeOutlined />}
              size="small"
              onClick={() => openDetailsModal(r)}
            />
          </Tooltip>
          <Tooltip title="Edit School Info">
            <Button
              icon={<EditOutlined />}
              size="small"
              onClick={() => openEditSchoolModal(r)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  // Matrix Data (Features & Sub-Features as rows, Schools as dynamic columns)
  const matrixRows = useMemo(() => {
    const rows = [];
    catalog.forEach((feat) => {
      rows.push({
        key: feat.key,
        isParent: true,
        featureKey: feat.key,
        subFeatureKey: null,
        name: feat.name,
        description: feat.description,
        category: feat.category,
        children: (feat.subFeatures || []).map((sub) => ({
          key: `${feat.key}.${sub.key}`,
          isParent: false,
          featureKey: feat.key,
          subFeatureKey: sub.key,
          name: sub.name,
          description: sub.description,
          category: "Sub-Feature",
        })),
      });
    });
    return rows;
  }, [catalog]);

  const matrixColumns = [
    {
      title: "ERP Feature / Sub-Feature",
      dataIndex: "name",
      key: "name",
      fixed: "left",
      width: 300,
      render: (text, rec) => (
        <div>
          <Text strong={rec.isParent} style={{ fontSize: rec.isParent ? 14 : 13 }}>
            {rec.isParent ? text : `↳ ${text}`}
          </Text>
          <br />
          <Text type="secondary" style={{ fontSize: 11 }}>
            {rec.description}
          </Text>
        </div>
      ),
    },
    ...schools.map((sch) => ({
      title: (
        <div style={{ textAlign: "center" }}>
          <Text strong>{sch.code}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 11 }} ellipsis>
            {sch.name}
          </Text>
        </div>
      ),
      key: sch._id,
      width: 150,
      align: "center",
      render: (_, rec) => {
        const featObj = sch.features?.[rec.featureKey];
        const parentOn = featObj?.enabled !== false;
        const checked = rec.isParent
          ? parentOn
          : parentOn && featObj?.subFeatures?.[rec.subFeatureKey] !== false;

        return (
          <Tooltip
            title={
              !rec.isParent && !parentOn
                ? `Parent module '${rec.featureKey}' is OFF. Toggling this ON will also enable parent module.`
                : `Toggle ${rec.name} for ${sch.name}`
            }
          >
            <Switch
              size={rec.isParent ? "default" : "small"}
              checked={checked}
              onChange={(val) =>
                handleMatrixToggle(
                  sch._id,
                  rec.featureKey,
                  rec.subFeatureKey,
                  val
                )
              }
            />
          </Tooltip>
        );
      },
    })),
  ];

  // Filter catalog inside Drawer
  const drawerFilteredCatalog = catalog.filter((f) => {
    if (!featureSearch.trim()) return true;
    const q = featureSearch.trim().toLowerCase();
    return (
      f.name.toLowerCase().includes(q) ||
      f.description.toLowerCase().includes(q) ||
      f.category.toLowerCase().includes(q) ||
      (f.subFeatures || []).some(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q)
      )
    );
  });

  return (
    <div style={{ width: "100%", maxWidth: 1380, margin: "0 auto", paddingBottom: 32 }}>
      {/* Hero Banner */}
      <Card
        style={{
          marginBottom: 20,
          borderRadius: 14,
          background: "linear-gradient(135deg, #0f172a 0%, #312e81 55%, #4338ca 100%)",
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
            <Tag color="gold" icon={<CrownOutlined />} style={{ fontWeight: 700, marginBottom: 8 }}>
              PLATFORM SUPER ADMIN PORTAL
            </Tag>
            <Title level={3} style={{ color: "#fff", margin: 0 }}>
              Multi-School Feature & Tenant Control Center
            </Title>
            <Paragraph style={{ color: "rgba(255,255,255,0.82)", margin: "6px 0 0", fontSize: 13 }}>
              Manage registered schools, isolated MongoDB databases, and module/sub-feature permissions independently from one console.
            </Paragraph>
          </div>
          <Space wrap style={{ flexShrink: 0 }}>
            <Button
              icon={<ReloadOutlined />}
              onClick={fetchAllData}
              loading={loading}
              ghost
              style={{ color: "#fff", borderColor: "rgba(255,255,255,0.4)" }}
            >
              Refresh
            </Button>
            <Button
              type="primary"
              size="large"
              icon={<PlusOutlined />}
              onClick={() => {
                createForm.resetFields();
                setCreateDbMode("shared");
                setCreateTestStatus(null);
                createForm.setFieldsValue({
                  preset: "all",
                  dbMode: "shared",
                  currentAcademicYear: "2026-27",
                  maxStudents: 5000,
                });
                setCreateModalOpen(true);
              }}
              style={{
                background: "#f59e0b",
                borderColor: "#f59e0b",
                color: "#0f172a",
                fontWeight: 700,
              }}
            >
              Onboard New School
            </Button>
          </Space>
        </div>
      </Card>

      {/* Platform KPI Row */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card
            bordered={false}
            style={{ height: "100%", borderRadius: 12, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}
            styles={{ body: { height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between" } }}
          >
            <Statistic
              title="Total Registered Schools"
              value={overview?.totalSchools || 0}
              prefix={<BankOutlined style={{ color: "#4338ca" }} />}
              valueStyle={{ fontWeight: 700, color: "#1e1b4b" }}
            />
            <div style={{ marginTop: 10 }}>
              <Tag color="success">{overview?.activeSchools || 0} Active</Tag>
              <Tag color="error">{overview?.suspendedSchools || 0} Suspended</Tag>
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            bordered={false}
            style={{ height: "100%", borderRadius: 12, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}
            styles={{ body: { height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between" } }}
          >
            <Statistic
              title="Total Platform Students"
              value={overview?.totalStudents || 0}
              prefix={<UserOutlined style={{ color: "#1677ff" }} />}
              valueStyle={{ fontWeight: 700 }}
            />
            <Text type="secondary" style={{ fontSize: 12, marginTop: 10 }}>
              Across all active institutions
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
              title="Total Faculty & Staff"
              value={overview?.totalTeachers || 0}
              prefix={<TeamOutlined style={{ color: "#10b981" }} />}
              valueStyle={{ fontWeight: 700 }}
            />
            <Text type="secondary" style={{ fontSize: 12, marginTop: 10 }}>
              {overview?.totalUsers || 0} total portal accounts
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
              title="Total Fees Processed"
              value={overview?.totalFeesCollected || 0}
              prefix="₹"
              valueStyle={{ fontWeight: 700, color: "#059669" }}
            />
            <Text type="secondary" style={{ fontSize: 12, marginTop: 10 }}>
              {overview?.totalPaymentTransactions || 0} completed transactions
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Main Content Tabs */}
      <Card bordered={false} style={{ borderRadius: 12, boxShadow: "0 2px 10px rgba(0,0,0,0.05)" }}>
        <Tabs
          defaultActiveKey="schools"
          size="middle"
          items={[
            {
              key: "schools",
              label: (
                <span>
                  <BankOutlined /> Schools & Feature Plans ({schools.length})
                </span>
              ),
              children: (
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 16,
                      flexWrap: "wrap",
                      gap: 12,
                    }}
                  >
                    <Space wrap>
                      <Input
                        placeholder="Search by school name, code, or email..."
                        prefix={<SearchOutlined />}
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        style={{ width: 280 }}
                        allowClear
                      />
                      <Select
                        value={statusFilter}
                        onChange={setStatusFilter}
                        style={{ width: 150 }}
                      >
                        <Option value="all">All Statuses</Option>
                        <Option value="active">Active Only</Option>
                        <Option value="suspended">Suspended Only</Option>
                      </Select>
                    </Space>
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      Click <strong>Features</strong> on any row to configure modules & sub-features
                    </Text>
                  </div>

                  <Table
                    columns={schoolColumns}
                    dataSource={filteredSchools}
                    rowKey="_id"
                    loading={loading}
                    pagination={{ pageSize: 10 }}
                    scroll={{ x: 1120 }}
                  />
                </div>
              ),
            },
            {
              key: "matrix",
              label: (
                <span>
                  <AppstoreOutlined /> Feature Matrix
                </span>
              ),
              children: (
                <div>
                  <Alert
                    type="info"
                    showIcon
                    style={{ marginBottom: 16 }}
                    message="Live Cross-School Comparison Matrix"
                    description="Expand any feature row (+) to view and toggle its individual sub-features side by side across every school. Changes apply immediately."
                  />
                  <Table
                    columns={matrixColumns}
                    dataSource={matrixRows}
                    loading={loading}
                    pagination={false}
                    scroll={{ x: Math.max(750, 320 + schools.length * 160), y: 540 }}
                    bordered
                    size="small"
                  />
                </div>
              ),
            },
            {
              key: "adoption",
              label: (
                <span>
                  <CheckSquareOutlined /> Feature Catalog
                </span>
              ),
              children: (
                <Row gutter={[16, 16]}>
                  {catalog.map((feat) => {
                    const adoption = overview?.featureAdoption?.find(
                      (a) => a.key === feat.key
                    );
                    const pct =
                      adoption && adoption.totalSchools > 0
                        ? Math.round(
                            (adoption.enabledCount / adoption.totalSchools) * 100
                          )
                        : 0;
                    return (
                      <Col xs={24} md={12} lg={8} key={feat.key}>
                        <Card
                          size="small"
                          style={{
                            height: "100%",
                            borderRadius: 10,
                            border: "1px solid #e2e8f0",
                          }}
                          styles={{
                            body: {
                              height: "100%",
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "space-between",
                            },
                          }}
                        >
                          <div>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: 8,
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <Tag color="blue" style={{ marginBottom: 6 }}>
                                  {feat.category}
                                </Tag>
                                <Title level={5} style={{ margin: 0 }}>
                                  {feat.name}
                                </Title>
                              </div>
                              <Tag color="green" style={{ flexShrink: 0 }}>
                                {adoption?.enabledCount || 0}/{adoption?.totalSchools || 0} Schools
                              </Tag>
                            </div>
                            <Paragraph type="secondary" style={{ fontSize: 12, marginTop: 8, marginBottom: 8 }}>
                              {feat.description}
                            </Paragraph>
                            <Progress percent={pct} size="small" />
                          </div>
                          <div>
                            <Divider style={{ margin: "10px 0" }} />
                            <Text strong style={{ fontSize: 12 }}>
                              Sub-Features ({feat.subFeatures?.length || 0}):
                            </Text>
                            <div
                              style={{
                                marginTop: 8,
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 6,
                              }}
                            >
                              {(feat.subFeatures || []).map((s) => (
                                <Tag key={s.key} style={{ margin: 0 }}>
                                  {s.name}
                                </Tag>
                              ))}
                            </div>
                          </div>
                        </Card>
                      </Col>
                    );
                  })}
                </Row>
              ),
            },
          ]}
        />
      </Card>

      {/* ================================================================
          GRANULAR FEATURE & SUB-FEATURE CONFIGURATION DRAWER
         ================================================================ */}
      <Drawer
        title={
          <Space>
            <SlidersOutlined style={{ color: "#1677ff" }} />
            <span>
              Feature & Sub-Feature Control —{" "}
              <strong>{selectedSchool?.name}</strong> ({selectedSchool?.code})
            </span>
          </Space>
        }
        open={featureDrawerOpen}
        onClose={() => setFeatureDrawerOpen(false)}
        width={820}
        styles={{ wrapper: { maxWidth: "95vw" } }}
        extra={
          <Space>
            <Button onClick={() => setFeatureDrawerOpen(false)}>Cancel</Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={savingFeatures}
              onClick={handleSaveFeatures}
            >
              Save Feature Configuration
            </Button>
          </Space>
        }
      >
        {selectedSchool && (
          <div>
            {/* Summary & Quick Presets Bar */}
            <Card
              size="small"
              style={{
                marginBottom: 16,
                background: "#f8fafc",
                borderRadius: 10,
                border: "1px solid #e2e8f0",
              }}
            >
              <Row justify="space-between" align="middle" gutter={[12, 12]}>
                <Col xs={24} md={10}>
                  <Space direction="vertical" size={2}>
                    <Text strong style={{ fontSize: 15 }}>
                      {draftSummary.enabledMods} / {draftSummary.totalMods} Modules Enabled
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {draftSummary.enabledSubs} / {draftSummary.totalSubs} Sub-Features Active
                    </Text>
                  </Space>
                </Col>
                <Col xs={24} md={14} style={{ textAlign: "right" }}>
                  <Space wrap>
                    <Button size="small" type="primary" ghost onClick={() => applyPresetToDraft("all")}>
                      Enable All
                    </Button>
                    <Button size="small" onClick={() => applyPresetToDraft("core")}>
                      Core Academics Only
                    </Button>
                    <Button size="small" onClick={() => applyPresetToDraft("standard")}>
                      Standard Plan
                    </Button>
                    <Button size="small" danger onClick={() => applyPresetToDraft("none")}>
                      Disable All
                    </Button>
                  </Space>
                </Col>
              </Row>

              <Divider style={{ margin: "12px 0" }} />

              <Row gutter={[12, 12]} align="middle">
                <Col xs={24} sm={12}>
                  <Input
                    placeholder="Filter features or sub-features..."
                    prefix={<SearchOutlined />}
                    value={featureSearch}
                    onChange={(e) => setFeatureSearch(e.target.value)}
                    allowClear
                  />
                </Col>
                <Col xs={24} sm={12}>
                  <Select
                    style={{ width: "100%" }}
                    placeholder="Copy feature config from another school..."
                    value={copySourceSchoolId}
                    onChange={handleCopyFromSchool}
                    allowClear
                    suffixIcon={<CopyOutlined />}
                  >
                    {schools
                      .filter((s) => s._id !== selectedSchool._id)
                      .map((s) => (
                        <Option key={s._id} value={s._id}>
                          Copy from: {s.name} ({s.code})
                        </Option>
                      ))}
                  </Select>
                </Col>
              </Row>
            </Card>

            {/* Feature Cards List */}
            <Space direction="vertical" size="middle" style={{ width: "100%" }}>
              {drawerFilteredCatalog.map((feat) => {
                const featState = draftFeatures[feat.key] || {
                  enabled: true,
                  subFeatures: {},
                };
                const isParentOn = Boolean(featState.enabled);
                const subs = feat.subFeatures || [];
                const activeSubCount = subs.filter(
                  (s) => featState.subFeatures?.[s.key] !== false
                ).length;

                return (
                  <Card
                    key={feat.key}
                    size="small"
                    style={{
                      borderRadius: 10,
                      borderColor: isParentOn ? "#91caff" : "#e5e7eb",
                      background: isParentOn ? "#ffffff" : "#fafafa",
                    }}
                    title={
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 8,
                        }}
                      >
                        <Space>
                          <Switch
                            checked={isParentOn}
                            onChange={(val) => handleDraftParentToggle(feat.key, val)}
                          />
                          <span style={{ fontWeight: 700, fontSize: 15 }}>
                            {feat.name}
                          </span>
                          <Tag color={isParentOn ? "blue" : "default"}>
                            {feat.category}
                          </Tag>
                        </Space>
                        <Space>
                          <Tag color={isParentOn ? "success" : "error"}>
                            {isParentOn
                              ? `${activeSubCount}/${subs.length} Sub-Features ON`
                              : "Module Disabled"}
                          </Tag>
                          {subs.length > 0 && (
                            <Button
                              type="link"
                              size="small"
                              onClick={() =>
                                handleToggleAllSubFeatures(feat, !isParentOn || activeSubCount < subs.length)
                              }
                            >
                              {isParentOn && activeSubCount === subs.length
                                ? "Uncheck All"
                                : "Enable All Sub"}
                            </Button>
                          )}
                        </Space>
                      </div>
                    }
                  >
                    <Paragraph
                      type="secondary"
                      style={{ fontSize: 12, marginBottom: 12 }}
                    >
                      {feat.description}
                    </Paragraph>

                    {!isParentOn && (
                      <Alert
                        type="warning"
                        showIcon
                        style={{ marginBottom: 12, padding: "4px 12px" }}
                        message="Main module is OFF — all sub-features below are locked for this school until the main switch is turned ON."
                      />
                    )}

                    {/* Sub-features Grid */}
                    <Row gutter={[12, 12]}>
                      {subs.map((sub) => {
                        const isSubOn = featState.subFeatures?.[sub.key] !== false;
                        return (
                          <Col xs={24} sm={12} key={sub.key}>
                            <div
                              style={{
                                height: "100%",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: 12,
                                padding: "10px 12px",
                                borderRadius: 8,
                                border: "1px solid #f0f0f0",
                                background:
                                  isParentOn && isSubOn ? "#f6ffed" : "#f9fafb",
                                opacity: isParentOn ? 1 : 0.65,
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <Text strong style={{ fontSize: 13 }}>
                                  {sub.name}
                                </Text>
                                <br />
                                <Text type="secondary" style={{ fontSize: 11 }}>
                                  {sub.description}
                                </Text>
                              </div>
                              <Switch
                                size="small"
                                style={{ flexShrink: 0, marginTop: 2 }}
                                checked={isSubOn}
                                onChange={(val) =>
                                  handleDraftSubToggle(feat.key, sub.key, val)
                                }
                              />
                            </div>
                          </Col>
                        );
                      })}
                    </Row>
                  </Card>
                );
              })}
            </Space>
          </div>
        )}
      </Drawer>

      {/* ================================================================
          ONBOARD NEW SCHOOL MODAL
         ================================================================ */}
      <Modal
        title={
          <Space>
            <BankOutlined style={{ color: "#1677ff" }} />
            <span>Onboard New School & Provision Chairman</span>
          </Space>
        }
        open={createModalOpen}
        onCancel={() => setCreateModalOpen(false)}
        footer={null}
        width={680}
        destroyOnClose
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={handleCreateSchool}
          requiredMark={false}
        >
          <Divider orientation="left">1. Institution Information</Divider>
          <Row gutter={16}>
            <Col xs={24} sm={16}>
              <Form.Item
                name="name"
                label="School / Institution Name"
                rules={[{ required: true, message: "School name is required" }]}
              >
                <Input placeholder="e.g. Delhi Public Global School" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                name="code"
                label="Unique School Code"
                rules={[{ required: true, message: "Code is required" }]}
              >
                <Input placeholder="e.g. DPGS002" style={{ textTransform: "uppercase" }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="email" label="Official School Email">
                <Input placeholder="info@school.edu" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="phone" label="Official Phone">
                <Input placeholder="+91 9876543210" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="currentAcademicYear" label="Current Academic Session">
                <Input placeholder="2026-27" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="maxStudents" label="Student Capacity Limit">
                <InputNumber style={{ width: "100%" }} min={50} max={50000} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="address" label="Campus Address">
            <Input.TextArea rows={2} placeholder="Full campus address" />
          </Form.Item>

          <Form.Item
            name="preset"
            label="Initial Feature Package (Can be customized per sub-feature later)"
          >
            <Select>
              <Option value="all">Enterprise Plan — All 13 Modules & Sub-Features ON</Option>
              <Option value="standard">Standard Plan — Core + Fees + Exams + Attendance (No Transport/WhatsApp/Import)</Option>
              <Option value="core">Core Academics Only — Classes, Students, Teachers, Attendance & Fees</Option>
              <Option value="none">Start with All Disabled (Configure Manually)</Option>
            </Select>
          </Form.Item>

          <Divider orientation="left">2. Database Architecture (Per-School Isolation)</Divider>
          <Form.Item name="dbMode" label="Select Database Storage Mode">
            <Radio.Group
              value={createDbMode}
              onChange={(e) => {
                setCreateDbMode(e.target.value);
                setCreateTestStatus(null);
              }}
              buttonStyle="solid"
            >
              <Radio.Button value="shared">Platform Shared Database</Radio.Button>
              <Radio.Button value="dedicated">
                <DatabaseOutlined /> School's Own Dedicated MongoDB URI
              </Radio.Button>
            </Radio.Group>
          </Form.Item>

          {createDbMode === "dedicated" && (
            <Card
              size="small"
              style={{ marginBottom: 16, background: "#f0fdf4", borderColor: "#bbf7d0" }}
            >
              <Form.Item
                name="mongoUri"
                label="School's MongoDB Atlas Connection URI"
                rules={[
                  {
                    required: createDbMode === "dedicated",
                    message: "Please paste the school's MongoDB URI",
                  },
                ]}
              >
                <Input.Password
                  placeholder="mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/school_db"
                />
              </Form.Item>
              <Space wrap>
                <Button
                  icon={<LinkOutlined />}
                  loading={dbTesting}
                  onClick={() =>
                    handleTestMongoUri(createForm.getFieldValue("mongoUri"), "create")
                  }
                >
                  Test Live Connection
                </Button>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  System will automatically seed Roles, Permissions & Academic Session inside this DB.
                </Text>
              </Space>

              {createTestStatus && (
                <Alert
                  style={{ marginTop: 10 }}
                  type={createTestStatus.ok ? "success" : "error"}
                  showIcon
                  message={createTestStatus.msg}
                />
              )}

              <Collapse
                ghost
                size="small"
                style={{ marginTop: 8 }}
                items={[
                  {
                    key: "guide",
                    label: (
                      <Text strong style={{ fontSize: 12, color: "#15803d" }}>
                        How to create a dedicated MongoDB Atlas DB using the school's email?
                      </Text>
                    ),
                    children: (
                      <ol style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: "#374151" }}>
                        <li>Sign up at <strong>cloud.mongodb.com</strong> using the school's official email.</li>
                        <li>Create a free <strong>M0 Cluster</strong> and create a Database User (username + password).</li>
                        <li>Go to <strong>Network Access</strong> → Add IP Address → Click <strong>Allow Access from Anywhere (0.0.0.0/0)</strong>.</li>
                        <li>Click <strong>Connect → Drivers</strong>, copy the <code>mongodb+srv://...</code> URI, replace password, and paste above.</li>
                      </ol>
                    ),
                  },
                ]}
              />
            </Card>
          )}

          <Divider orientation="left">3. Chairman Account (Recommended)</Divider>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="chairmanName" label="Chairman Full Name">
                <Input placeholder="e.g. Dr. Arvind Verma" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="chairmanPhone" label="Chairman Phone">
                <Input placeholder="+91 9811111111" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="chairmanEmail" label="Chairman Login Email">
                <Input placeholder="chairman@dpgs.edu" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="chairmanPassword" label="Initial Password">
                <Input.Password placeholder="Min 6 characters" />
              </Form.Item>
            </Col>
          </Row>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
            <Button onClick={() => setCreateModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={creatingSchool}>
              Create School & Provision Features
            </Button>
          </div>
        </Form>
      </Modal>

      {/* ================================================================
          EDIT SCHOOL MODAL
         ================================================================ */}
      <Modal
        title={`Edit School — ${selectedSchool?.name}`}
        open={editModalOpen}
        onCancel={() => setEditModalOpen(false)}
        footer={null}
        width={600}
        destroyOnClose
      >
        <Form form={editForm} layout="vertical" onFinish={handleEditSchoolSubmit}>
          <Row gutter={16}>
            <Col xs={24} sm={16}>
              <Form.Item name="name" label="School Name" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="code" label="School Code" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="email" label="Email">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="phone" label="Phone">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="planName" label="Plan Label">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="maxStudents" label="Max Students">
                <InputNumber style={{ width: "100%" }} min={50} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="address" label="Address">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="notes" label="Super Admin Notes">
            <Input.TextArea rows={2} placeholder="Internal billing or onboarding notes" />
          </Form.Item>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button onClick={() => setEditModalOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={editingSchool}>
              Update School
            </Button>
          </div>
        </Form>
      </Modal>

      {/* ================================================================
          SCHOOL DETAILS & USERS INSPECTOR MODAL
         ================================================================ */}
      <Modal
        title={
          <Space>
            <SafetyCertificateOutlined style={{ color: "#1677ff" }} />
            <span>
              School Directory & Accounts — {schoolDetails?.school?.name}
            </span>
          </Space>
        }
        open={detailsModalOpen}
        onCancel={() => {
          setDetailsModalOpen(false);
          setResetUserModal(null);
          setShowCreateUserBox(false);
          createSchoolUserForm.resetFields();
        }}
        footer={null}
        width={820}
      >
        {detailsLoading ? (
          <div style={{ textAlign: "center", padding: 40 }}>
            <Spin />
          </div>
        ) : schoolDetails ? (
          <div>
            <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
              <Col xs={24} sm={8}>
                <Card size="small">
                  <Statistic title="Students" value={schoolDetails.stats?.students || 0} />
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card size="small">
                  <Statistic title="Teachers" value={schoolDetails.stats?.teachers || 0} />
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card size="small">
                  <Statistic title="Users (Sample 50)" value={schoolDetails.stats?.users || 0} />
                </Card>
              </Col>
            </Row>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <Title level={5} style={{ margin: 0 }}>
                School Accounts (Super Admin Exclusive Provisioning)
              </Title>
              <Button
                type="primary"
                size="small"
                icon={<PlusOutlined />}
                onClick={() => {
                  createSchoolUserForm.resetFields();
                  createSchoolUserForm.setFieldsValue({ role: "admin" });
                  setShowCreateUserBox(!showCreateUserBox);
                }}
              >
                {showCreateUserBox ? "Close Form" : "Create School Account"}
              </Button>
            </div>

            {showCreateUserBox && (
              <Card
                size="small"
                style={{ marginBottom: 16, background: "#f0f7ff", borderColor: "#bae0ff" }}
                title={`Create New Login Account for ${schoolDetails.school?.name}`}
              >
                <Form
                  form={createSchoolUserForm}
                  layout="vertical"
                  onFinish={handleCreateSchoolUserSubmit}
                  requiredMark={false}
                >
                  <Row gutter={12}>
                    <Col xs={24} sm={8}>
                      <Form.Item
                        name="role"
                        label="Account Role"
                        rules={[{ required: true }]}
                      >
                        <Select>
                          <Option value="chairman">Chairman</Option>
                          <Option value="principal">Principal</Option>
                          <Option value="admin">Admin</Option>
                          <Option value="accountant">Accountant</Option>
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Form.Item
                        name="name"
                        label="Full Name"
                        rules={[{ required: true, message: "Name required" }]}
                      >
                        <Input placeholder="e.g. Rajesh Verma" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Form.Item name="phone" label="Phone">
                        <Input placeholder="+91 98..." />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={12}>
                    <Col xs={24} sm={12}>
                      <Form.Item
                        name="email"
                        label="Login Email"
                        rules={[{ required: true, type: "email", message: "Valid email required" }]}
                      >
                        <Input placeholder="admin@school.edu" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                      <Form.Item
                        name="password"
                        label="Initial Password"
                        rules={[{ required: true, min: 6, message: "Min 6 chars" }]}
                      >
                        <Input.Password placeholder="Min 6 characters" />
                      </Form.Item>
                    </Col>
                  </Row>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                    <Button onClick={() => setShowCreateUserBox(false)}>Cancel</Button>
                    <Button type="primary" htmlType="submit" loading={creatingSchoolUser}>
                      Provision Account
                    </Button>
                  </div>
                </Form>
              </Card>
            )}

            <Table
              dataSource={schoolDetails.users || []}
              rowKey="_id"
              size="small"
              pagination={{ pageSize: 8 }}
              columns={[
                { title: "Name", dataIndex: "name", key: "name" },
                { title: "Email / Username", dataIndex: "email", key: "email" },
                {
                  title: "Role",
                  key: "role",
                  render: (_, u) => (
                    <Tag color="blue" style={{ textTransform: "uppercase" }}>
                      {u.role?.name || "user"}
                    </Tag>
                  ),
                },
                {
                  title: "Action",
                  key: "act",
                  render: (_, u) => (
                    <Button
                      size="small"
                      icon={<KeyOutlined />}
                      onClick={() => {
                        setResetUserModal(u);
                        setResetPasswordVal("");
                      }}
                    >
                      Reset Password
                    </Button>
                  ),
                },
              ]}
            />

            {resetUserModal && (
              <Card
                size="small"
                style={{ marginTop: 16, background: "#fffbe6", borderColor: "#ffe58f" }}
                title={`Reset Password for ${resetUserModal.name} (${resetUserModal.email})`}
              >
                <Space>
                  <Input.Password
                    placeholder="Enter new password (min 6 chars)"
                    value={resetPasswordVal}
                    onChange={(e) => setResetPasswordVal(e.target.value)}
                    style={{ width: 250 }}
                  />
                  <Button
                    type="primary"
                    loading={resettingPwd}
                    onClick={handleResetUserPassword}
                  >
                    Confirm Reset
                  </Button>
                  <Button onClick={() => setResetUserModal(null)}>Cancel</Button>
                </Space>
              </Card>
            )}
          </div>
        ) : null}
      </Modal>

      {/* ================================================================
          SCHOOL DEDICATED MONGODB CONFIGURATION MODAL
         ================================================================ */}
      <Modal
        title={
          <Space>
            <DatabaseOutlined style={{ color: "#10b981" }} />
            <span>
              Database Configuration — {selectedSchool?.name} ({selectedSchool?.code})
            </span>
          </Space>
        }
        open={dbModalOpen}
        onCancel={() => setDbModalOpen(false)}
        footer={null}
        width={680}
        destroyOnClose
      >
        {selectedSchool && (
          <div>
            <Card
              size="small"
              style={{ marginBottom: 16, background: "#f8fafc", borderRadius: 8 }}
            >
              <Row gutter={16} align="middle">
                <Col span={12}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Current Mode:
                  </Text>
                  <br />
                  <Tag
                    color={selectedSchool.dbMode === "dedicated" ? "success" : "blue"}
                    style={{ marginTop: 4 }}
                  >
                    {selectedSchool.dbMode === "dedicated"
                      ? "DEDICATED MONGODB ATLAS"
                      : "PLATFORM SHARED DB"}
                  </Tag>
                </Col>
                <Col span={12}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Connection URI (Masked):
                  </Text>
                  <br />
                  <Text code style={{ fontSize: 11 }}>
                    {selectedSchool.maskedMongoUri || "Uses Platform Default MONGO_URI"}
                  </Text>
                </Col>
              </Row>
            </Card>

            <Form form={dbForm} layout="vertical" onFinish={handleSaveSchoolDatabase}>
              <Form.Item name="dbMode" label="Database Mode">
                <Radio.Group
                  value={modalDbMode}
                  onChange={(e) => {
                    setModalDbMode(e.target.value);
                    setDbTestStatus(null);
                  }}
                  buttonStyle="solid"
                >
                  <Radio.Button value="shared">Platform Shared DB</Radio.Button>
                  <Radio.Button value="dedicated">
                    Dedicated School MongoDB URI
                  </Radio.Button>
                </Radio.Group>
              </Form.Item>

              {modalDbMode === "dedicated" && (
                <>
                  <Form.Item
                    name="mongoUri"
                    label={
                      selectedSchool.hasCustomUri
                        ? "New MongoDB URI (Leave blank to keep/re-verify existing URI)"
                        : "School's MongoDB Connection URI"
                    }
                    rules={[
                      {
                        required: !selectedSchool.hasCustomUri,
                        message: "Please enter the school's MongoDB URI",
                      },
                    ]}
                  >
                    <Input.Password placeholder="mongodb+srv://user:password@cluster0.xxxx.mongodb.net/school_db" />
                  </Form.Item>

                  <Space style={{ marginBottom: 14 }}>
                    <Button
                      icon={<LinkOutlined />}
                      loading={dbTesting}
                      onClick={() =>
                        handleTestMongoUri(dbForm.getFieldValue("mongoUri"), "modal")
                      }
                    >
                      Test Live Connection
                    </Button>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Ensure Atlas Network Access allows <code>0.0.0.0/0</code>
                    </Text>
                  </Space>

                  {dbTestStatus && (
                    <Alert
                      style={{ marginBottom: 16 }}
                      type={dbTestStatus.ok ? "success" : "error"}
                      showIcon
                      message={dbTestStatus.msg}
                    />
                  )}

                  <Divider orientation="left">
                    Provision Initial Admin Account in This DB (Optional)
                  </Divider>
                  <Row gutter={12}>
                    <Col xs={24} sm={8}>
                      <Form.Item name="initialAdminRole" label="Role">
                        <Select>
                          <Option value="chairman">Chairman</Option>
                          <Option value="principal">Principal</Option>
                          <Option value="admin">Admin</Option>
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={16}>
                      <Form.Item name="initialAdminName" label="Full Name">
                        <Input placeholder="e.g. Dr. Arvind Verma" />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={12}>
                    <Col xs={24} sm={12}>
                      <Form.Item name="initialAdminEmail" label="Login Email">
                        <Input placeholder="chairman@school.edu" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                      <Form.Item name="initialAdminPassword" label="Initial Password">
                        <Input.Password placeholder="Min 6 characters" />
                      </Form.Item>
                    </Col>
                  </Row>
                </>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                <Button onClick={() => setDbModalOpen(false)}>Cancel</Button>
                <Button type="primary" htmlType="submit" loading={dbSaving} icon={<SaveOutlined />}>
                  Save & Connect Database
                </Button>
              </div>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
}
