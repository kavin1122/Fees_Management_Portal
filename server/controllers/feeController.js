import AcademicYear from '../models/AcademicYear.js';
import FeeStructure, { FEE_CATEGORIES } from '../models/FeeStructure.js';
import StudentFee from '../models/StudentFee.js';
import Student from '../models/Student.js';
import PaymentSubmission from '../models/PaymentSubmission.js';
import {
  computeFeeStatus,
  createAuditLog,
  ensureStudentProfileForUser,
  notifyUser,
  recalculateStudentBalance,
} from '../utils/studentSync.js';

const hasActivePaymentOrder = (studentFeeId) =>
  PaymentSubmission.exists({
    studentFee: studentFeeId,
    gatewayProvider: 'razorpay',
    $or: [
      { status: 'PROCESSING' },
      {
        status: { $in: ['CREATING', 'PENDING_PAYMENT'] },
      },
    ],
  });

export const getFeeCategories = (req, res) => {
  res.json(FEE_CATEGORIES);
};

// Academic Years
export const getAcademicYears = async (req, res) => {
  try {
    const years = await AcademicYear.find().sort({ yearCode: -1 });
    res.json(years);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createAcademicYear = async (req, res) => {
  try {
    const { yearCode, startDate, endDate, isCurrent, description } = req.body;
    if (!yearCode || !startDate || !endDate) {
      return res.status(400).json({ message: 'Year code, start date, and end date are required.' });
    }
    if (isCurrent) {
      await AcademicYear.updateMany({}, { isCurrent: false });
    }
    const ay = await AcademicYear.create({
      yearCode: yearCode.trim(),
      startDate,
      endDate,
      isCurrent: Boolean(isCurrent),
      description: description || '',
    });
    res.status(201).json(ay);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const setCurrentAcademicYear = async (req, res) => {
  try {
    await AcademicYear.updateMany({}, { isCurrent: false });
    const ay = await AcademicYear.findByIdAndUpdate(
      req.params.id,
      { isCurrent: true, isActive: true },
      { new: true }
    );
    if (!ay) return res.status(404).json({ message: 'Academic year not found.' });
    res.json(ay);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Fee Structures
export const getFeeStructures = async (req, res) => {
  try {
    const { academicYear, department, semester, category } = req.query;
    const filter = {};
    if (academicYear) filter.academicYear = academicYear;
    if (department) filter.department = department.toUpperCase();
    if (semester) filter.semester = Number(semester);
    if (category) filter.category = category;

    const structures = await FeeStructure.find(filter).sort({
      academicYear: -1,
      semester: 1,
      category: 1,
    });
    res.json(structures);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createFeeStructure = async (req, res) => {
  try {
    const {
      title,
      category,
      academicYear,
      department,
      semester,
      amount,
      dueDate,
      description,
      isMandatory,
    } = req.body;

    if (!title || !category || !academicYear || !semester || !amount || !dueDate) {
      return res.status(400).json({ message: 'All required fee structure fields must be provided.' });
    }

    const structure = await FeeStructure.create({
      title: String(title).trim(),
      category,
      academicYear: String(academicYear).trim(),
      department: (department || 'ALL').trim().toUpperCase(),
      semester: Number(semester),
      amount: Number(amount),
      dueDate,
      description: description || '',
      isMandatory: isMandatory !== undefined ? Boolean(isMandatory) : true,
      createdBy: req.user._id,
    });

    await createAuditLog({
      req,
      actor: req.user,
      action: 'FEE_STRUCTURE_CREATED',
      entityType: 'FeeStructure',
      entityId: structure._id,
      details: { title: structure.title, amount: structure.amount, department: structure.department },
    });

    res.status(201).json(structure);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'A fee structure with the same Academic Year, Department, Semester, Category, and Title already exists.',
      });
    }
    res.status(500).json({ message: error.message });
  }
};

export const updateFeeStructure = async (req, res) => {
  try {
    const structure = await FeeStructure.findById(req.params.id);
    if (!structure) return res.status(404).json({ message: 'Fee structure not found.' });

    const { title, category, academicYear, department, semester, amount, dueDate, description, isMandatory, isActive } =
      req.body;

    if (title !== undefined) structure.title = String(title).trim();
    if (category !== undefined) structure.category = category;
    if (academicYear !== undefined) structure.academicYear = String(academicYear).trim();
    if (department !== undefined) structure.department = String(department).trim().toUpperCase();
    if (semester !== undefined) structure.semester = Number(semester);
    if (amount !== undefined) structure.amount = Number(amount);
    if (dueDate !== undefined) structure.dueDate = dueDate;
    if (description !== undefined) structure.description = description;
    if (isMandatory !== undefined) structure.isMandatory = Boolean(isMandatory);
    if (isActive !== undefined) structure.isActive = Boolean(isActive);

    await structure.save();

    await createAuditLog({
      req,
      actor: req.user,
      action: 'FEE_STRUCTURE_UPDATED',
      entityType: 'FeeStructure',
      entityId: structure._id,
      details: { title: structure.title, amount: structure.amount },
    });

    res.json(structure);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteFeeStructure = async (req, res) => {
  try {
    const linked = await StudentFee.countDocuments({ feeStructure: req.params.id });
    if (linked > 0) {
      return res.status(409).json({
        message: `Cannot delete fee structure because it is already assigned to ${linked} student fee record(s).`,
      });
    }
    const deleted = await FeeStructure.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Fee structure not found.' });
    res.json({ message: 'Fee structure deleted.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Assign Fee to Individual Student (prevents duplicates!)
export const assignFeeToStudent = async (req, res) => {
  try {
    const { studentId, feeStructureId, title, category, academicYear, semester, totalAmount, dueDate, remarks } =
      req.body;

    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    let feeData;
    if (feeStructureId) {
      const fsDoc = await FeeStructure.findById(feeStructureId);
      if (!fsDoc) return res.status(404).json({ message: 'Fee structure not found.' });
      feeData = {
        feeStructure: fsDoc._id,
        title: fsDoc.title,
        category: fsDoc.category,
        academicYear: fsDoc.academicYear,
        semester: fsDoc.semester,
        totalAmount: Number(totalAmount || fsDoc.amount),
        dueDate: dueDate || fsDoc.dueDate,
      };
    } else {
      if (!title || !category || !academicYear || !semester || !totalAmount || !dueDate) {
        return res.status(400).json({ message: 'All fee fields are required.' });
      }
      feeData = {
        feeStructure: null,
        title: String(title).trim(),
        category,
        academicYear: String(academicYear).trim(),
        semester: Number(semester),
        totalAmount: Number(totalAmount),
        dueDate,
      };
    }

    // Explicit duplicate check before insert
    const duplicate = await StudentFee.findOne({
      student: student._id,
      academicYear: feeData.academicYear,
      semester: feeData.semester,
      category: feeData.category,
      title: feeData.title,
    });
    if (duplicate) {
      return res.status(409).json({
        message: `Duplicate prevented: "${feeData.title}" (${feeData.category}, Sem ${feeData.semester}, ${feeData.academicYear}) is already assigned to ${student.registerNumber}.`,
      });
    }

    const assigned = await StudentFee.create({
      student: student._id,
      user: student.user,
      ...feeData,
      paidAmount: 0,
      status: computeFeeStatus(feeData.totalAmount, 0, feeData.dueDate),
      assignedBy: req.user._id,
      remarks: remarks || '',
    });

    await recalculateStudentBalance(student._id);

    await notifyUser({
      recipient: student.user,
      recipientRole: 'student',
      type: 'FEE_ASSIGNED',
      title: 'New Fee Assigned',
      message: `${assigned.title} (${assigned.category} - ₹${assigned.totalAmount.toLocaleString('en-IN')}) has been assigned for Semester ${assigned.semester}. Due date: ${new Date(assigned.dueDate).toLocaleDateString('en-IN')}.`,
      link: '/student/fees',
      metadata: { studentFeeId: assigned._id },
    });

    await createAuditLog({
      req,
      actor: req.user,
      action: 'FEE_ASSIGNED',
      entityType: 'StudentFee',
      entityId: assigned._id,
      details: {
        registerNumber: student.registerNumber,
        title: assigned.title,
        amount: assigned.totalAmount,
      },
    });

    res.status(201).json(assigned);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Bulk Assign Fee Structure by Department / Academic Year / Semester
export const assignFeeBulk = async (req, res) => {
  try {
    const { feeStructureId, department, academicYear, semester } = req.body;
    const structure = await FeeStructure.findById(feeStructureId);
    if (!structure) return res.status(404).json({ message: 'Fee structure not found.' });

    const targetDept = (department || structure.department || 'ALL').toUpperCase();
    const targetYear = academicYear || structure.academicYear;
    const targetSem = Number(semester || structure.semester);

    const studentFilter = { isActive: { $ne: false } };
    if (targetDept !== 'ALL') studentFilter.department = targetDept;
    if (targetYear) studentFilter.academicYear = targetYear;
    if (targetSem) studentFilter.currentSemester = targetSem;

    const students = await Student.find(studentFilter);
    if (students.length === 0) {
      return res.status(404).json({
        message: 'No active students matched the selected Department, Academic Year, and Semester.',
      });
    }

    let assignedCount = 0;
    let skippedCount = 0;

    for (const student of students) {
      const exists = await StudentFee.findOne({
        student: student._id,
        academicYear: structure.academicYear,
        semester: structure.semester,
        category: structure.category,
        title: structure.title,
      });

      if (exists) {
        skippedCount++;
        continue;
      }

      const created = await StudentFee.create({
        student: student._id,
        user: student.user,
        feeStructure: structure._id,
        title: structure.title,
        category: structure.category,
        academicYear: structure.academicYear,
        semester: structure.semester,
        totalAmount: structure.amount,
        paidAmount: 0,
        dueDate: structure.dueDate,
        status: computeFeeStatus(structure.amount, 0, structure.dueDate),
        assignedBy: req.user._id,
      });

      await recalculateStudentBalance(student._id);
      await notifyUser({
        recipient: student.user,
        recipientRole: 'student',
        type: 'FEE_ASSIGNED',
        title: 'New Fee Assigned',
        message: `${created.title} (₹${created.totalAmount.toLocaleString('en-IN')}) for Sem ${created.semester} is due on ${new Date(created.dueDate).toLocaleDateString('en-IN')}.`,
        link: '/student/fees',
        metadata: { studentFeeId: created._id },
      });
      assignedCount++;
    }

    await createAuditLog({
      req,
      actor: req.user,
      action: 'FEE_BULK_ASSIGNED',
      entityType: 'FeeStructure',
      entityId: structure._id,
      details: { targetDept, targetYear, targetSem, assignedCount, skippedCount },
    });

    res.json({
      message: `Fee assigned to ${assignedCount} student(s). ${skippedCount} duplicate(s) skipped.`,
      assignedCount,
      skippedCount,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Student: View My Fee Breakdown
export const getMyFeeBreakdown = async (req, res) => {
  try {
    const student = await ensureStudentProfileForUser(req.user);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    await recalculateStudentBalance(student._id);
    const fees = await StudentFee.find({ student: student._id }).sort({
      academicYear: -1,
      semester: 1,
      dueDate: 1,
    });

    const updatedStudent = await Student.findById(student._id);
    res.json({
      student: updatedStudent,
      fees,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin: View Specific Student Fee Breakdown
export const getStudentFeeBreakdown = async (req, res) => {
  try {
    const student = await Student.findById(req.params.studentId);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    await recalculateStudentBalance(student._id);
    const fees = await StudentFee.find({ student: student._id }).sort({
      academicYear: -1,
      semester: 1,
      dueDate: 1,
    });
    const updatedStudent = await Student.findById(student._id);
    res.json({ student: updatedStudent, fees });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin: Update Assigned Student Fee
export const updateStudentFee = async (req, res) => {
  try {
    const fee = await StudentFee.findById(req.params.id);
    if (!fee) return res.status(404).json({ message: 'Assigned fee record not found.' });

    if (await hasActivePaymentOrder(fee._id)) {
      return res.status(409).json({
        message: 'This fee cannot be changed while a Razorpay payment order is active.',
      });
    }

    const { totalAmount, dueDate, remarks, title } = req.body;
    if (totalAmount !== undefined) {
      const amt = Number(totalAmount);
      if (amt < fee.paidAmount) {
        return res.status(400).json({
          message: `Total amount cannot be less than already verified paid amount (₹${fee.paidAmount}).`,
        });
      }
      fee.totalAmount = amt;
    }
    if (dueDate !== undefined) fee.dueDate = dueDate;
    if (remarks !== undefined) fee.remarks = remarks;
    if (title !== undefined) fee.title = String(title).trim();

    fee.status = computeFeeStatus(fee.totalAmount, fee.paidAmount, fee.dueDate);
    await fee.save();
    await recalculateStudentBalance(fee.student);

    res.json(fee);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin: Delete Assigned Student Fee (safeguard if payments exist)
export const deleteStudentFee = async (req, res) => {
  try {
    const fee = await StudentFee.findById(req.params.id);
    if (!fee) return res.status(404).json({ message: 'Assigned fee record not found.' });

    if (fee.paidAmount > 0) {
      return res.status(409).json({
        message: 'Cannot delete a fee record that already has verified payments.',
      });
    }

    if (await hasActivePaymentOrder(fee._id)) {
      return res.status(409).json({
        message: 'Cannot delete a fee record with an active Razorpay payment order.',
      });
    }

    const studentId = fee.student;
    await fee.deleteOne();
    await recalculateStudentBalance(studentId);
    res.json({ message: 'Assigned fee removed.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
