const ClassSubject = require("../models/ClassSubject");
const Class = require("../models/Class");
const Section = require("../models/Section");
const Subject = require("../models/Subject");
const AcademicYear = require("../models/AcademicYear");

const LEGACY_INDEX_NAME = "school_1_academicYear_1_class_1_subject_1";
const syncedTenantDbs = new Set();

/**
 * Ensures legacy 4-field unique index is dropped in tenant DBs so the same subject
 * can be mapped independently to multiple sections within the same class.
 */
const ensureClassSubjectSectionIndex = async () => {
  try {
    const col = ClassSubject.collection;
    const dbKey = col?.db?.name || "default";
    if (syncedTenantDbs.has(dbKey)) return;

    const indexes = await col.indexes().catch(() => []);
    const hasLegacy = indexes.some((idx) => idx.name === LEGACY_INDEX_NAME);
    if (hasLegacy) {
      await col.dropIndex(LEGACY_INDEX_NAME).catch(() => {});
    }
    await ClassSubject.createIndexes().catch(() => {});
    syncedTenantDbs.add(dbKey);
  } catch {
    // Non-fatal fallback; index errors are still handled during write
  }
};

const createClassSubject = async (req, res) => {
  try {
    await ensureClassSubjectSectionIndex();

    const {
      academicYear,
      classId,
      sectionId,
      sectionIds,
      subjectId,
      newSubject,
      isCompulsory,
      periodsPerWeek,
      maxMarks,
      passingMarks,
    } = req.body;

    const schoolId = req.user.school._id;

    if (!academicYear || !classId || (!subjectId && !newSubject)) {
      return res.status(400).json({
        success: false,
        message: "Academic year, class, and subject details are required",
      });
    }

    const year = await AcademicYear.findOne({
      _id: academicYear,
      school: schoolId,
    });

    if (!year) {
      return res.status(404).json({
        success: false,
        message: "Academic year not found",
      });
    }

    const classData = await Class.findOne({
      _id: classId,
      school: schoolId,
      academicYear,
    });

    if (!classData) {
      return res.status(404).json({
        success: false,
        message: "Class not found",
      });
    }

    let resolvedSubject = null;
    if (subjectId) {
      resolvedSubject = await Subject.findOne({
        _id: subjectId,
        school: schoolId,
      });
      if (!resolvedSubject) {
        return res.status(404).json({
          success: false,
          message: "Subject not found",
        });
      }
    } else if (newSubject) {
      const { name, code, type, isOptional } = newSubject;
      if (!name || !code) {
        return res.status(400).json({
          success: false,
          message: "Subject name and code are required when creating a subject",
        });
      }
      const normalizedCode = code.trim().toUpperCase();
      const existingByCode = await Subject.findOne({
        school: schoolId,
        code: normalizedCode,
      });
      if (existingByCode) {
        return res.status(409).json({
          success: false,
          message: `Subject with code "${normalizedCode}" already exists in catalog. Select it from Existing Subjects instead.`,
        });
      }
      resolvedSubject = await Subject.create({
        school: schoolId,
        name: name.trim(),
        code: normalizedCode,
        type: type || "theory",
        maxMarks: Number(maxMarks) || Number(newSubject.maxMarks) || 100,
        passingMarks:
          passingMarks !== undefined
            ? Number(passingMarks)
            : newSubject.passingMarks !== undefined
              ? Number(newSubject.passingMarks)
              : 33,
        isOptional: isOptional !== undefined ? Boolean(isOptional) : isCompulsory === false,
      });
    }

    // Determine target sections: array of sectionIds, single sectionId, or [null] (All Sections)
    let targets = [null];
    if (Array.isArray(sectionIds) && sectionIds.length > 0) {
      const cleaned = sectionIds.filter((id) => id && id !== "ALL");
      targets = cleaned.length > 0 ? [...new Set(cleaned.map(String))] : [null];
    } else if (sectionId && sectionId !== "ALL") {
      targets = [String(sectionId)];
    }

    // Validate all non-null section targets belong to class & academic year
    const nonNullSectionIds = targets.filter(Boolean);
    if (nonNullSectionIds.length > 0) {
      const validSections = await Section.find({
        _id: { $in: nonNullSectionIds },
        school: schoolId,
        academicYear,
        class: classId,
      }).select("_id");

      if (validSections.length !== nonNullSectionIds.length) {
        return res.status(404).json({
          success: false,
          message: "One or more selected sections do not belong to this class",
        });
      }
    }

    const created = [];
    const skipped = [];

    for (const targetSection of targets) {
      const existing = await ClassSubject.findOne({
        school: schoolId,
        academicYear,
        class: classId,
        section: targetSection || null,
        subject: resolvedSubject._id,
      });

      if (existing) {
        skipped.push(targetSection);
        continue;
      }

      const doc = await ClassSubject.create({
        school: schoolId,
        academicYear,
        class: classId,
        section: targetSection || null,
        subject: resolvedSubject._id,
        isCompulsory: isCompulsory ?? true,
        periodsPerWeek: periodsPerWeek || 5,
        maxMarks: maxMarks ?? resolvedSubject.maxMarks ?? 100,
        passingMarks: passingMarks ?? resolvedSubject.passingMarks ?? 33,
      });
      created.push(doc);
    }

    if (created.length === 0) {
      return res.status(409).json({
        success: false,
        message:
          targets.length === 1 && targets[0] === null
            ? "Subject is already assigned to this class"
            : "Subject is already assigned to the selected class/section(s)",
      });
    }

    res.status(201).json({
      success: true,
      message:
        created.length > 1
          ? `Subject assigned across ${created.length} sections successfully`
          : "Subject assigned successfully",
      data: {
        classSubject: created[0],
        classSubjects: created,
        subject: resolvedSubject,
        skippedCount: skipped.length,
      },
    });
  } catch (error) {
    console.error("Create Class Subject Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to assign subject",
    });
  }
};

