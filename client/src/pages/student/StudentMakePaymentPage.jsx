import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileText,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';

let razorpayScriptPromise;

const loadRazorpayCheckout = () => {
  if (window.Razorpay) return Promise.resolve();
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-script';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error('Razorpay Checkout could not be loaded.'));
    };
    document.body.appendChild(script);
  }).catch((error) => {
    razorpayScriptPromise = null;
    throw error;
  });

  return razorpayScriptPromise;
};

export default function StudentMakePaymentPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialFeeId = searchParams.get('feeId');
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const [fees, setFees] = useState([]);
  const [selectedFeeId, setSelectedFeeId] = useState(initialFeeId || '');
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(null);
  const [completedPayment, setCompletedPayment] = useState(null);

  useEffect(() => {
    const loadFees = async () => {
      try {
        const response = await axios.get('/api/fees/my-breakdown');
        const availableFees = (response.data.fees || []).filter(
          (fee) => Number(fee.totalAmount) > Number(fee.paidAmount)
        );
        setFees(availableFees);
        setSelectedFeeId((current) => {
          if (current && availableFees.some((fee) => fee._id === current)) return current;
          return availableFees[0]?._id || '';
        });
      } catch (error) {
        toastRef.current.error(error.response?.data?.message || 'Failed to load your payable fees');
      } finally {
        setLoading(false);
      }
    };

    loadFees();
  }, [initialFeeId]);

  const selectedFee = fees.find((fee) => fee._id === selectedFeeId);
  const payableAmount = selectedFee
    ? Math.max(0, Number(selectedFee.totalAmount) - Number(selectedFee.paidAmount))
    : 0;

  const verifyCheckoutPayment = async (paymentResult) => {
    setVerifying(true);
    setPendingVerification(paymentResult);
    try {
      const response = await axios.post('/api/payments/verify', paymentResult);
      setCompletedPayment(response.data);
      setPendingVerification(null);
      toast.success('Payment verified and your fee balance has been updated.');
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          'Payment verification is not complete. Retry verification before leaving this page.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const startCheckout = async () => {
    if (!selectedFee) {
      toast.error('Select an unpaid fee item before continuing.');
      return;
    }

    setCheckoutLoading(true);
    try {
      await loadRazorpayCheckout();
      const orderResponse = await axios.post('/api/payments/orders', {
        studentFeeId: selectedFee._id,
      });
      const order = orderResponse.data;

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'Fee Management Portal',
        description: order.feeTitle,
        order_id: order.orderId,
        prefill: {
          name: order.studentName,
          email: order.email,
          contact: order.contact,
        },
        notes: {
          studentFeeId: selectedFee._id,
        },
        theme: { color: '#7c3aed' },
        handler: (result) => {
          setCheckoutLoading(false);
          verifyCheckoutPayment(result);
        },
        modal: {
          ondismiss: () => setCheckoutLoading(false),
        },
      });

      checkout.on('payment.failed', (event) => {
        setCheckoutLoading(false);
        toast.error(event.error?.description || 'Razorpay could not complete the payment.');
      });
      checkout.open();
    } catch (error) {
      setCheckoutLoading(false);
      const message =
        error.response?.data?.message || error.message || 'Unable to start Razorpay Checkout.';
      const gatewayDetails = [
        error.response?.data?.code,
        error.response?.data?.reason,
        error.response?.data?.detail,
      ].filter(Boolean);
      toast.error(gatewayDetails.length ? `${message} — ${gatewayDetails.join(': ')}` : message);
    }
  };

  return (
    <PortalLayout title="Pay Fees">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          to="/student/fees"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white"
        >
          <ArrowLeft size={16} />
          Back to fee breakdown
        </Link>

        {completedPayment ? (
          <section className="glass-card rounded-2xl border border-emerald-500/30 p-8 text-center">
            <CheckCircle2 size={54} className="mx-auto text-emerald-400" />
            <h2 className="mt-4 text-2xl font-bold text-white">Payment verified</h2>
            <p className="mt-2 text-sm text-gray-300">
              Your payment has been confirmed by Razorpay and applied to your fee balance.
            </p>
            {completedPayment.receipt?.receiptNumber && (
              <p className="mt-3 text-sm text-gray-400">
                Receipt: <span className="font-mono text-purple-300">{completedPayment.receipt.receiptNumber}</span>
              </p>
            )}
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/student/history')}
                className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-semibold hover:bg-purple-500"
              >
                <FileText size={16} />
                View payment history
              </button>
              <button
                type="button"
                onClick={() => navigate('/student/dashboard')}
                className="rounded-xl border border-gray-700 px-4 py-2.5 text-sm font-semibold text-gray-200 hover:bg-white/5"
              >
                Dashboard
              </button>
            </div>
          </section>
        ) : (
          <section className="glass-card rounded-2xl border border-gray-800/80 p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <div className="rounded-xl bg-purple-500/15 p-3 text-purple-300">
                <CreditCard size={24} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Online fee payment</h2>
                <p className="mt-1 text-sm text-gray-400">
                  Pay your outstanding fee securely through Razorpay Checkout.
                </p>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-gray-400">
                <Loader2 size={18} className="animate-spin" />
                Loading your fee balance...
              </div>
            ) : fees.length === 0 ? (
              <div className="mt-8 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-6 text-center">
                <CheckCircle2 size={30} className="mx-auto text-emerald-400" />
                <p className="mt-3 font-semibold text-emerald-200">No outstanding fees</p>
                <p className="mt-1 text-sm text-gray-400">There are no payable fee items on your account.</p>
              </div>
            ) : (
              <>
                <label className="mt-8 block text-sm font-medium text-gray-300" htmlFor="fee-item">
                  Fee item
                </label>
                <select
                  id="fee-item"
                  value={selectedFeeId}
                  onChange={(event) => setSelectedFeeId(event.target.value)}
                  disabled={Boolean(initialFeeId && fees.some((fee) => fee._id === initialFeeId))}
                  className="mt-2 w-full rounded-xl border border-gray-700 bg-gray-900 px-4 py-3 text-sm text-white focus:border-purple-500 focus:outline-none disabled:opacity-70"
                >
                  {fees.map((fee) => (
                    <option key={fee._id} value={fee._id}>
                      {fee.title} — {fee.category} (Semester {fee.semester})
                    </option>
                  ))}
                </select>

                {selectedFee && (
                  <div className="mt-5 rounded-xl border border-gray-800 bg-gray-900/60 p-5">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-white">{selectedFee.title}</p>
                        <p className="mt-1 text-xs text-gray-400">
                          {selectedFee.category} · Semester {selectedFee.semester} · {selectedFee.academicYear}
                        </p>
                      </div>
                      <StatusBadge status={selectedFee.status} />
                    </div>
                    <div className="mt-5 space-y-3 border-t border-gray-800 pt-4 text-sm">
                      <div className="flex justify-between text-gray-400">
                        <span>Assigned fee</span>
                        <span>₹{Number(selectedFee.totalAmount).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-gray-400">
                        <span>Already paid</span>
                        <span>₹{Number(selectedFee.paidAmount).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-base font-bold text-white">
                        <span>Payable now</span>
                        <span className="text-emerald-300">₹{payableAmount.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>
                )}

                {pendingVerification && (
                  <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle size={19} className="mt-0.5 shrink-0 text-amber-300" />
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-amber-200">Payment verification needs a retry</p>
                        <p className="mt-1 text-xs text-amber-100/80">
                          Do not pay again while this transaction is being checked. The fee balance changes only
                          after server-side verification.
                        </p>
                        <button
                          type="button"
                          disabled={verifying}
                          onClick={() => verifyCheckoutPayment(pendingVerification)}
                          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-400/20 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30 disabled:opacity-50"
                        >
                          {verifying ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                          {verifying ? 'Verifying...' : 'Retry secure verification'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex items-start gap-3 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
                  <ShieldCheck size={19} className="mt-0.5 shrink-0 text-blue-300" />
                  <p className="text-xs leading-relaxed text-blue-100/80">
                    The amount comes from your assigned fee balance and cannot be changed here. Your fee record
                    is updated only after Razorpay payment verification on the server.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={startCheckout}
                  disabled={
                    !selectedFee ||
                    payableAmount <= 0 ||
                    checkoutLoading ||
                    verifying ||
                    Boolean(pendingVerification)
                  }
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-purple-900/20 transition hover:from-blue-500 hover:to-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {checkoutLoading || verifying ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <CreditCard size={18} />
                  )}
                  {verifying
                    ? 'Verifying payment...'
                    : checkoutLoading
                      ? 'Opening secure checkout...'
                      : `Continue to Razorpay · ₹${payableAmount.toLocaleString('en-IN')}`}
                </button>
                <p className="mt-3 text-center text-xs text-gray-500">
                  Test Mode is enabled until the server is configured otherwise.
                </p>
              </>
            )}
          </section>
        )}
      </div>
    </PortalLayout>
  );
}
