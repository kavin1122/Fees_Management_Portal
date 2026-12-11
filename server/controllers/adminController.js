import xlsx from 'xlsx';
import User from '../models/User.js';
import Student from '../models/Student.js';
import StudentFee from '../models/StudentFee.js';
import PaymentSubmission from '../models/PaymentSubmission.js';
import Transaction from '../models/Transaction.js';
import Receipt from '../models/Receipt.js';
import Notification from '../models/Notification.js';
import AuditLog from '../models/AuditLog.js';
import {
  computeFeeStatus,
  createAuditLog,
  ensureStudentProfileForUser,
  recalculateStudentBalance,
  semesterToYearLabel,
  yearLabelToSemester,
} from '../utils/studentSync.js';

export const getDashboardStats = async (req, res) => {
  try {
    // Ensure legacy student users are synced
    const studentUsers = await User.find({ role: 'student' });
    for (const u of studentUsers) {
      await ensureStudentProfileForUser(u);
    }

    const students = await Student.find();
    const totalStudents = students.length;
    const totalFeesAssigned = students.reduce((acc, s) => acc + (s.totalAssignedFees || 0), 0);
    const totalFeesCollected = students.reduce((acc, s) => acc + (s.totalPaidAmount || 0), 0);
    const totalPendingFees = students.reduce((acc, s) => acc + (s.pendingAmount || 0), 0);

    const [verifiedAgg, pendingPayments, failedPayments, overdueFees, recentPaymentAttempts] =
      await Promise.all([
      Transaction.aggregate([
        { $match: { status: 'SUCCESS' } },
        { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$amount' } } },
      ]),
      PaymentSubmission.find({
        gatewayProvider: 'razorpay',
        status: { $in: ['PENDING_PAYMENT', 'PROCESSING'] },
      }),
      PaymentSubmission.countDocuments({ gatewayProvider: 'razorpay', status: 'FAILED' }),
      StudentFee.find({
        $expr: { $lt: ['$paidAmount', '$totalAmount'] },
        dueDate: { $lt: new Date() },
      }),
      PaymentSubmission.find({ gatewayProvider: 'razorpay' })
        .populate('student', 'fullName registerNumber department')
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    const totalVerifiedPayments = verifiedAgg[0]?.count || 0;
    const totalVerifiedAmount = verifiedAgg[0]?.amount || 0;
    const pendingPaymentOrders = pendingPayments.length;
    const pendingPaymentAmount = pendingPayments.reduce(
      (sum, payment) => sum + Number(payment.submittedAmount || 0),
      0
    );
    const overdueFeesCount = overdueFees.length;
    const overdueFeesAmount = overdueFees.reduce(
      (sum, f) => sum + Math.max(0, f.totalAmount - f.paidAmount),
      0
    );

    // Department-wise summary
    const deptMap = {};
    for (const s of students) {
      const d = s.department || 'OTHER';
      if (!deptMap[d]) {
        deptMap[d] = { department: d, students: 0, assigned: 0, collected: 0, pending: 0 };
      }
      deptMap[d].students += 1;
      deptMap[d].assigned += s.totalAssignedFees || 0;
      deptMap[d].collected += s.totalPaidAmount || 0;
      deptMap[d].pending += s.pendingAmount || 0;
    }

    // Monthly verified collection (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const monthlyRaw = await Transaction.aggregate([
      { $match: { status: 'SUCCESS', verifiedAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { year: { $year: '$verifiedAt' }, month: { $month: '$verifiedAt' } },
          amount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyCollection = monthlyRaw.map((m) => ({
      label: `${monthNames[m._id.month - 1]} ${String(m._id.year).slice(-2)}`,
      amount: m.amount,
      count: m.count,
    }));

    res.json({
      totalStudents,
      totalFeesAssigned,
      totalFeesCollected,
      totalPendingFees,
      pendingPayments: totalPendingFees, // backward compatibility
      totalVerifiedPayments,
      totalVerifiedAmount,
      pendingPaymentOrders,
      pendingPaymentAmount,
      failedPayments,
      overdueFeesCount,
      overdueFeesAmount,
      departmentStats: Object.values(deptMap),
      monthlyCollection,
      recentPaymentAttempts,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAllStudents = async (req, res) => {
  try {
    const { search, department, academicYear, semester, paymentStatus } = req.query;

    const studentUsers = await User.find({ role: 'student' });
    for (const u of studentUsers) {
      await ensureStudentProfileForUser(u);
    }

    const filter = {};
    if (department && department !== 'ALL') filter.department = department.toUpperCase();
    if (academicYear && academicYear !== 'ALL') filter.academicYear = academicYear;
    if (semester && semester !== 'ALL') filter.currentSemester = Number(semester);

    if (search) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ fullName: rx }, { registerNumber: rx }, { email: rx }];
    }

    let students = await Student.find(filter).sort({ registerNumber: 1 });

    if (paymentStatus && paymentStatus !== 'ALL') {
      students = students.filter((s) => {
        if (paymentStatus === 'PAID') return s.totalAssignedFees > 0 && s.pendingAmount <= 0;
        if (paymentStatus === 'PENDING') return s.pendingAmount > 0;
        return true;
      });
    }

    // Include backward-compatible aliases alongside canonical fields
    const payload = students.map((s) => ({
      ...s.toObject(),
      name: s.fullName,
      rollNumber: s.registerNumber,
      phone: s.mobileNumber,
      year: s.yearOfStudy,
      feeTotal: s.totalAssignedFees,
      feePaid: s.totalPaidAmount,
    }));

    res.json(payload);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createStudent = async (req, res) => {
  try {
    const {
      fullName,
      registerNumber,
      email,
      mobileNumber,
      dob,
      department,
      academicYear,
      currentSemester,
      admissionYear,
      password,
      initialFeeAmount,
      initialFeeTitle,
      initialFeeDueDate,
    } = req.body;

    if (!fullName || !registerNumber || !email || !department) {
      return res.status(400).json({
        message: 'Full Name, Register Number, Email, and Department are required.',
      });
    }

    const cleanReg = String(registerNumber).trim().toUpperCase();
    const cleanEmail = String(email).trim().toLowerCase();

    const exists = await User.findOne({
      $or: [{ email: cleanEmail }, { rollNumber: cleanReg }],
    });
    if (exists) {
      return res.status(409).json({
        message: 'A student with this Register Number or Email already exists.',
      });
    }

    const sem = Number(currentSemester) || 1;
    const admYear = Number(admissionYear) || new Date().getFullYear();
    const acadYear = academicYear || '2025-2026';
    const rawPassword = password || dob || cleanReg;

    const user = await User.create({
      role: 'student',
      name: String(fullName).trim(),
      rollNumber: cleanReg,
      dob: dob || '',
      email: cleanEmail,
      password: rawPassword,
      department: String(department).trim().toUpperCase(),
      year: semesterToYearLabel(sem),
      academicYear: acadYear,
      currentSemester: sem,
      admissionYear: admYear,
      phone: mobileNumber || '',
      feeTotal: Number(initialFeeAmount || 0),
      feePaid: 0,
    });

    const student = await Student.create({
      user: user._id,
      fullName: user.name,
      registerNumber: cleanReg,
      email: cleanEmail,
      mobileNumber: mobileNumber || '',
      dob: dob || '',
      department: user.department,
      academicYear: acadYear,
      currentSemester: sem,
      admissionYear: admYear,
      yearOfStudy: semesterToYearLabel(sem),
    });

    if (initialFeeAmount && Number(initialFeeAmount) > 0) {
      const dueDate = initialFeeDueDate
        ? new Date(initialFeeDueDate)
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await StudentFee.create({
        student: student._id,
        user: user._id,
        title: initialFeeTitle || `Semester ${sem} Tuition Fee`,
        category: 'Tuition Fees',
        academicYear: acadYear,
        semester: sem,
        totalAmount: Number(initialFeeAmount),
        paidAmount: 0,
        dueDate,
        status: computeFeeStatus(Number(initialFeeAmount), 0, dueDate),
        assignedBy: req.user._id,
      });
      await recalculateStudentBalance(student._id);
    }

    await createAuditLog({
      req,
      actor: req.user,
      action: 'STUDENT_CREATED',
      entityType: 'Student',
      entityId: student._id,
      details: { registerNumber: student.registerNumber, department: student.department },
    });

    const fresh = await Student.findById(student._id);
    res.status(201).json(fresh);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    const {
      fullName,
      email,
      mobileNumber,
      dob,
      department,
      academicYear,
      currentSemester,
      admissionYear,
      isActive,
    } = req.body;

    if (email && email.trim().toLowerCase() !== student.email) {
      const cleanEmail = email.trim().toLowerCase();
      const dup = await User.findOne({ email: cleanEmail, _id: { $ne: student.user } });
      if (dup) {
        return res.status(409).json({ message: 'Email is already assigned to another user.' });
      }
      student.email = cleanEmail;
    }

    if (fullName !== undefined) student.fullName = String(fullName).trim();
    if (mobileNumber !== undefined) student.mobileNumber = String(mobileNumber).trim();
    if (dob !== undefined) student.dob = String(dob).trim();
    if (department !== undefined) student.department = String(department).trim().toUpperCase();
    if (academicYear !== undefined) student.academicYear = String(academicYear).trim();
    if (currentSemester !== undefined) {
      student.currentSemester = Number(currentSemester);
      student.yearOfStudy = semesterToYearLabel(student.currentSemester);
    }
    if (admissionYear !== undefined) student.admissionYear = Number(admissionYear);
    if (isActive !== undefined) student.isActive = Boolean(isActive);

    await student.save();

    await User.findByIdAndUpdate(student.user, {
      name: student.fullName,
      email: student.email,
      phone: student.mobileNumber,
      dob: student.dob,
      department: student.department,
      academicYear: student.academicYear,
      currentSemester: student.currentSemester,
      year: student.yearOfStudy,
      admissionYear: student.admissionYear,
      isActive: student.isActive,
    });

    await createAuditLog({
      req,
      actor: req.user,
      action: 'STUDENT_UPDATED',
      entityType: 'Student',
      entityId: student._id,
      details: { registerNumber: student.registerNumber },
    });

    res.json(student);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete student WITH financial safeguards
export const deleteStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found.' });

    const [verifiedTxns, receipts, pendingSubs] = await Promise.all([
      Transaction.countDocuments({ student: student._id }),
      Receipt.countDocuments({ student: student._id }),
      PaymentSubmission.countDocuments({
        student: student._id,
        $or: [
          { status: 'PENDING_VERIFICATION' },
          {
            gatewayProvider: 'razorpay',
            $or: [
              { status: 'PROCESSING' },
              {
                status: { $in: ['CREATING', 'PENDING_PAYMENT'] },
              },
            ],
          },
        ],
      }),
    ]);

    if (verifiedTxns > 0 || receipts > 0 || student.totalPaidAmount > 0) {
      return res.status(409).json({
        message:
          'Safeguard block: Cannot delete a student who has verified payment transactions or receipts. You may deactivate the student account instead to preserve financial audit records.',
      });
    }

    if (pendingSubs > 0) {
      return res.status(409).json({
        message:
          'Safeguard block: Student has pending verification payment submissions. Reject or resolve them before deleting.',
      });
    }

    await Promise.all([
      StudentFee.deleteMany({ student: student._id }),
      PaymentSubmission.deleteMany({ student: student._id }),
      Notification.deleteMany({ recipient: student.user }),
      Student.findByIdAndDelete(student._id),
      User.findByIdAndDelete(student.user),
    ]);

    await createAuditLog({
      req,
      actor: req.user,
      action: 'STUDENT_DELETED',
      entityType: 'Student',
      entityId: student._id,
      details: { registerNumber: student.registerNumber, fullName: student.fullName },
    });

    res.json({ message: `Student ${student.registerNumber} removed cleanly.` });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const uploadStudents = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload an Excel or CSV file.' });
    }

    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

    let added = 0;
    let updated = 0;

    for (const row of data) {
      const rawEmail = row.Email || row.email;
      const rawRoll = row.Roll_Number || row.Register_Number || row.rollNumber;
      if (!rawEmail || !rawRoll) continue;

      const cleanEmail = String(rawEmail).trim().toLowerCase();
      const cleanRoll = String(rawRoll).trim().toUpperCase();
      const name = String(row.Name || row.Full_Name || cleanRoll).trim();
      const dob = row.DOB ? String(row.DOB).trim() : '';
      const dept = String(row.Department || 'CSE').trim().toUpperCase();
      const yearLabel = row.Year ? String(row.Year).trim() : 'First';
      const sem = Number(row.Semester) || yearLabelToSemester(yearLabel);
      const acadYear = row.Academic_Year ? String(row.Academic_Year).trim() : '2025-2026';
      const admYear = Number(row.Admission_Year) || new Date().getFullYear();
      const phone = row.Phone || row.Mobile ? String(row.Phone || row.Mobile).trim() : '';
      const feeTotal = row.Fee_Total !== undefined ? Number(row.Fee_Total) : 0;

      let user = await User.findOne({
        $or: [{ email: cleanEmail }, { rollNumber: cleanRoll }],
      });

      if (!user) {
        user = await User.create({
          name,
          rollNumber: cleanRoll,
          dob,
          email: cleanEmail,
          password: dob || cleanRoll,
          department: dept,
          year: yearLabel || semesterToYearLabel(sem),
          academicYear: acadYear,
          currentSemester: sem,
          admissionYear: admYear,
          phone,
          feeTotal,
          role: 'student',
        });
        await ensureStudentProfileForUser(user);
        added++;
      } else {
        user.name = name || user.name;
        user.department = dept || user.department;
        user.year = yearLabel || user.year;
        user.currentSemester = sem || user.currentSemester;
        user.academicYear = acadYear || user.academicYear;
        user.phone = phone || user.phone;
        if (dob) user.dob = dob;
        await user.save();

        const student = await ensureStudentProfileForUser(user);
        if (student) {
          student.fullName = user.name;
          student.department = user.department;
          student.yearOfStudy = user.year;
          student.currentSemester = user.currentSemester;
          student.academicYear = user.academicYear;
          student.mobileNumber = user.phone;
          await student.save();
          if (feeTotal > 0) {
            const existingFees = await StudentFee.countDocuments({ student: student._id });
            if (existingFees === 0) {
              const dueDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
              await StudentFee.create({
                student: student._id,
                user: user._id,
                title: `Semester ${sem} Tuition Fee`,
                category: 'Tuition Fees',
                academicYear: acadYear,
                semester: sem,
                totalAmount: feeTotal,
                paidAmount: 0,
                dueDate,
                status: computeFeeStatus(feeTotal, 0, dueDate),
                assignedBy: req.user._id,
              });
              await recalculateStudentBalance(student._id);
            }
          }
        }
        updated++;
      }
    }

    await createAuditLog({
      req,
      actor: req.user,
      action: 'STUDENTS_BULK_UPLOADED',
      entityType: 'Student',
      details: { added, updated, totalRows: data.length },
    });

    res.json({
      message: `${added} new students added and ${updated} students updated successfully.`,
      added,
      updated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAuditLogs = async (req, res) => {
  try {
    const { action, limit = 100 } = req.query;
    const filter = action && action !== 'ALL' ? { action } : {};
    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(300, Number(limit) || 100));
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