const getClassSubjects = async (req, res) => {
  try {
    const filter = {
      school: req.user.school._id,
    };

    if (req.query.academicYear) {
      filter.academicYear = req.query.academicYear;
    }

    if (req.query.classId) {
      filter.class = req.query.classId;
    }

    const { sectionId, exactSection } = req.query;
    if (sectionId) {
      if (exactSection === "true") {
        filter.section = sectionId === "ALL" ? null : sectionId;
      } else if (sectionId !== "ALL") {
        // Include section-specific mappings AND class-wide (section: null) mappings
        filter.$or = [{ section: sectionId }, { section: null }, { section: { $exists: false } }];
      }
    }

    const rawMappings = await ClassSubject.find(filter)
      .populate("academicYear", "name")
      .populate("class", "name code")
      .populate("section", "name code")
      .populate("subject", "name code type maxMarks passingMarks isOptional isActive")
      .sort({ createdAt: -1 });

    // When fetching for a specific section (e.g., Teacher Assignment or Attendance dropdown),
    // deduplicate by subject._id preferring section-specific mapping over class-wide fallback
    let classSubjects = rawMappings;
    if (sectionId && exactSection !== "true" && sectionId !== "ALL") {
      const bySubject = new Map();
      for (const item of rawMappings) {
        const sid = item.subject?._id ? String(item.subject._id) : null;
        if (!sid) continue;
        const existing = bySubject.get(sid);
        if (!existing || (!existing.section && item.section)) {
          bySubject.set(sid, item);
        }
      }
      classSubjects = Array.from(bySubject.values());
    }

    classSubjects.sort((a, b) =>
      (a.subject?.name || "").localeCompare(b.subject?.name || "")
    );

    res.status(200).json({
      success: true,
      data: {
        classSubjects,
      },
    });
  } catch (error) {
    console.error("Get Class Subjects Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch class subjects",
    });
  }
};

const getClassSubjectById = async (req, res) => {
  try {
    const classSubject = await ClassSubject.findOne({
      _id: req.params.id,
      school: req.user.school._id,
    })
      .populate("academicYear", "name")
      .populate("class", "name code")
      .populate("section", "name code")
      .populate("subject", "name code type");

    if (!classSubject) {
      return res.status(404).json({
        success: false,
        message: "Class subject not found",
      });
    }

    res.status(200).json({
      success: true,
      data: {
        classSubject,
      },
    });
  } catch (error) {
    console.error("Get Class Subject Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch class subject",
    });
  }
};

const updateClassSubject = async (req, res) => {
  try {
    const classSubject = await ClassSubject.findOne({
      _id: req.params.id,
      school: req.user.school._id,
    });

    if (!classSubject) {
      return res.status(404).json({
        success: false,
        message: "Class subject not found",
      });
    }

    const allowedFields = [
      "isCompulsory",
      "periodsPerWeek",
      "maxMarks",
      "passingMarks",
      "isActive",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        classSubject[field] = req.body[field];
      }
    });

    if (req.body.sectionId !== undefined) {
      const nextSection =
        req.body.sectionId && req.body.sectionId !== "ALL" ? req.body.sectionId : null;
      if (nextSection) {
        const secExists = await Section.findOne({
          _id: nextSection,
          school: req.user.school._id,
          academicYear: classSubject.academicYear,
          class: classSubject.class,
        });
        if (!secExists) {
          return res.status(404).json({
            success: false,
            message: "Selected section does not belong to this class",
          });
        }
      }
      classSubject.section = nextSection;
    }

    await classSubject.save();

    res.status(200).json({
      success: true,
      message: "Class subject updated successfully",
      data: {
        classSubject,
      },
    });
  } catch (error) {
    console.error("Update Class Subject Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update class subject",
    });
  }
};

const deleteClassSubject = async (req, res) => {
  try {
    const classSubject = await ClassSubject.findOne({
      _id: req.params.id,
      school: req.user.school._id,
    });

    if (!classSubject) {
      return res.status(404).json({
        success: false,
        message: "Class subject not found",
      });
    }

    await classSubject.deleteOne();

    res.status(200).json({
      success: true,
      message: "Subject removed from class successfully",
    });
  } catch (error) {
    console.error("Delete Class Subject Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to remove subject",
    });
  }
};

module.exports = {
  createClassSubject,
  getClassSubjects,
  getClassSubjectById,
  updateClassSubject,
  deleteClassSubject,
};
