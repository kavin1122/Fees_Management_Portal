export default function StatusBadge({ status }) {
  const styles = {
    PAID: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    SUCCESS: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    VERIFIED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    PARTIAL: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    PENDING_VERIFICATION: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    VERIFICATION_PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    PAYMENT_PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    CREATING: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    PENDING_PAYMENT: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    PROCESSING: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    PENDING: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    FAILED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    OVERDUE: 'bg-red-500/15 text-red-300 border-red-500/30',
    REJECTED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    REFUNDED: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    NO_FEES_ASSIGNED: 'bg-gray-500/15 text-gray-300 border-gray-500/30',
  };

  const labels = {
    PENDING_VERIFICATION: 'Pending Verification',
    VERIFICATION_PENDING: 'Verification Pending',
    PENDING_PAYMENT: 'Payment Pending',
    PAYMENT_PENDING: 'Payment Pending',
    CREATING: 'Creating Order',
    PROCESSING: 'Verifying Payment',
    NO_FEES_ASSIGNED: 'No Fees Assigned',
  };

  const cls = styles[status] || 'bg-gray-500/15 text-gray-300 border-gray-500/30';
  const label = labels[status] || status;

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
}
