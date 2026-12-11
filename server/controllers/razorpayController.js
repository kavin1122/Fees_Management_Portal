import crypto from 'crypto';
import mongoose from 'mongoose';
import PaymentSubmission from '../models/PaymentSubmission.js';
import StudentFee from '../models/StudentFee.js';
import Transaction from '../models/Transaction.js';
import Receipt from '../models/Receipt.js';
import { runWithTransaction } from '../config/db.js';
import {
  computeFeeStatus,
  createAuditLog,
  ensureStudentProfileForUser,
  notifyAllAdmins,
  notifyUser,
  recalculateStudentBalance,
} from '../utils/studentSync.js';
import { streamReceiptPDF } from '../utils/pdfGenerator.js';
import {
  getRazorpayClient,
  rupeesToPaise,
  verifyRazorpaySignature,
} from '../services/razorpayService.js';

const ACTIVE_PAYMENT_STATUSES = ['CREATING', 'PENDING_PAYMENT', 'PROCESSING'];

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatReceiptNumber = async () => {
  const year = new Date().getFullYear();
  const count = await Receipt.countDocuments();
  const suffix = crypto.randomBytes(8).toString('hex').toUpperCase();
  return `FEE-${year}-${String(count + 1).padStart(6, '0')}-${suffix}`;
};

const getCheckoutResponse = (attempt, keyId) => ({
  keyId,
  orderId: attempt.razorpayOrderId,
  amount: attempt.amountPaise,
  currency: 'INR',
  feeTitle: attempt.feeTitle,
  studentName: attempt.student?.fullName || '',
  email: attempt.student?.email || '',
  contact: attempt.student?.mobileNumber || '',
});

const getExistingActiveOrder = async (attempt, client, keyId, expectedAmountPaise) => {
  if (!attempt) return null;
  if (attempt.status === 'CREATING' || attempt.status === 'PROCESSING') {
    throw createHttpError(
      'A payment order for this fee is already being processed. Try again shortly.',
      409
    );
  }
  if (attempt.amountPaise !== expectedAmountPaise || !attempt.razorpayOrderId) {
    throw createHttpError(
      'An existing payment attempt needs attention before another order can be created.',
      409
    );
  }

  let order;
  try {
    order = await client.orders.fetch(attempt.razorpayOrderId);
  } catch {
    throw createHttpError('Unable to check the existing Razorpay order. Please try again.', 502);
  }

  if (order.status === 'paid') {
    throw createHttpError(
      'This Razorpay order is already paid. Refresh your payment history before retrying.',
      409
    );
  }

  if (
    ['created', 'attempted'].includes(order.status) &&
    order.amount === expectedAmountPaise &&
    order.currency === 'INR'
  ) {
    return getCheckoutResponse(attempt, keyId);
  }

  attempt.status = 'FAILED';
  await attempt.save();
  return null;
};

