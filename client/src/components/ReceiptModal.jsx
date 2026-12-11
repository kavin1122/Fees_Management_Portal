import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Download, Printer, Share2, X } from 'lucide-react';
import { downloadOfficialReceipt, shareOfficialReceipt } from '../utils/receiptPdf';
import { useToast } from '../context/ToastContext';

export default function ReceiptModal({ receipt, onClose }) {
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);

  if (!receipt) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadOfficialReceipt(receipt);
      toast.success(`Downloaded ${receipt.receiptNumber}.pdf`);
    } catch {
      toast.error('Failed to generate PDF receipt');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    try {
      const shared = await shareOfficialReceipt(receipt);
      if (!shared) {
        toast.info('Browser sharing is unsupported here. Downloaded PDF instead.');
        await downloadOfficialReceipt(receipt);
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        toast.error('Unable to share receipt');
      }
    }
  };

  const rows = [
    ['Receipt Number', receipt.receiptNumber],
    ['Student Name', receipt.studentName],
    ['Register Number', receipt.registerNumber],
    ['Department', receipt.department],
    ['Academic Year', receipt.academicYear],
    ['Semester', `Semester ${receipt.semester}`],
    ['Fee Category', `${receipt.feeCategory} (${receipt.feeTitle})`],
    ['Payment Amount', `₹${Number(receipt.paymentAmount).toLocaleString('en-IN')}`],
    [
      receipt.gatewayProvider === 'razorpay' ? 'Razorpay Payment ID' : 'Payment Reference',
      receipt.razorpayPaymentId || receipt.upiReferenceNumber,
    ],
    ...(receipt.razorpayOrderId ? [['Razorpay Order ID', receipt.razorpayOrderId]] : []),
    ['Transaction Date', new Date(receipt.transactionDate).toLocaleDateString('en-IN')],
    ['Verification Date', new Date(receipt.verificationDate).toLocaleString('en-IN')],
    ['Verified By', receipt.verifiedByName || 'Accounts Office'],
    ['Payment Status', receipt.paymentStatus],
    ['Remaining Balance', `₹${Number(receipt.remainingBalance).toLocaleString('en-IN')}`],
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 print:p-0 print:static">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm print:hidden"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-2xl bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl overflow-hidden text-white max-h-[92vh] flex flex-col print:bg-white print:text-black print:border-0 print:shadow-none print:max-h-none"
        >
          {/* Header */}
          <div className="bg-slate-950 border-b border-gray-800 p-5 flex items-center justify-between print:bg-slate-100 print:border-gray-300">
            <div className="flex items-center gap-3.5">
              <img
                src="/fee-portal-logo.png"
                alt="Fee Management Portal"
                className="w-12 h-12 rounded-xl object-contain bg-white/95 p-1"
              />
              <div>
                <h3 className="font-bold text-base sm:text-lg tracking-wide">
                  FEE MANAGEMENT PORTAL
                </h3>
                <p className="text-xs text-purple-400 font-semibold tracking-wider print:text-purple-700">
                  ONLINE FEE PAYMENT RECEIPT
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-gray-800 hover:bg-gray-700 text-gray-300 print:hidden"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 print:border-emerald-600 print:text-emerald-800">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 size={18} />
                <span>Verified Payment Receipt</span>
              </div>
              <span className="font-mono text-xs font-bold">{receipt.receiptNumber}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {rows.map(([label, value]) => (
                <div
                  key={label}
                  className="p-3 rounded-xl bg-gray-950/60 border border-gray-800/80 print:bg-gray-50 print:border-gray-200"
                >
                  <p className="text-[11px] uppercase tracking-wider text-gray-400 print:text-gray-600">
                    {label}
                  </p>
                  <p className="text-sm font-semibold mt-0.5 break-all">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 bg-slate-950 border-t border-gray-800 flex flex-wrap justify-end gap-3 print:hidden">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-sm font-medium transition-colors"
            >
              <Printer size={16} />
              <span>Print Receipt</span>
            </button>
            <button
              onClick={handleShare}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 text-purple-300 text-sm font-medium transition-colors"
            >
              <Share2 size={16} />
              <span>Share</span>
            </button>
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-sm font-semibold shadow-lg shadow-purple-500/20 disabled:opacity-50"
            >
              <Download size={16} />
              <span>{downloading ? 'Generating...' : 'Download PDF'}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
