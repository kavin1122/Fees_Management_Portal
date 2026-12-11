import xlsx from 'xlsx';
import Transaction from '../models/Transaction.js';
import PaymentSubmission from '../models/PaymentSubmission.js';
import Student from '../models/Student.js';
import StudentFee from '../models/StudentFee.js';

const buildDateMatch = (startDate, endDate, field = 'verifiedAt') => {
  if (!startDate && !endDate) return {};
  const range = {};
  if (startDate) range.$gte = new Date(startDate);
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return { [field]: range };
};

const fetchReportData = async ({ type, startDate, endDate, department, semester }) => {
  switch (type) {
    case 'daily': {
      const match = { status: 'SUCCESS', ...buildDateMatch(startDate, endDate, 'verifiedAt') };
      const rows = await Transaction.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$verifiedAt' } },
            transactions: { $sum: 1 },
            totalCollected: { $sum: '$amount' },
          },
        },
        { $sort: { _id: -1 } },
      ]);
      return {
        title: 'Daily Fee Collection Report',
        columns: ['Date', 'Verified Transactions', 'Total Collected (INR)'],
        rows: rows.map((r) => ({
          Date: r._id,
          'Verified Transactions': r.transactions,
          'Total Collected (INR)': r.totalCollected,
        })),
      };
    }

    case 'monthly': {
      const match = { status: 'SUCCESS', ...buildDateMatch(startDate, endDate, 'verifiedAt') };
      const rows = await Transaction.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$verifiedAt' } },
            transactions: { $sum: 1 },
            totalCollected: { $sum: '$amount' },
          },
        },
        { $sort: { _id: -1 } },
      ]);
      return {
        title: 'Monthly Fee Collection Report',
        columns: ['Month', 'Verified Transactions', 'Total Collected (INR)'],
        rows: rows.map((r) => ({
          Month: r._id,
          'Verified Transactions': r.transactions,
          'Total Collected (INR)': r.totalCollected,
        })),
      };
    }

    case 'annual': {
      const rows = await Transaction.aggregate([
        { $match: { status: 'SUCCESS' } },
        {
          $group: {
            _id: '$academicYear',
            transactions: { $sum: 1 },
            totalCollected: { $sum: '$amount' },
          },
        },
        { $sort: { _id: -1 } },
      ]);
      return {
        title: 'Annual Fee Collection Report',
        columns: ['Academic Year', 'Verified Transactions', 'Total Collected (INR)'],
        rows: rows.map((r) => ({
          'Academic Year': r._id,
          'Verified Transactions': r.transactions,
          'Total Collected (INR)': r.totalCollected,
        })),
      };
    }

    case 'department': {
      const students = await Student.find();
      const map = {};
      for (const s of students) {
        const d = s.department || 'OTHER';
        if (!map[d]) {
          map[d] = { Department: d, Students: 0, 'Assigned Fees': 0, 'Collected Fees': 0, 'Pending Fees': 0 };
        }
        map[d].Students += 1;
        map[d]['Assigned Fees'] += s.totalAssignedFees || 0;
        map[d]['Collected Fees'] += s.totalPaidAmount || 0;
        map[d]['Pending Fees'] += s.pendingAmount || 0;
      }
      return {
        title: 'Department-Wise Collection Report',
        columns: ['Department', 'Students', 'Assigned Fees', 'Collected Fees', 'Pending Fees'],
        rows: Object.values(map),
      };
    }

    case 'semester': {
      const fees = await StudentFee.find();
      const map = {};
      for (const f of fees) {
        const key = `Semester ${f.semester}`;
        if (!map[key]) {
          map[key] = { Semester: key, 'Fee Records': 0, 'Assigned Fees': 0, 'Collected Fees': 0, 'Pending Fees': 0 };
        }
        map[key]['Fee Records'] += 1;
        map[key]['Assigned Fees'] += f.totalAmount || 0;
        map[key]['Collected Fees'] += f.paidAmount || 0;
        map[key]['Pending Fees'] += Math.max(0, (f.totalAmount || 0) - (f.paidAmount || 0));
      }
      return {
        title: 'Semester-Wise Collection Report',
        columns: ['Semester', 'Fee Records', 'Assigned Fees', 'Collected Fees', 'Pending Fees'],
        rows: Object.values(map).sort((a, b) => a.Semester.localeCompare(b.Semester)),
      };
    }

    case 'pending': {
      const filter = { pendingAmount: { $gt: 0 } };
      if (department && department !== 'ALL') filter.department = department.toUpperCase();
      if (semester && semester !== 'ALL') filter.currentSemester = Number(semester);
      const students = await Student.find(filter).sort({ pendingAmount: -1 });
      return {
        title: 'Student-Wise Pending Fees Report',
        columns: ['Register Number', 'Student Name', 'Department', 'Semester', 'Total Assigned', 'Total Paid', 'Pending Balance'],
        rows: students.map((s) => ({
          'Register Number': s.registerNumber,
          'Student Name': s.fullName,
          Department: s.department,
          Semester: `Sem ${s.currentSemester}`,
          'Total Assigned': s.totalAssignedFees,
          'Total Paid': s.totalPaidAmount,
          'Pending Balance': s.pendingAmount,
        })),
      };
    }

    case 'failed': {
      const filter = {
        gatewayProvider: 'razorpay',
        status: 'FAILED',
        ...buildDateMatch(startDate, endDate, 'createdAt'),
      };
      const attempts = await PaymentSubmission.find(filter)
        .populate('student', 'fullName registerNumber department')
        .sort({ createdAt: -1 });
      return {
        title: 'Failed Razorpay Payment Attempts Report',
        columns: ['Order ID', 'Register Number', 'Student Name', 'Department', 'Fee Item', 'Amount', 'Date'],
        rows: attempts.map((attempt) => ({
          'Order ID': attempt.razorpayOrderId || attempt.submissionCode,
          'Register Number': attempt.student?.registerNumber || 'N/A',
          'Student Name': attempt.student?.fullName || 'N/A',
          Department: attempt.student?.department || 'N/A',
          'Fee Item': attempt.feeTitle,
          Amount: attempt.submittedAmount,
          Date: new Date(attempt.createdAt).toLocaleDateString('en-IN'),
        })),
      };
    }

    case 'verified':
    default: {
      const filter = { status: 'SUCCESS', ...buildDateMatch(startDate, endDate, 'verifiedAt') };
      const txns = await Transaction.find(filter)
        .populate('student', 'fullName registerNumber department')
        .populate('verifiedBy', 'name')
        .sort({ verifiedAt: -1 });
      return {
        title: 'Verified Payment Report',
        columns: ['Transaction ID', 'Register Number', 'Student Name', 'Department', 'Fee Category', 'Semester', 'Gateway', 'Payment Reference', 'Amount', 'Verified By', 'Verified Date'],
        rows: txns.map((t) => ({
          'Transaction ID': t.transactionId,
          'Register Number': t.student?.registerNumber || 'N/A',
          'Student Name': t.student?.fullName || 'N/A',
          Department: t.student?.department || 'N/A',
          'Fee Category': t.feeCategory,
          Semester: `Sem ${t.semester}`,
          Gateway: t.gatewayProvider === 'razorpay' ? 'Razorpay' : 'Legacy UPI',
          'Payment Reference': t.razorpayPaymentId || t.upiReferenceNumber,
          Amount: t.amount,
          'Verified By': t.gatewayProvider === 'razorpay' ? 'Razorpay' : t.verifiedBy?.name || 'Admin',
          'Verified Date': new Date(t.verifiedAt).toLocaleDateString('en-IN'),
        })),
      };
    }
  }
};

export const getReportData = async (req, res) => {
  try {
    const { type = 'verified', startDate, endDate, department, semester } = req.query;
    const report = await fetchReportData({ type, startDate, endDate, department, semester });
    res.json(report);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const exportReportFile = async (req, res) => {
  try {
    const { type = 'verified', format = 'xlsx', startDate, endDate, department, semester } = req.query;
    const report = await fetchReportData({ type, startDate, endDate, department, semester });

    const sheetRows = report.rows.length > 0 ? report.rows : [Object.fromEntries(report.columns.map((c) => [c, '']))];
    const ws = xlsx.utils.json_to_sheet(sheetRows);
    const wb = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(wb, ws, 'Report');

    const safeName = `Fee_${type}_report_${new Date().toISOString().slice(0, 10)}`;

    if (format === 'csv') {
      const csv = xlsx.utils.sheet_to_csv(ws);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.csv"`);
      return res.send(csv);
    }

    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.xlsx"`);
    return res.send(buffer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
