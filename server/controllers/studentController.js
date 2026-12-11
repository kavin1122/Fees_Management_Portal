import Student from '../models/Student.js';
import StudentFee from '../models/StudentFee.js';
import PaymentSubmission from '../models/PaymentSubmission.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import { ensureStudentProfileForUser, recalculateStudentBalance } from '../utils/studentSync.js';

export const getStudentProfile = async (req, res) => {
  try {
    const student = await ensureStudentProfileForUser(req.user);
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found.' });
    }
    res.json(student);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateStudentProfile = async (req, res) => {
  try {
    const student = await ensureStudentProfileForUser(req.user);
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found.' });
    }

    // Students may only update contact/personal details, never rollNumber or fee balances
    const { mobileNumber, email, dob } = req.body;

    if (email && email.toLowerCase() !== student.email) {
      const cleanEmail = email.trim().toLowerCase();
      const exists = await User.findOne({ email: cleanEmail, _id: { $ne: req.user._id } });
      if (exists) {
        return res.status(409).json({ message: 'Email is already in use by another account.' });
      }
      student.email = cleanEmail;
      await User.findByIdAndUpdate(req.user._id, { email: cleanEmail });
    }

    if (mobileNumber !== undefined) {
      student.mobileNumber = String(mobileNumber).trim();
      await User.findByIdAndUpdate(req.user._id, { phone: student.mobileNumber });
    }

    if (dob !== undefined) {
      student.dob = String(dob).trim();
      await User.findByIdAndUpdate(req.user._id, { dob: student.dob });
    }

    await student.save();
    res.json({ message: 'Profile updated successfully.', student });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStudentDashboard = async (req, res) => {
  try {
    const student = await ensureStudentProfileForUser(req.user);
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found.' });
    }

    const updatedStudent = await recalculateStudentBalance(student._id);
    const feeItems = await StudentFee.find({ student: student._id }).sort({
      semester: 1,
      dueDate: 1,
    });

    const pendingPaymentOrders = await PaymentSubmission.find({
      student: student._id,
      gatewayProvider: 'razorpay',
      status: { $in: ['PENDING_PAYMENT', 'PROCESSING'] },
    }).sort({ createdAt: -1 });

    const recentPayments = await PaymentSubmission.find({
      student: student._id,
      gatewayProvider: 'razorpay',
    })
      .sort({ createdAt: -1 })
      .limit(8);

    const recentTransactions = await Transaction.find({
      student: student._id,
      status: 'SUCCESS',
    })
      .sort({ verifiedAt: -1 })
      .limit(8);

    const totalAssignedFees = updatedStudent.totalAssignedFees || 0;
    const totalPaidAmount = updatedStudent.totalPaidAmount || 0;
    const pendingAmount = Math.max(0, totalAssignedFees - totalPaidAmount);
    const paymentPercentage =
      totalAssignedFees > 0 ? Math.min(100, Math.round((totalPaidAmount / totalAssignedFees) * 100)) : 0;

    const pendingPaymentAmount = pendingPaymentOrders.reduce(
      (sum, payment) => sum + Number(payment.submittedAmount || 0),
      0
    );

    const unpaidFees = feeItems.filter((f) => f.totalAmount - f.paidAmount > 0);
    const nextDueDate = unpaidFees.length > 0 ? unpaidFees[0].dueDate : null;
    const hasOverdue = unpaidFees.some((f) => f.status === 'OVERDUE');

    let paymentStatus = 'NO_FEES_ASSIGNED';
    if (totalAssignedFees > 0) {
      if (pendingAmount <= 0) paymentStatus = 'PAID';
      else if (hasOverdue) paymentStatus = 'OVERDUE';
      else if (pendingPaymentOrders.length > 0) paymentStatus = 'PAYMENT_PENDING';
      else if (totalPaidAmount > 0) paymentStatus = 'PARTIAL';
      else paymentStatus = 'PENDING';
    }

    // Group breakdown by category
    const categoryMap = {};
    for (const item of feeItems) {
      if (!categoryMap[item.category]) {
        categoryMap[item.category] = {
          category: item.category,
          assigned: 0,
          paid: 0,
          pending: 0,
        };
      }
      categoryMap[item.category].assigned += item.totalAmount;
      categoryMap[item.category].paid += item.paidAmount;
      categoryMap[item.category].pending += Math.max(0, item.totalAmount - item.paidAmount);
    }

    res.json({
      student: updatedStudent,
      summary: {
        totalAssignedFees,
        totalPaidAmount,
        pendingAmount,
        paymentPercentage,
        currentSemester: updatedStudent.currentSemester,
        academicYear: updatedStudent.academicYear,
        nextDueDate,
        paymentStatus,
        pendingPaymentCount: pendingPaymentOrders.length,
        pendingPaymentAmount,
      },
      categoryBreakdown: Object.values(categoryMap),
      feeItems,
      recentTransactions,
      recentPayments,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
