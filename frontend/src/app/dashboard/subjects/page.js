"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Card,
  Tabs,
  Table,
  Button,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  Radio,
  Divider,
  Popconfirm,
  Typography,
  Row,
  Col,
  message,
} from "antd";
import {
  BookOutlined,
  PlusOutlined,
  ReloadOutlined,
  EditOutlined,
  DeleteOutlined,
  ApartmentOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import api from "@/lib/api";

const { Title, Text } = Typography;
const { Option } = Select;

export default function SubjectsPage() {
  const [activeTab, setActiveTab] = useState("mapping");
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [filterSections, setFilterSections] = useState([]);
  const [modalSections, setModalSections] = useState([]);
  const [catalogModalSections, setCatalogModalSections] = useState([]);

  const [academicYears, setAcademicYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);
  const [selectedSection, setSelectedSection] = useState(null);

  const [classSubjects, setClassSubjects] = useState([]);
  const [loading, setLoading] = useState(false);

  // Modal States
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [mappingSubjectMode, setMappingSubjectMode] = useState("existing");
  const [submitting, setSubmitting] = useState(false);

  const [subjectForm] = Form.useForm();
  const [assignForm] = Form.useForm();

  const fetchSectionsForClass = async (classId) => {
    if (!classId) return [];
    try {
      const { data } = await api.get(`/sections?classId=${classId}`);
      if (data.success) {
        return data.data?.sections || [];
      }
    } catch (err) {
      console.error("Failed to load sections:", err);
    }
    return [];
  };

  // Fetch initial academic years and subjects
  const fetchInitialData = useCallback(async () => {
    try {
      const [yearRes, subjectRes] = await Promise.all([
        api.get("/academic-years"),
        api.get("/subjects"),
      ]);
      if (yearRes.data.success) {
        const years = yearRes.data.data?.academicYears || [];
        setAcademicYears(years);
        const current = years.find((y) => y.isCurrent) || years[0];
        if (current) {
          setSelectedYear(current._id);
        }
      }
      if (subjectRes.data.success) {
        setSubjects(subjectRes.data.data?.subjects || []);
      }
    } catch (err) {
      console.error("Failed to load initial data:", err);
    }
  }, []);

  const fetchClasses = useCallback(async (yearId) => {
    if (!yearId) return;
    try {
      const { data } = await api.get(`/classes?academicYear=${yearId}`);
      if (data.success) {
        const clsList = data.data?.classes || [];
        setClasses(clsList);
        if (clsList.length > 0) {
          setSelectedClass((prev) => prev || clsList[0]._id);
        } else {
          setSelectedClass(null);
        }
      }
    } catch (err) {
      console.error("Failed to load classes:", err);
    }
  }, []);

  const fetchSubjects = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/subjects");
      if (data.success) {
        setSubjects(data.data?.subjects || []);
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to load subjects");
    } finally {
      setLoading(false);
    }
  };

  const fetchClassSubjects = useCallback(async (yearId, classId, sectionId) => {
    if (!yearId) return;
    setLoading(true);
    try {
      let query = `academicYear=${yearId}`;
      if (classId) query += `&classId=${classId}`;
      if (sectionId) query += `&sectionId=${sectionId}`;
      const { data } = await api.get(`/class-subjects?${query}`);
      if (data.success) {
        setClassSubjects(data.data?.classSubjects || []);
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to load class subjects");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  useEffect(() => {
    if (selectedYear) {
      fetchClasses(selectedYear);
    }
  }, [selectedYear, fetchClasses]);

  useEffect(() => {
    setSelectedSection(null);
    if (!selectedClass) {
      setFilterSections([]);
      return;
    }
    fetchSectionsForClass(selectedClass).then(setFilterSections);
  }, [selectedClass]);

  useEffect(() => {
    if (selectedYear) {
      fetchClassSubjects(selectedYear, selectedClass, selectedSection);
    }
  }, [selectedYear, selectedClass, selectedSection, fetchClassSubjects]);

  // Subject Master Modal Actions
  const handleOpenSubjectModal = (record = null) => {
    setEditingSubject(record);
    setCatalogModalSections([]);
    if (record) {
      subjectForm.setFieldsValue({
        name: record.name,
        code: record.code,
        type: record.type || "theory",
        maxMarks: record.maxMarks || 100,
        passingMarks: record.passingMarks || 40,
        isOptional: record.isOptional || false,
        assignClassId: undefined,
        assignSectionIds: [],
      });
    } else {
      subjectForm.resetFields();
      subjectForm.setFieldsValue({
        type: "theory",
        maxMarks: 100,
        passingMarks: 40,
        isOptional: false,
        assignClassId: undefined,
        assignSectionIds: [],
      });
    }
    setSubjectModalOpen(true);
  };

  const handleCatalogClassChange = async (classId) => {
    subjectForm.setFieldsValue({ assignSectionIds: [] });
    const list = await fetchSectionsForClass(classId);
    setCatalogModalSections(list);
  };

  const handleSubjectSubmit = async (values) => {
    setSubmitting(true);
    try {
      const payload = {
        name: values.name.trim(),
        code: values.code.trim().toUpperCase(),
        type: values.type,
        maxMarks: Number(values.maxMarks),
        passingMarks: Number(values.passingMarks),
        isOptional: values.isOptional || false,
      };

      let createdSubjectId = null;
      if (editingSubject) {
        const { data } = await api.put(`/subjects/${editingSubject._id}`, payload);
        if (data.success) message.success("Subject updated successfully");
      } else {
        const { data } = await api.post("/subjects", payload);
        if (data.success) {
          createdSubjectId = data.data?.subject?._id;
          message.success("Subject created successfully");
        }
      }

      // Optional instant class & section assignment
      if (!editingSubject && createdSubjectId && values.assignClassId && selectedYear) {
        await api.post("/class-subjects", {
          academicYear: selectedYear,
          classId: values.assignClassId,
          sectionIds:
            Array.isArray(values.assignSectionIds) && values.assignSectionIds.length > 0
              ? values.assignSectionIds
              : undefined,
          subjectId: createdSubjectId,
          isCompulsory: !values.isOptional,
          periodsPerWeek: 5,
          maxMarks: Number(values.maxMarks),
          passingMarks: Number(values.passingMarks),
        });
        message.success("Assigned to selected class/section(s) as well");
        fetchClassSubjects(selectedYear, selectedClass, selectedSection);
      }

      setSubjectModalOpen(false);
      subjectForm.resetFields();
      fetchSubjects();
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to save subject");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubject = async (id) => {
    try {
      const { data } = await api.delete(`/subjects/${id}`);
      if (data.success) {
        message.success("Subject deleted successfully");
        fetchSubjects();
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to delete subject");
    }
  };

  // Class & Section Subject Mapping Modal Actions
  const handleAssignClassChange = async (classId) => {
    assignForm.setFieldsValue({ sectionId: "ALL", sectionIds: [] });
    const list = await fetchSectionsForClass(classId);
    setModalSections(list);
  };

  const handleOpenAssignModal = async (record = null, defaultMode = "create") => {
    setEditingAssignment(record);
    if (record) {
      setMappingSubjectMode("existing");
      const clsId = record.class?._id || record.class;
      const secs = await fetchSectionsForClass(clsId);
      setModalSections(secs);
      assignForm.setFieldsValue({
        classId: clsId,
        sectionId: record.section?._id || record.section || "ALL",
        subjectId: record.subject?._id || record.subject,
        isCompulsory: record.isCompulsory ?? true,
        periodsPerWeek: record.periodsPerWeek || 5,
        maxMarks: record.maxMarks || 100,
        passingMarks: record.passingMarks || 40,
      });
    } else {
      setMappingSubjectMode(defaultMode);
      const initialClassId = selectedClass || (classes[0]?._id ?? undefined);
      const secs = initialClassId ? await fetchSectionsForClass(initialClassId) : [];
      setModalSections(secs);
      assignForm.resetFields();
      assignForm.setFieldsValue({
        classId: initialClassId,
        sectionIds: selectedSection ? [selectedSection] : [],
        subjectType: "theory",
        isCompulsory: true,
        periodsPerWeek: 5,
        maxMarks: 100,
        passingMarks: 40,
      });
    }
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = async (values) => {
    setSubmitting(true);
    try {
      if (editingAssignment) {
        const { data } = await api.put(`/class-subjects/${editingAssignment._id}`, {
          sectionId: values.sectionId || "ALL",
          isCompulsory: values.isCompulsory,
          periodsPerWeek: Number(values.periodsPerWeek),
          maxMarks: Number(values.maxMarks),
          passingMarks: Number(values.passingMarks),
        });
        if (data.success) message.success("Class & section subject updated successfully");
      } else {
        const payload = {
          academicYear: selectedYear,
          classId: values.classId,
          sectionIds:
            Array.isArray(values.sectionIds) && values.sectionIds.length > 0
              ? values.sectionIds
              : undefined,
          isCompulsory: values.isCompulsory,
          periodsPerWeek: Number(values.periodsPerWeek),
          maxMarks: Number(values.maxMarks),
          passingMarks: Number(values.passingMarks),
        };

        if (mappingSubjectMode === "create") {
          payload.newSubject = {
            name: values.newSubjectName.trim(),
            code: values.newSubjectCode.trim().toUpperCase(),
            type: values.subjectType || "theory",
            isOptional: !values.isCompulsory,
          };
        } else {
          payload.subjectId = values.subjectId;
        }

        const { data } = await api.post("/class-subjects", payload);
        if (data.success) {
          message.success(data.message || "Subject added to class & section successfully");
          if (mappingSubjectMode === "create") {
            fetchSubjects();
          }
        }
      }
      setAssignModalOpen(false);
      assignForm.resetFields();
      fetchClassSubjects(selectedYear, selectedClass, selectedSection);
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to save class/section subject");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAssignment = async (id) => {
    try {
      const { data } = await api.delete(`/class-subjects/${id}`);
      if (data.success) {
        message.success("Subject removed from class/section");
        fetchClassSubjects(selectedYear, selectedClass, selectedSection);
      }
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to remove subject");
    }
  };

  // Master Table Columns
  const subjectColumns = [
    {
      title: "Subject Name",
      dataIndex: "name",
      key: "name",
      render: (text) => <Text strong style={{ fontSize: 14 }}>{text}</Text>,
    },
    {
      title: "Subject Code",
      dataIndex: "code",
      key: "code",
      render: (code) => <Tag color="blue">{code}</Tag>,
    },
    {
      title: "Type",
      dataIndex: "type",
      key: "type",
      render: (t) => (
        <Tag color={t === "practical" ? "orange" : t === "both" ? "purple" : "cyan"}>
          {(t || "THEORY").toUpperCase()}
        </Tag>
      ),
    },
    {
      title: "Default Max Marks",
      dataIndex: "maxMarks",
      key: "maxMarks",
      render: (m) => m ?? 100,
    },
    {
      title: "Passing Marks",
      dataIndex: "passingMarks",
      key: "passingMarks",
      render: (p) => p ?? 40,
    },
    {
      title: "Optional",
      dataIndex: "isOptional",
      key: "isOptional",
      render: (opt) =>
        opt ? <Tag color="warning">Optional</Tag> : <Tag color="success">Core</Tag>,
    },
    {
      title: "Actions",
      key: "actions",
      width: 120,
      render: (_, r) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            size="small"
            onClick={() => handleOpenSubjectModal(r)}
          />
          <Popconfirm
            title="Delete subject"
            description="Are you sure you want to delete this subject?"
            onConfirm={() => handleDeleteSubject(r._id)}
            okText="Yes"
            cancelText="No"
            okButtonProps={{ danger: true }}
          >
            <Button type="text" danger icon={<DeleteOutlined />} size="small" />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // Class & Section Subject Mapping Columns
  const mappingColumns = [
    {
      title: "Subject",
      key: "subjectName",
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <Text strong>{r.subject?.name || "N/A"}</Text>
          <Space size={4}>
            <Tag color="blue">{r.subject?.code || "N/A"}</Tag>
            <Tag
              color={
                r.subject?.type === "practical"
                  ? "orange"
                  : r.subject?.type === "both"
                    ? "purple"
                    : "cyan"
              }
            >
              {(r.subject?.type || "THEORY").toUpperCase()}
            </Tag>
          </Space>
        </Space>
      ),
    },
    {
      title: "Class / Grade",
      key: "className",
      render: (_, r) => <Tag color="processing">{r.class?.name || "N/A"}</Tag>,
    },
    {
      title: "Section Scope",
      key: "sectionName",
      render: (_, r) =>
        r.section ? (
          <Tag color="geekblue">Section {r.section.name}</Tag>
        ) : (
          <Tag color="purple">All Sections (Class-Wide)</Tag>
        ),
    },
    {
      title: "Nature",
      dataIndex: "isCompulsory",
      key: "isCompulsory",
      render: (comp) =>
        comp !== false ? (
          <Tag color="green" icon={<CheckCircleOutlined />}>
            COMPULSORY
          </Tag>
        ) : (
          <Tag color="orange">ELECTIVE</Tag>
        ),
    },
    {
      title: "Periods / Week",
      dataIndex: "periodsPerWeek",
      key: "periodsPerWeek",
      render: (p) => `${p ?? 5} Periods`,
    },
    {
      title: "Marks (Pass / Max)",
      key: "marks",
      render: (_, r) => `${r.passingMarks ?? 40} / ${r.maxMarks ?? 100}`,
    },
    {
      title: "Actions",
      key: "actions",
      width: 120,
      render: (_, r) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            size="small"
            onClick={() => handleOpenAssignModal(r)}
          />
          <Popconfirm
            title="Remove subject"
            description="Remove this subject from this class & section?"
            onConfirm={() => handleDeleteAssignment(r._id)}
            okText="Yes, Remove"
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
          >
            <Button type="text" danger icon={<DeleteOutlined />} size="small" />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card style={{ borderRadius: 12 }}>
        <Row
          justify="space-between"
          align="middle"
          style={{ marginBottom: 20 }}
          gutter={[16, 16]}
        >
          <Col>
            <Title level={4} style={{ margin: 0 }}>
              Subjects & Curriculum Master
            </Title>
            <Text type="secondary">
              Create and configure subjects specifically for each Class/Grade and Section
            </Text>
          </Col>

          <Col>
            <Space wrap>
              {activeTab === "mapping" && (
                <>
                  <Select
                    value={selectedYear}
                    onChange={setSelectedYear}
                    style={{ width: 185 }}
                    placeholder="Academic Session"
                  >
                    {academicYears.map((y) => (
                      <Option key={y._id} value={y._id}>
                        {y.name} {y.isCurrent && "★ (Current)"}
                      </Option>
                    ))}
                  </Select>

                  <Select
                    value={selectedClass}
                    onChange={setSelectedClass}
                    style={{ width: 165 }}
                    placeholder="All Classes"
                    allowClear
                  >
                    {classes.map((c) => (
                      <Option key={c._id} value={c._id}>
                        {c.name}
                      </Option>
                    ))}
                  </Select>

                  <Select
                    value={selectedSection}
                    onChange={setSelectedSection}
                    style={{ width: 155 }}
                    placeholder="All Sections"
                    disabled={!selectedClass}
                    allowClear
                  >
                    {filterSections.map((s) => (
                      <Option key={s._id} value={s._id}>
                        Section {s.name}
                      </Option>
                    ))}
                  </Select>
                </>
              )}

              <Button
                icon={<ReloadOutlined />}
                onClick={() => {
                  fetchSubjects();
                  if (selectedYear)
                    fetchClassSubjects(selectedYear, selectedClass, selectedSection);
                }}
              >
                Refresh
              </Button>

              {activeTab === "master" ? (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => handleOpenSubjectModal()}
                >
                  Create Subject
                </Button>
              ) : (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => handleOpenAssignModal(null, "create")}
                  disabled={!selectedYear || classes.length === 0}
                >
                  Create / Assign Subject
                </Button>
              )}
            </Space>
          </Col>
        </Row>

        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: "mapping",
              label: (
                <span>
                  <ApartmentOutlined /> Class & Section Subjects ({classSubjects.length})
                </span>
              ),
              children: (
                <Table
                  columns={mappingColumns}
                  dataSource={classSubjects}
                  rowKey="_id"
                  loading={loading}
                  pagination={{ pageSize: 12 }}
                />
              ),
            },
            {
              key: "master",
              label: (
                <span>
                  <BookOutlined /> Central Subjects Catalog ({subjects.length})
                </span>
              ),
              children: (
                <Table
                  columns={subjectColumns}
                  dataSource={subjects}
                  rowKey="_id"
                  loading={loading}
                  pagination={{ pageSize: 12 }}
                />
              ),
            },
          ]}
        />
      </Card>

      {/* Central Subject Catalog Modal */}
      <Modal
        title={editingSubject ? "Edit Subject" : "Create New Subject"}
        open={subjectModalOpen}
        onCancel={() => setSubjectModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form
          form={subjectForm}
          layout="vertical"
          onFinish={handleSubjectSubmit}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="name"
            label="Subject Name"
            rules={[{ required: true, message: "Enter subject name (e.g. Mathematics)" }]}
          >
            <Input placeholder="e.g. Mathematics" />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="code"
                label="Subject Code"
                rules={[{ required: true, message: "Enter code (e.g. MATH101)" }]}
              >
                <Input placeholder="e.g. MATH101" style={{ textTransform: "uppercase" }} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="type"
                label="Subject Type"
                rules={[{ required: true, message: "Select type" }]}
              >
                <Select>
                  <Option value="theory">Theory</Option>
                  <Option value="practical">Practical</Option>
                  <Option value="both">Theory + Practical</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="maxMarks" label="Maximum Marks">
                <InputNumber min={1} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="passingMarks" label="Passing Marks">
                <InputNumber min={0} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="isOptional"
            label="Is this an Optional / Elective subject by default?"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          {!editingSubject && classes.length > 0 && (
            <>
              <Divider style={{ margin: "12px 0" }}>
                Optional: Link Immediately to Class & Section
              </Divider>
              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item name="assignClassId" label="Class / Grade">
                    <Select
                      placeholder="Optional"
                      allowClear
                      onChange={handleCatalogClassChange}
                    >
                      {classes.map((c) => (
                        <Option key={c._id} value={c._id}>
                          {c.name}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item name="assignSectionIds" label="Section(s)">
                    <Select
                      mode="multiple"
                      placeholder="All Sections if empty"
                      allowClear
                      disabled={catalogModalSections.length === 0}
                    >
                      {catalogModalSections.map((s) => (
                        <Option key={s._id} value={s._id}>
                          Section {s.name}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
            </>
          )}

          <div style={{ textAlign: "right", marginTop: 24 }}>
            <Space>
              <Button onClick={() => setSubjectModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {editingSubject ? "Save Changes" : "Create Subject"}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      {/* Class & Section Subject Assignment / Creation Modal */}
      <Modal
        title={
          editingAssignment
            ? "Edit Class & Section Subject"
            : "Create or Assign Subject for Class & Section"
        }
        open={assignModalOpen}
        onCancel={() => setAssignModalOpen(false)}
        footer={null}
        width={620}
        destroyOnClose
      >
        <Form
          form={assignForm}
          layout="vertical"
          onFinish={handleAssignSubmit}
          style={{ marginTop: 16 }}
        >
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="classId"
                label="Target Class / Grade"
                rules={[{ required: true, message: "Select class" }]}
              >
                <Select
                  placeholder="Select Class"
                  disabled={!!editingAssignment}
                  onChange={handleAssignClassChange}
                >
                  {classes.map((c) => (
                    <Option key={c._id} value={c._id}>
                      {c.name} ({c.code})
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              {editingAssignment ? (
                <Form.Item name="sectionId" label="Section Scope">
                  <Select>
                    <Option value="ALL">All Sections (Class-Wide)</Option>
                    {modalSections.map((s) => (
                      <Option key={s._id} value={s._id}>
                        Section {s.name}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              ) : (
                <Form.Item
                  name="sectionIds"
                  label="Target Section(s)"
                  tooltip="Select one or more sections, or leave empty to apply to all sections of this grade."
                >
                  <Select
                    mode="multiple"
                    placeholder="All Sections (if left empty)"
                    allowClear
                  >
                    {modalSections.map((s) => (
                      <Option key={s._id} value={s._id}>
                        Section {s.name}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              )}
            </Col>
          </Row>

          {!editingAssignment && (
            <Form.Item label="How would you like to add this subject?">
              <Radio.Group
                value={mappingSubjectMode}
                onChange={(e) => setMappingSubjectMode(e.target.value)}
                optionType="button"
                buttonStyle="solid"
              >
                <Radio.Button value="create">Create New Subject</Radio.Button>
                <Radio.Button value="existing">Pick From Catalog</Radio.Button>
              </Radio.Group>
            </Form.Item>
          )}

          {mappingSubjectMode === "create" && !editingAssignment ? (
            <Row gutter={16}>
              <Col xs={24} sm={10}>
                <Form.Item
                  name="newSubjectName"
                  label="Subject Name"
                  rules={[{ required: true, message: "Enter subject name" }]}
                >
                  <Input placeholder="e.g. Physics" />
                </Form.Item>
              </Col>
              <Col xs={12} sm={7}>
                <Form.Item
                  name="newSubjectCode"
                  label="Subject Code"
                  rules={[{ required: true, message: "Enter unique code" }]}
                >
                  <Input
                    placeholder="e.g. PHY-11A"
                    style={{ textTransform: "uppercase" }}
                  />
                </Form.Item>
              </Col>
              <Col xs={12} sm={7}>
                <Form.Item name="subjectType" label="Type">
                  <Select>
                    <Option value="theory">Theory</Option>
                    <Option value="practical">Practical</Option>
                    <Option value="both">Theory + Practical</Option>
                  </Select>
                </Form.Item>
              </Col>
            </Row>
          ) : (
            <Form.Item
              name="subjectId"
              label="Select Existing Subject"
              rules={[{ required: true, message: "Select subject" }]}
            >
              <Select
                placeholder="Select Subject"
                disabled={!!editingAssignment}
                showSearch
                optionFilterProp="children"
              >
                {subjects.map((s) => (
                  <Option key={s._id} value={s._id}>
                    {s.name} ({s.code}) - {s.type}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          )}

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="periodsPerWeek"
                label="Weekly Periods"
                rules={[{ required: true, message: "Enter periods" }]}
              >
                <InputNumber min={1} max={30} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="isCompulsory"
                label="Subject Nature"
                valuePropName="checked"
              >
                <Switch
                  checkedChildren="Compulsory"
                  unCheckedChildren="Elective"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="maxMarks" label="Exam Max Marks">
                <InputNumber min={1} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="passingMarks" label="Exam Passing Marks">
                <InputNumber min={0} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>

          <div style={{ textAlign: "right", marginTop: 24 }}>
            <Space>
              <Button onClick={() => setAssignModalOpen(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {editingAssignment
                  ? "Save Changes"
                  : mappingSubjectMode === "create"
                    ? "Create & Assign Subject"
                    : "Assign Subject"}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
