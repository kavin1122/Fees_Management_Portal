import Student from '../models/Student.js';
import StudentFee from '../models/StudentFee.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import AuditLog from '../models/AuditLog.js';

export const yearLabelToSemester = (yearLabel) => {
  const map = { First: 1, Second: 3, Third: 5, Final: 7, '1': 1, '2': 3, '3': 5, '4': 7 };
  if (typeof yearLabel === 'number') return Math.min(8, Math.max(1, yearLabel));
  return map[String(yearLabel || '').trim()] || 1;
};

export const semesterToYearLabel = (sem) => {
  const s = Number(sem) || 1;
  if (s <= 2) return 'First';
  if (s <= 4) return 'Second';
  if (s <= 6) return 'Third';
  return 'Final';
};

export const computeFeeStatus = (totalAmount, paidAmount, dueDate) => {
  if (paidAmount >= totalAmount && totalAmount > 0) return 'PAID';
  const now = new Date();
  if (dueDate && new Date(dueDate) < now && paidAmount < totalAmount) {
    return 'OVERDUE';
  }
  if (paidAmount > 0) return 'PARTIAL';
  return 'PENDING';
};

/**
 * Recalculates Student and User fee totals directly from StudentFee records.
 */
export const recalculateStudentBalance = async (studentId, session = null) => {
  const opts = session ? { session } : {};
  const student = await Student.findById(studentId, null, opts);
  if (!student) return null;

  const fees = await StudentFee.find({ student: student._id }, null, opts);
  let totalAssigned = 0;
  let totalPaid = 0;

  for (const fee of fees) {
    totalAssigned += Number(fee.totalAmount || 0);
    totalPaid += Number(fee.paidAmount || 0);
    const nextStatus = computeFeeStatus(fee.totalAmount, fee.paidAmount, fee.dueDate);
    if (fee.status !== nextStatus) {
      fee.status = nextStatus;
      await fee.save(opts);
    }
  }

  const pendingAmount = Math.max(0, totalAssigned - totalPaid);
  student.totalAssignedFees = totalAssigned;
  student.totalPaidAmount = totalPaid;
  student.pendingAmount = pendingAmount;
  await student.save(opts);

  await User.findByIdAndUpdate(
    student.user,
    { feeTotal: totalAssigned, feePaid: totalPaid },
    opts
  );

  return student;
};

/**
 * Ensures a Student record (and migrated legacy StudentFee if needed) exists for a student User.
 */
export const ensureStudentProfileForUser = async (user) => {
  if (!user || user.role !== 'student') return null;

  let student = await Student.findOne({ user: user._id });
  if (!student) {
    const sem = user.currentSemester || yearLabelToSemester(user.year);
    const admYear =
      user.admissionYear ||
      (user.rollNumber && /^\d{2}/.test(user.rollNumber)
        ? 2000 + parseInt(user.rollNumber.slice(0, 2), 10)
        : 2023);

    student = await Student.create({
      user: user._id,
      fullName: user.name,
      registerNumber: (user.rollNumber || `STU${Date.now()}`).toUpperCase(),
      email: user.email.toLowerCase(),
      mobileNumber: user.phone || '',
      dob: user.dob || '',
      department: (user.department || 'CSE').toUpperCase(),
      academicYear: user.academicYear || '2025-2026',
      currentSemester: sem,
      admissionYear: admYear,
      yearOfStudy: user.year || semesterToYearLabel(sem),
      totalAssignedFees: user.feeTotal || 0,
      totalPaidAmount: user.feePaid || 0,
      pendingAmount: Math.max(0, (user.feeTotal || 0) - (user.feePaid || 0)),
    });
  }

  // If legacy user had feeTotal > 0 and zero StudentFee records exist yet, migrate into a StudentFee item
  const existingFeesCount = await StudentFee.countDocuments({ student: student._id });
  if (existingFeesCount === 0 && Number(user.feeTotal) > 0) {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 30);
    await StudentFee.create({
      student: student._id,
      user: user._id,
      title: `Semester ${student.currentSemester} Tuition Fee`,
      category: 'Tuition Fees',
      academicYear: student.academicYear,
      semester: student.currentSemester,
      totalAmount: Number(user.feeTotal),
      paidAmount: Number(user.feePaid || 0),
      dueDate,
      status: computeFeeStatus(Number(user.feeTotal), Number(user.feePaid || 0), dueDate),
      remarks: 'Initial college fee record',
    });
    await recalculateStudentBalance(student._id);
  }

  return Student.findById(student._id);
};

export const createAuditLog = async (
  { req, actor, action, entityType, entityId = null, details = {} },
  session = null
) => {
  const doc = {
    actor: actor?._id || req?.user?._id || null,
    actorRole: actor?.role || req?.user?.role || 'system',
    actorName: actor?.name || req?.user?.name || 'System',
    action,
    entityType,
    entityId,
    details,
    ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || '',
    userAgent: req?.headers?.['user-agent'] || '',
  };
  if (session) {
    await AuditLog.create([doc], { session });
  } else {
    await AuditLog.create(doc);
  }
};

export const notifyUser = async (
  { recipient, recipientRole, type, title, message, link = '', metadata = {} },
  session = null
) => {
  const doc = { recipient, recipientRole, type, title, message, link, metadata };
  if (session) {
    return Notification.create([doc], { session });
  }
  return Notification.create(doc);
};

export const notifyAllAdmins = async (
  { type, title, message, link = '', metadata = {} },
  session = null
) => {
  const admins = await User.find({ role: 'admin', isActive: { $ne: false } }).select('_id');
  if (!admins.length) return [];
  const docs = admins.map((a) => ({
    recipient: a._id,
    recipientRole: 'admin',
    type,
    title,
    message,
    link,
    metadata,
  }));
  if (session) {
    return Notification.insertMany(docs, { session });
  }
  return Notification.insertMany(docs);
};
