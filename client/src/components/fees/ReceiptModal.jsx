import { useEffect, useState } from 'react';
import { Printer, Download, GraduationCap } from 'lucide-react';
import { Modal, Button, LoadingSpinner, Badge } from '../ui/index.jsx';
import { feesApi } from '../../api/index.js';
import { getErrorMessage } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatCurrency, formatDate, formatMonth } from '../../utils/format.js';
import { exportReceiptToPdf } from '../../utils/exportPdf.js';

export default function ReceiptModal({ paymentId, onClose }) {
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!paymentId) return;
    setLoading(true);
    feesApi
      .receipt(paymentId)
      .then((res) => setReceipt(res.receipt))
      .catch((err) => {
        toast.error(getErrorMessage(err));
        onClose();
      })
      .finally(() => setLoading(false));
  }, [paymentId]);

  if (!paymentId) return null;

  return (
    <Modal
      open={Boolean(paymentId)}
      onClose={onClose}
      title="Payment Receipt"
      subtitle={receipt?.payment?.receiptNumber || ''}
      size="md"
    >
      {loading || !receipt ? (
        <LoadingSpinner label="Loading receipt..." />
      ) : (
        <div className="space-y-5">
          {/* Printable area */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
            <div className="bg-gradient-to-r from-brand-800 to-indigo-900 text-white px-6 py-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold leading-none">
                    {receipt.institute?.name || 'Rishi Classes'}
                  </h3>
                  <p className="text-xs text-indigo-200 mt-1">
                    {receipt.institute?.tagline || 'Tuition Fee Receipt'}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <Badge color={receipt.payment.entryType === 'REVERSAL' ? 'rose' : 'emerald'}>
                  {receipt.payment.entryType === 'REVERSAL' ? 'REVERSAL' : 'PAID RECEIPT'}
                </Badge>
                <p className="text-xs font-mono text-indigo-100 mt-1.5">
                  {receipt.payment.receiptNumber}
                </p>
              </div>
            </div>

            <div className="p-6 space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] uppercase font-semibold text-slate-400">Student</p>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {receipt.payment.studentSnapshot?.fullName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {receipt.payment.studentSnapshot?.admissionNumber} • Class{' '}
                    {receipt.payment.studentSnapshot?.className}-{receipt.payment.studentSnapshot?.section}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] uppercase font-semibold text-slate-400">Payment Date</p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {formatDate(receipt.payment.paymentDate)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Method: {receipt.payment.paymentMethod}
                    {receipt.payment.transactionRef ? ` (${receipt.payment.transactionRef})` : ''}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                <div className="flex justify-between px-4 py-2.5 text-slate-600 dark:text-slate-300">
                  <span>Billing Month ({formatMonth(receipt.billingSummary.month)}) Fee</span>
                  <span className="font-semibold">{formatCurrency(receipt.billingSummary.monthDue)}</span>
                </div>
                <div className="flex justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800/60 font-bold text-slate-900 dark:text-white">
                  <span>
                    {receipt.payment.entryType === 'REVERSAL' ? 'Amount Reversed' : 'Amount Received (This Receipt)'}
                  </span>
                  <span className={receipt.payment.entryType === 'REVERSAL' ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'}>
                    {receipt.payment.entryType === 'REVERSAL' ? '-' : ''}
                    {formatCurrency(receipt.payment.amount)}
                  </span>
                </div>
                <div className="flex justify-between px-4 py-2.5 text-slate-600 dark:text-slate-300">
                  <span>Total Paid for Month</span>
                  <span className="font-semibold">{formatCurrency(receipt.billingSummary.monthPaid)}</span>
                </div>
                <div className="flex justify-between px-4 py-2.5 font-semibold">
                  <span>Remaining Balance</span>
                  <span className={receipt.billingSummary.monthBalance > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'}>
                    {formatCurrency(receipt.billingSummary.monthBalance)}
                  </span>
                </div>
              </div>

              {receipt.payment.notes && (
                <p className="text-xs text-slate-500 italic">Notes: {receipt.payment.notes}</p>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                <span>Recorded by: {receipt.payment.recordedByName || 'Admin'}</span>
                <span>Authorized Receipt</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 no-print">
            <Button variant="secondary" onClick={() => exportReceiptToPdf(receipt)}>
              <Download className="w-4 h-4" /> Download PDF
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print Receipt
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
