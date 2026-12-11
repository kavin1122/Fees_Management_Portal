import PDFDocument from 'pdfkit';
export const streamReceiptPDF = (receipt, res) => {
  const doc = new PDFDocument({ size: 'A4', margin: 45 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="Fee_Receipt_${receipt.receiptNumber}.pdf"`
  );

  doc.pipe(res);

  // Header Banner
  doc.rect(0, 0, doc.page.width, 115).fill('#0f172a');

  doc
    .fillColor('#ffffff')
    .fontSize(19)
    .font('Helvetica-Bold')
    .text('FEE MANAGEMENT PORTAL', 45, 28, { align: 'left' });

  doc
    .fillColor('#94a3b8')
    .fontSize(10)
    .font('Helvetica')
    .text('Institution Fee Payment Services', 45, 53);

  doc
    .fillColor('#a78bfa')
    .fontSize(12)
    .font('Helvetica-Bold')
    .text('ONLINE FEE PAYMENT RECEIPT (VERIFIED)', 45, 76);

  // Receipt Meta Bar
  doc.rect(45, 132, doc.page.width - 90, 44).fill('#f1f5f9');
  doc.fillColor('#0f172a').fontSize(10).font('Helvetica-Bold');
  doc.text(`Receipt No: ${receipt.receiptNumber}`, 60, 144);
  doc.text(`Status: ${receipt.paymentStatus}`, 60, 160);
  doc.text(
    `Verification Date: ${new Date(receipt.verificationDate).toLocaleString('en-IN')}`,
    310,
    144
  );
  doc.text(
    `Payment Date: ${new Date(receipt.transactionDate).toLocaleDateString('en-IN')}`,
    310,
    160
  );

  // Details Table
  const rows = [
    ['Student Name', receipt.studentName],
    ['Register Number', receipt.registerNumber],
    ['Department', receipt.department],
    ['Academic Year', receipt.academicYear],
    ['Semester', `Semester ${receipt.semester}`],
    ['Fee Category', `${receipt.feeCategory} (${receipt.feeTitle})`],
    [
      receipt.gatewayProvider === 'razorpay' ? 'Razorpay Payment ID' : 'Payment Reference',
      receipt.razorpayPaymentId || receipt.upiReferenceNumber,
    ],
    ...(receipt.razorpayOrderId ? [['Razorpay Order ID', receipt.razorpayOrderId]] : []),
    ['Payment Amount Paid', `INR ${Number(receipt.paymentAmount).toLocaleString('en-IN')}.00`],
    ['Remaining Fee Balance', `INR ${Number(receipt.remainingBalance).toLocaleString('en-IN')}.00`],
    ['Verified By', receipt.verifiedByName || 'Accounts Office'],
  ];

  let y = 198;
  rows.forEach(([label, val], idx) => {
    const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    doc.rect(45, y, doc.page.width - 90, 28).fill(bg).strokeColor('#e2e8f0').stroke();
    doc
      .fillColor('#475569')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(label, 58, y + 9, { width: 200 });
    doc
      .fillColor('#0f172a')
      .font(idx === 7 ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(10)
      .text(String(val ?? 'N/A'), 265, y + 9, { width: 270 });
    y += 28;
  });

  // Verification Stamp Box
  y += 26;
  doc
    .roundedRect(45, y, doc.page.width - 90, 74, 6)
    .fill('#ecfdf5')
    .strokeColor('#10b981')
    .stroke();

  doc
    .fillColor('#065f46')
    .font('Helvetica-Bold')
    .fontSize(11)
    .text('OFFICIAL VERIFICATION CONFIRMATION', 60, y + 14);
  doc
    .fillColor('#047857')
    .font('Helvetica')
    .fontSize(9.5)
    .text(
      'This receipt is generated after Razorpay payment verification. It is a computer-generated receipt from the Fee Management Portal.',
      60,
      y + 33,
      { width: doc.page.width - 120 }
    );

  doc
    .fillColor('#64748b')
    .fontSize(8.5)
    .text(
      `Generated on ${new Date().toLocaleString('en-IN')} | Fee Management Portal`,
      45,
      doc.page.height - 55,
      { align: 'center', width: doc.page.width - 90 }
    );

  doc.end();
};
