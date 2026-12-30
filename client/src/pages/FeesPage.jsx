import { useCallback, useEffect, useState } from 'react';
import { IndianRupee, Receipt, CheckCircle2, Clock } from 'lucide-react';
import { feesApi } from '../api/index.js';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatCurrency, formatDate, formatMonth, getCurrentMonthStr, getTodayStr } from '../utils/format.js';
import { Avatar, Badge, Button, EmptyState, LoadingSpinner, Modal } from '../components/ui/index.jsx';
import ReceiptModal from '../components/fees/ReceiptModal.jsx';

export default function FeesPage() {
  const toast = useToast();
  const [tab, setTab] = useState('students');
  const [month, setMonth] = useState(getCurrentMonthStr());
  const [dashboard, setDashboard] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [payTarget, setPayTarget] = useState(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('UPI');
  const [paymentDate, setPaymentDate] = useState(getTodayStr());
  const [saving, setSaving] = useState(false);

  const [receiptId, setReceiptId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, pRes] = await Promise.all([
        feesApi.dashboard({ month }),
        feesApi.payments({ month }),
      ]);
      setDashboard(dRes);
      setPayments(pRes.payments);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePay = async (e) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    try {
      const res = await feesApi.recordPayment({
        studentId: payTarget.student._id,
        month,
        amount: Number(amount),
        paymentMethod: method,
        paymentDate,
      });
      toast.success(`Paid! Receipt: ${res.payment.receiptNumber}`);
      setPayTarget(null);
      setReceiptId(res.payment._id);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const s = dashboard?.summary;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Fees
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track monthly fees, record full or partial payments & print receipts
          </p>
        </div>
        <input type="month" className="input-field w-auto" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>

      {/* Simple 3-Card Summary */}
      {s && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-3xl bg-gradient-to-br from-violet-500 to-purple-600 text-white p-5 shadow-lg shadow-violet-500/20">
            <p className="text-xs font-bold uppercase text-white/80">Total Expected</p>
            <p className="font-display text-3xl font-extrabold mt-1">{formatCurrency(s.totalExpected)}</p>
            <p className="text-xs text-white/80 mt-1">{formatMonth(month)}</p>
          </div>
          <div className="rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white p-5 shadow-lg shadow-emerald-500/20">
            <p className="text-xs font-bold uppercase text-white/80">Collected</p>
            <p className="font-display text-3xl font-extrabold mt-1">{formatCurrency(s.totalCollected)}</p>
            <p className="text-xs text-white/80 mt-1">{s.collectionRate}% collected</p>
          </div>
          <div className="rounded-3xl bg-gradient-to-br from-orange-500 to-amber-500 text-white p-5 shadow-lg shadow-orange-500/20">
            <p className="text-xs font-bold uppercase text-white/80">Remaining Balance</p>
            <p className="font-display text-3xl font-extrabold mt-1">{formatCurrency(s.totalPending)}</p>
            <p className="text-xs text-white/80 mt-1">{s.unpaidCount + s.partialCount} student(s) pending</p>
          </div>
        </div>
      )}

      {/* Simple Switcher */}
      <div className="inline-flex p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
        <button
          onClick={() => setTab('students')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            tab === 'students' ? 'bg-violet-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <IndianRupee className="w-4 h-4" /> Paid / Pending
        </button>
        <button
          onClick={() => setTab('history')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
            tab === 'history' ? 'bg-blue-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Receipt className="w-4 h-4" /> Payment History ({payments.length})
        </button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading fees..." />
      ) : tab === 'students' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(dashboard?.rows || []).map((row) => {
            const isPaid = row.status === 'Paid';
            return (
              <div
                key={row.student._id}
                className={`rounded-3xl border p-5 flex flex-col gap-3 ${
                  isPaid
                    ? 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-950/25 dark:border-emerald-800/60'
                    : 'bg-violet-50/70 border-violet-200/80 dark:bg-violet-950/25 dark:border-violet-800/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={row.student.fullName} src={row.student.photoUrl} size="md" className="rounded-2xl" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-extrabold text-base text-slate-900 dark:text-white truncate">
                      {row.student.fullName}
                    </p>
                    <p className="text-xs text-slate-500">Class {row.student.className}-{row.student.section}</p>
                  </div>
                  <Badge color={isPaid ? 'emerald' : 'amber'}>
                    {isPaid ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {isPaid ? 'Paid' : 'Pending'}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-white/80 dark:bg-slate-900/70 rounded-2xl p-2.5 text-xs">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">Fee</p>
                    <p className="font-bold">{formatCurrency(row.amountDue)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">Paid</p>
                    <p className="font-bold text-emerald-600">{formatCurrency(row.amountPaid)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400">Balance</p>
                    <p className="font-extrabold text-violet-600">{formatCurrency(row.balance)}</p>
                  </div>
                </div>

                {!isPaid && (
                  <Button
                    onClick={() => {
                      setPayTarget(row);
                      setAmount(String(row.balance));
                    }}
                    className="bg-violet-600 hover:bg-violet-700 rounded-2xl w-full"
                  >
                    Record Payment ({formatCurrency(row.balance)})
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card overflow-hidden">
          {payments.length === 0 ? (
            <EmptyState icon={Receipt} title={`No payments recorded for ${formatMonth(month)}`} />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((p) => (
                <div key={p._id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{p.studentSnapshot?.fullName}</p>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono text-violet-600 font-semibold">{p.receiptNumber}</span> • {formatDate(p.paymentDate)} • {p.paymentMethod}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`font-extrabold ${p.entryType === 'REVERSAL' ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {p.entryType === 'REVERSAL' ? '-' : ''}{formatCurrency(p.amount)}
                    </span>
                    <Button variant="secondary" size="sm" onClick={() => setReceiptId(p._id)} className="rounded-xl">
                      <Receipt className="w-3.5 h-3.5" /> Receipt
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Record Payment • ${payTarget?.student?.fullName || ''}`}
        subtitle={`Remaining balance: ${formatCurrency(payTarget?.balance || 0)}`}
        size="sm"
      >
        <form onSubmit={handlePay} className="space-y-3.5">
          <div>
            <label className="label-text">Amount (₹) — Full or Partial</label>
            <input type="number" min="1" step="0.01" className="input-field" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div>
            <label className="label-text">Payment Method</label>
            <select className="input-field" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
          <div>
            <label className="label-text">Payment Date</label>
            <input type="date" className="input-field" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required />
          </div>
          <Button type="submit" loading={saving} className="w-full bg-violet-600 hover:bg-violet-700 rounded-2xl">
            Save Payment & Open Receipt
          </Button>
        </form>
      </Modal>

      <ReceiptModal paymentId={receiptId} onClose={() => setReceiptId(null)} />
    </div>
  );
}
