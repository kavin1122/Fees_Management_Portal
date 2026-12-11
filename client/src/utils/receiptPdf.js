import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export const buildOfficialReceiptPDF = async (receipt) => {
  const doc = new jsPDF();

  // Dark Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 42, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text('FEE MANAGEMENT PORTAL', 115, 16, { align: 'center' });

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Institution Fee Payment Services', 115, 23, { align: 'center' });

  doc.setTextColor(167, 139, 250);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('ONLINE FEE PAYMENT RECEIPT', 115, 33, { align: 'center' });

  // Receipt Meta Band
  doc.setFillColor(241, 245, 249);
  doc.rect(14, 48, 182, 18, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Receipt No: ${receipt.receiptNumber}`, 18, 55);
  doc.text(`Status: ${receipt.paymentStatus}`, 18, 62);
  doc.text(
    `Verification Date: ${new Date(receipt.verificationDate).toLocaleString('en-IN')}`,
    112,
    55
  );
  doc.text(
    `Transaction Date: ${new Date(receipt.transactionDate).toLocaleDateString('en-IN')}`,
    112,
    62
  );

  autoTable(doc, {
    startY: 72,
    head: [['Particulars', 'Details']],
    body: [
      ['Student Name', receipt.studentName],
      ['Register Number', receipt.registerNumber],
      ['Department', receipt.department],
      ['Academic Year', receipt.academicYear],
      ['Semester', `Semester ${receipt.semester}`],
      ['Fee Category', `${receipt.feeCategory} (${receipt.feeTitle})`],
      ['Payment Amount', `Rs. ${Number(receipt.paymentAmount).toLocaleString('en-IN')}.00`],
      [
        receipt.gatewayProvider === 'razorpay' ? 'Razorpay Payment ID' : 'Payment Reference',
        receipt.razorpayPaymentId || receipt.upiReferenceNumber,
      ],
      ...(receipt.razorpayOrderId ? [['Razorpay Order ID', receipt.razorpayOrderId]] : []),
      ['Payment Status', `${receipt.paymentStatus} (Verified)`],
      ['Verified By', receipt.verifiedByName || 'Accounts Office'],
      ['Remaining Balance', `Rs. ${Number(receipt.remainingBalance).toLocaleString('en-IN')}.00`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [88, 28, 135], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 10, cellPadding: 4 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 72, textColor: [51, 65, 85] } },
  });

  const finalY = (doc.lastAutoTable?.finalY || 180) + 10;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(14, finalY, 182, 24, 3, 3, 'FD');

  doc.setTextColor(6, 95, 70);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('OFFICIAL VERIFIED RECEIPT', 20, finalY + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    receipt.gatewayProvider === 'razorpay'
      ? 'This receipt is generated after Razorpay payment verification.'
      : 'This is a historical receipt for a previously recorded payment.',
    20,
    finalY + 15
  );

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text(
    `Generated via Fee Management Portal on ${new Date().toLocaleString('en-IN')}`,
    105,
    285,
    { align: 'center' }
  );

  return doc;
};

export const downloadOfficialReceipt = async (receipt) => {
  const doc = await buildOfficialReceiptPDF(receipt);
  doc.save(`Fee_Receipt_${receipt.receiptNumber}.pdf`);
};

export const shareOfficialReceipt = async (receipt) => {
  const doc = await buildOfficialReceiptPDF(receipt);
  const blob = doc.output('blob');
  const file = new File([blob], `Fee_Receipt_${receipt.receiptNumber}.pdf`, {
    type: 'application/pdf',
  });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      files: [file],
      title: `Fee Receipt - ${receipt.receiptNumber}`,
      text: `Fee receipt ${receipt.receiptNumber} for Rs. ${receipt.paymentAmount}`,
    });
    return true;
  }
  return false;
};