export const createPaymentOrder = async (req, res) => {
  let attempt;
  try {
    const { client, keyId } = getRazorpayClient();
    const { studentFeeId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(studentFeeId)) {
      return res.status(400).json({ message: 'A valid fee record is required.' });
    }

    const student = await ensureStudentProfileForUser(req.user);
    if (!student) return res.status(404).json({ message: 'Student profile not found.' });

    const fee = await StudentFee.findOne({ _id: studentFeeId, user: req.user._id });
    if (!fee) {
      return res.status(404).json({ message: 'Selected fee record was not found for your account.' });
    }

    const remainingPaise = rupeesToPaise(fee.totalAmount - fee.paidAmount);
    if (remainingPaise <= 0) {
      return res.status(400).json({ message: 'This fee item is already fully paid.' });
    }

    const existing = await PaymentSubmission.findOne({
      studentFee: fee._id,
      user: req.user._id,
      gatewayProvider: 'razorpay',
      status: { $in: ACTIVE_PAYMENT_STATUSES },
    });
    if (existing) {
      const checkout = await getExistingActiveOrder(existing, client, keyId, remainingPaise);
      if (checkout) return res.json(checkout);
    }

    const submissionCode = `FEE-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    attempt = await PaymentSubmission.create({
      submissionCode,
      student: student._id,
      user: req.user._id,
      studentFee: fee._id,
      feeTitle: fee.title,
      feeCategory: fee.category,
      semester: fee.semester,
      academicYear: fee.academicYear,
      submittedAmount: remainingPaise / 100,
      amountPaise: remainingPaise,
      balanceBefore: fee.paidAmount,
      balanceAfter: fee.totalAmount,
      totalAmountAtOrder: fee.totalAmount,
      gatewayProvider: 'razorpay',
      paymentDate: new Date(),
      status: 'CREATING',
    });

    let order;
    try {
      order = await client.orders.create({
        amount: remainingPaise,
        currency: 'INR',
        receipt: submissionCode,
        notes: {
          paymentSubmissionId: String(attempt._id),
          studentFeeId: String(fee._id),
          registerNumber: student.registerNumber,
        },
      });
    } catch (error) {
      attempt.status = 'FAILED';
      await attempt.save();
      const gatewayCode = error.error?.code || error.code || error.statusCode || null;
      const gatewayReason = error.error?.reason || error.error?.field || null;
      const gatewayDetail =
        typeof error.error?.description === 'string'
          ? error.error.description.slice(0, 180)
          : null;
      console.error(
        'Razorpay order creation failed:',
        gatewayCode || 'gateway error',
        gatewayReason || '',
        gatewayDetail || ''
      );
      return res.status(502).json({
        message: 'Razorpay could not create a payment order. Please try again.',
        code: gatewayCode,
        reason: gatewayReason,
        detail: gatewayDetail,
      });
    }

    if (
      !order?.id ||
      order.amount !== remainingPaise ||
      order.currency !== 'INR' ||
      order.status !== 'created'
    ) {
      attempt.status = 'FAILED';
      await attempt.save();
      return res.status(502).json({ message: 'Razorpay returned an invalid payment order.' });
    }

    attempt.razorpayOrderId = order.id;
    attempt.status = 'PENDING_PAYMENT';
    await attempt.save();

    await createAuditLog({
      req,
      actor: req.user,
      action: 'RAZORPAY_ORDER_CREATED',
      entityType: 'PaymentSubmission',
      entityId: attempt._id,
      details: {
        orderId: order.id,
        studentFeeId: fee._id,
        amountPaise: remainingPaise,
      },
    });

    res.status(201).json({
      ...getCheckoutResponse({ ...attempt.toObject(), student }, keyId),
    });
  } catch (error) {
    if (error.code === 11000) {
      const active = await PaymentSubmission.findOne({
        studentFee: attempt?.studentFee || req.body.studentFeeId,
        user: req.user._id,
        gatewayProvider: 'razorpay',
        status: { $in: ACTIVE_PAYMENT_STATUSES },
      });
      if (active?.razorpayOrderId) {
        try {
          const { client, keyId } = getRazorpayClient();
          const checkout = await getExistingActiveOrder(active, client, keyId, active.amountPaise);
          if (checkout) return res.json(checkout);
        } catch (activeError) {
          return res.status(activeError.statusCode || 409).json({ message: activeError.message });
        }
      }
      return res.status(409).json({ message: 'A payment order is already being created for this fee.' });
    }
    if (attempt?.status === 'CREATING') {
      attempt.status = 'FAILED';
      await attempt.save().catch(() => {});
    }
    res
      .status(error.statusCode || 500)
      .json({ message: error.message || 'Unable to create payment order.' });
  }
};

const createVerifiedRecords = async ({ req, attemptId, orderId, payment, session }) => {
  const opts = session ? { session } : {};
  const submission = await PaymentSubmission.findOne(
    { _id: attemptId, user: req.user._id, gatewayProvider: 'razorpay', razorpayOrderId: orderId },
    null,
    opts
  );
  if (!submission) throw createHttpError('Payment order not found for this account.', 404);

  if (submission.status === 'SUCCESS') {
    if (submission.razorpayPaymentId !== payment.id) {
      throw createHttpError('This order has already been completed with a different payment.', 409);
    }
    const [transaction, receipt] = await Promise.all([
      Transaction.findOne({ paymentSubmission: submission._id }, null, opts),
      Receipt.findOne({ paymentSubmission: submission._id }, null, opts),
    ]);
    return { submission, transaction, receipt, message: 'Payment was already verified.' };
  }

  if (!['PENDING_PAYMENT', 'PROCESSING'].includes(submission.status)) {
    throw createHttpError(
      `This payment order cannot be completed from status ${submission.status}.`,
      409
    );
  }
  if (submission.razorpayPaymentId && submission.razorpayPaymentId !== payment.id) {
    throw createHttpError('A different payment is already being processed for this order.', 409);
  }

  submission.status = 'PROCESSING';
  submission.razorpayPaymentId = payment.id;
  submission.signatureVerified = true;
  await submission.save(opts);

  const fee = await StudentFee.findOne(
    { _id: submission.studentFee, user: req.user._id },
    null,
    opts
  );
  if (!fee) {
    throw createHttpError('The linked fee record no longer exists. Contact the accounts office.', 409);
  }

  const amountPaise = submission.amountPaise;
  const balanceBeforePaise = rupeesToPaise(submission.balanceBefore);
  const balanceAfterPaise = balanceBeforePaise + amountPaise;
  const feePaidPaise = rupeesToPaise(fee.paidAmount);
  const feeTotalPaise = rupeesToPaise(fee.totalAmount);

  if (
    rupeesToPaise(submission.totalAmountAtOrder) !== feeTotalPaise ||
    feeTotalPaise - balanceBeforePaise !== amountPaise
  ) {
    throw createHttpError(
      'The assigned fee changed after this order was created. Contact the accounts office.',
      409
    );
  }

  let updatedFee = fee;
  if (feePaidPaise === balanceBeforePaise) {
    const paidAmount = balanceAfterPaise / 100;
    updatedFee = await StudentFee.findOneAndUpdate(
      {
        _id: fee._id,
        user: req.user._id,
        paidAmount: fee.paidAmount,
        totalAmount: fee.totalAmount,
      },
      {
        $set: {
          paidAmount,
          status: computeFeeStatus(fee.totalAmount, paidAmount, fee.dueDate),
        },
      },
      { ...opts, new: true }
    );
    if (!updatedFee) updatedFee = await StudentFee.findById(fee._id, null, opts);
  }

  if (!updatedFee || rupeesToPaise(updatedFee.paidAmount) !== balanceAfterPaise) {
    throw createHttpError(
      'The fee balance changed while payment was being verified. Contact the accounts office.',
      409
    );
  }

  const updatedStudent = await recalculateStudentBalance(submission.student, session);
  if (!updatedStudent) {
    throw createHttpError('Student record was not found while completing payment.', 409);
  }

  let transaction = await Transaction.findOne({ paymentSubmission: submission._id }, null, opts);
  if (transaction && transaction.razorpayPaymentId !== payment.id) {
    throw createHttpError('A transaction already exists for a different payment.', 409);
  }

  if (!transaction) {
    const transactionDate = Number.isFinite(payment.created_at)
      ? new Date(payment.created_at * 1000)
      : new Date();
    const transactionData = {
      transactionId: `RZP-${payment.id}`,
      paymentSubmission: submission._id,
      student: submission.student,
      user: submission.user,
      studentFee: fee._id,
      feeTitle: submission.feeTitle,
      feeCategory: submission.feeCategory,
      semester: submission.semester,
      academicYear: submission.academicYear,
      amount: submission.amountPaise / 100,
      paymentMode: 'Razorpay Checkout',
      gatewayProvider: 'razorpay',
      razorpayOrderId: orderId,
      razorpayPaymentId: payment.id,
      upiReferenceNumber: payment.id,
      upiApp: 'Razorpay',
      paymentDate: transactionDate,
      verifiedBy: null,
      verifiedAt: new Date(),
      status: 'SUCCESS',
      balanceBefore: submission.balanceBefore,
      balanceAfter: balanceAfterPaise / 100,
    };
    try {
      [transaction] = await Transaction.create([transactionData], opts);
    } catch (error) {
      if (error.code !== 11000) throw error;
      transaction = await Transaction.findOne({ paymentSubmission: submission._id }, null, opts);
      if (!transaction || transaction.razorpayPaymentId !== payment.id) throw error;
    }
  }

  let receipt = await Receipt.findOne({ transaction: transaction._id }, null, opts);
  if (!receipt) {
    const receiptData = {
      receiptNumber: await formatReceiptNumber(),
      transaction: transaction._id,
      paymentSubmission: submission._id,
      student: submission.student,
      user: submission.user,
      studentName: updatedStudent.fullName,
      registerNumber: updatedStudent.registerNumber,
      department: updatedStudent.department,
      academicYear: submission.academicYear,
      semester: submission.semester,
      feeCategory: submission.feeCategory,
      feeTitle: submission.feeTitle,
      paymentAmount: submission.amountPaise / 100,
      upiReferenceNumber: payment.id,
      gatewayProvider: 'razorpay',
      razorpayOrderId: orderId,
      razorpayPaymentId: payment.id,
      transactionDate: transaction.paymentDate,
      verificationDate: transaction.verifiedAt,
      verifiedByName: 'Razorpay Server Verification',
      paymentStatus: 'SUCCESS',
      remainingBalance: updatedStudent.pendingAmount,
    };
    try {
      [receipt] = await Receipt.create([receiptData], opts);
    } catch (error) {
      if (error.code !== 11000) throw error;
      receipt = await Receipt.findOne({ transaction: transaction._id }, null, opts);
      if (!receipt) throw error;
    }
  }

  submission.status = 'SUCCESS';
  submission.paymentDate = transaction.paymentDate;
  submission.verifiedAt = transaction.verifiedAt;
  submission.upiReferenceNumber = payment.id;
  await submission.save(opts);

  await notifyUser(
    {
      recipient: submission.user,
      recipientRole: 'student',
      type: 'PAYMENT_APPROVED',
      title: 'Fee Payment Successful',
      message: `Your payment of ₹${transaction.amount.toLocaleString('en-IN')} for ${transaction.feeTitle} was verified by Razorpay.`,
      link: '/student/history',
      metadata: { transactionId: transaction._id, receiptId: receipt._id },
    },
    session
  );
  await notifyAllAdmins(
    {
      type: 'NEW_VERIFIED_PAYMENT',
      title: 'Fee Payment Received',
      message: `₹${transaction.amount.toLocaleString('en-IN')} received from ${updatedStudent.fullName} (${updatedStudent.registerNumber}).`,
      link: '/admin/verify-payments',
      metadata: { transactionId: transaction._id, receiptId: receipt._id },
    },
    session
  );
  await createAuditLog(
    {
      req,
      actor: req.user,
      action: 'RAZORPAY_PAYMENT_VERIFIED',
      entityType: 'Transaction',
      entityId: transaction._id,
      details: {
        orderId,
        paymentId: payment.id,
        amount: transaction.amount,
        receiptNumber: receipt.receiptNumber,
      },
    },
    session
  );

  return {
    submission,
    transaction,
    receipt,
    student: updatedStudent,
    message: 'Payment verified and fee balance updated.',
  };
};

export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    } = req.body;
    if (
      typeof orderId !== 'string' ||
      typeof paymentId !== 'string' ||
      typeof signature !== 'string' ||
      !orderId ||
      !paymentId ||
      !signature
    ) {
      return res
        .status(400)
        .json({ message: 'Razorpay order, payment, and signature are required.' });
    }

    const attempt = await PaymentSubmission.findOne({
      razorpayOrderId: orderId,
      user: req.user._id,
      gatewayProvider: 'razorpay',
    });
    if (!attempt) {
      return res.status(404).json({ message: 'Payment order was not found for this account.' });
    }

    const { client, keySecret } = getRazorpayClient();
    if (!verifyRazorpaySignature(orderId, paymentId, signature, keySecret)) {
      return res.status(400).json({ message: 'Razorpay payment signature verification failed.' });
    }

    let order;
    let payment;
    try {
      [order, payment] = await Promise.all([
        client.orders.fetch(orderId),
        client.payments.fetch(paymentId),
      ]);
    } catch (error) {
      console.error(
        'Razorpay payment lookup failed:',
        error.statusCode || error.code || 'gateway error'
      );
      return res
        .status(502)
        .json({ message: 'Unable to verify payment with Razorpay. Please retry.' });
    }

    if (
      order.id !== attempt.razorpayOrderId ||
      order.amount !== attempt.amountPaise ||
      order.currency !== 'INR' ||
      payment.order_id !== attempt.razorpayOrderId ||
      payment.amount !== attempt.amountPaise ||
      payment.currency !== 'INR'
    ) {
      return res.status(400).json({ message: 'Razorpay payment details do not match this fee order.' });
    }

    if (payment.status === 'authorized') {
      try {
        payment = await client.payments.capture(paymentId, attempt.amountPaise, 'INR');
      } catch (error) {
        console.error(
          'Razorpay payment capture failed:',
          error.statusCode || error.code || 'gateway error'
        );
        return res
          .status(502)
          .json({ message: 'Payment authorization is awaiting capture. Please retry shortly.' });
      }
    }

    if (payment.status !== 'captured') {
      return res.status(409).json({
        message: 'Razorpay has not captured this payment. The fee balance remains unchanged.',
      });
    }

    const result = await runWithTransaction((session) =>
      createVerifiedRecords({ req, attemptId: attempt._id, orderId, payment, session })
    );
    res.json(result);
  } catch (error) {
    res
      .status(error.statusCode || 500)
      .json({ message: error.message || 'Payment verification failed.' });
  }
};

const enrichPaymentAttempts = async (attempts, userId) => {
  const ids = attempts.map((attempt) => attempt._id);
  const [transactions, receipts] = await Promise.all([
    Transaction.find({ paymentSubmission: { $in: ids }, ...(userId ? { user: userId } : {}) }),
    Receipt.find({ paymentSubmission: { $in: ids }, ...(userId ? { user: userId } : {}) }),
  ]);
  const transactionMap = new Map(
    transactions.map((transaction) => [String(transaction.paymentSubmission), transaction])
  );
  const receiptMap = new Map(receipts.map((receipt) => [String(receipt.paymentSubmission), receipt]));

  return attempts.map((attempt) => ({
    ...attempt.toObject(),
    transaction: transactionMap.get(String(attempt._id)) || null,
    receipt: receiptMap.get(String(attempt._id)) || null,
  }));
};

export const getMyPaymentHistory = async (req, res) => {
  try {
    const { status, search, startDate, endDate } = req.query;
    const filter = { user: req.user._id };
    if (status && status !== 'ALL') filter.status = status;
    if (startDate || endDate) {
      filter.paymentDate = {};
      if (startDate) filter.paymentDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.paymentDate.$lte = end;
      }
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { razorpayPaymentId: rx },
        { razorpayOrderId: rx },
        { upiReferenceNumber: rx },
        { submissionCode: rx },
        { feeCategory: rx },
        { feeTitle: rx },
      ];
    }

    const attempts = await PaymentSubmission.find(filter).sort({ createdAt: -1 });
    res.json(await enrichPaymentAttempts(attempts, req.user._id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAllPaymentAttempts = async (req, res) => {
  try {
    const { status, search, department, semester, startDate, endDate } = req.query;
    const filter = { gatewayProvider: 'razorpay' };
    if (status && status !== 'ALL') filter.status = status;
    if (semester) filter.semester = Number(semester);
    if (startDate || endDate) {
      filter.paymentDate = {};
      if (startDate) filter.paymentDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.paymentDate.$lte = end;
      }
    }

    let attempts = await PaymentSubmission.find(filter)
      .populate(
        'student',
        'fullName registerNumber department academicYear currentSemester email mobileNumber'
      )
      .sort({ createdAt: -1 });

    if (department && department !== 'ALL') {
      attempts = attempts.filter((attempt) => attempt.student?.department === department.toUpperCase());
    }
    if (search) {
      const query = search.trim().toLowerCase();
      attempts = attempts.filter((attempt) =>
        [
          attempt.razorpayOrderId,
          attempt.razorpayPaymentId,
          attempt.submissionCode,
          attempt.feeTitle,
          attempt.student?.fullName,
          attempt.student?.registerNumber,
        ].some((value) => value?.toLowerCase().includes(query))
      );
    }

    res.json(await enrichPaymentAttempts(attempts));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPaymentAttemptDetails = async (req, res) => {
  try {
    const attempt = await PaymentSubmission.findById(req.params.id).populate(
      'student',
      'fullName registerNumber department academicYear currentSemester email mobileNumber'
    );
    if (!attempt) return res.status(404).json({ message: 'Payment record not found.' });
    if (req.user.role !== 'admin' && String(attempt.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    const [transaction, receipt] = await Promise.all([
      Transaction.findOne({ paymentSubmission: attempt._id }),
      Receipt.findOne({ paymentSubmission: attempt._id }),
    ]);
    res.json({ submission: attempt, transaction, receipt });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getReceiptById = async (req, res) => {
  try {
    const receipt = await Receipt.findById(req.params.id);
    if (!receipt) return res.status(404).json({ message: 'Receipt not found.' });
    if (req.user.role !== 'admin' && String(receipt.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    if (receipt.paymentStatus !== 'SUCCESS') {
      return res.status(400).json({ message: 'A receipt is available only for successful payments.' });
    }
    res.json(receipt);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const downloadReceiptPDF = async (req, res) => {
  try {
    const receipt = await Receipt.findById(req.params.id);
    if (!receipt) return res.status(404).json({ message: 'Receipt not found.' });
    if (req.user.role !== 'admin' && String(receipt.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    if (receipt.paymentStatus !== 'SUCCESS') {
      return res.status(400).json({ message: 'A receipt is available only for successful payments.' });
    }
    streamReceiptPDF(receipt, res);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
