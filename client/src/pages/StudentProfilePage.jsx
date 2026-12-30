import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  User,
  CalendarCheck,
  Award,
  IndianRupee,
  Edit2,
  Printer,
  Phone,
  School,
  Calendar,
  MapPin,
  Receipt,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { studentsApi, attendanceApi, feesApi } from '../api/index.js';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatCurrency, formatDate, formatMonth, getCurrentMonthStr, getTodayStr } from '../utils/format.js';
import { getStudentTheme } from '../utils/palette.js';
import { Avatar, Badge, Button, ConfirmDialog, EmptyState, LoadingSpinner, Modal } from '../components/ui/index.jsx';
import StudentFormModal from '../components/students/StudentFormModal.jsx';
import ReceiptModal from '../components/fees/ReceiptModal.jsx';

const TABS = [
  { id: 'personal', label: 'Personal Details', icon: User, active: 'bg-blue-500 text-white' },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck, active: 'bg-emerald-500 text-white' },
  { id: 'tests', label: 'Weekly Tests', icon: Award, active: 'bg-orange-500 text-white' },
  { id: 'fees', label: 'Fees', icon: IndianRupee, active: 'bg-violet-600 text-white' },
];

export default function StudentProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [tab, setTab] = useState('personal');
  const [overview, setOverview] = useState(null);
  const [attData, setAttData] = useState(null);
  const [feeData, setFeeData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [receiptId, setReceiptId] = useState(null);
  const [payOpen, setPayOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [payForm, setPayForm] = useState({
    month: getCurrentMonthStr(),
    amount: '',
    paymentMethod: 'UPI',
    paymentDate: getTodayStr(),
    transactionRef: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, att, fee] = await Promise.all([
        studentsApi.overview(id),
        attendanceApi.history(id),
        feesApi.studentLedger(id),
      ]);
      setOverview(ov);
      setAttData(att);
      setFeeData(fee);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRecordPay = async (e) => {
    e.preventDefault();
    try {
      const res = await feesApi.recordPayment({
        studentId: id,
        ...payForm,
        amount: Number(payForm.amount),
      });
      toast.success(`Payment saved (${res.payment.receiptNumber})`);
      setPayOpen(false);
      setReceiptId(res.payment._id);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeleteStudent = async () => {
    setDeleting(true);
    try {
      await studentsApi.remove(id);
      toast.success('Student deleted');
      navigate('/students', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading && !overview) return <LoadingSpinner label="Loading student profile..." />;
  if (!overview?.student) {
    return (
      <EmptyState
        icon={User}
        title="Student not found"
        action={<Button onClick={() => navigate('/students')}>Back to Students</Button>}
      />
    );
  }

  const { student, summary, saturdayTests = [] } = overview;
  const theme = getStudentTheme(student._id);
  const chartData = saturdayTests
    .filter((r) => r.marksObtained !== null && r.marksObtained !== undefined)
    .map((r) => ({ name: r.testDate.slice(5), score: r.percentage }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <Button variant="ghost" size="sm" onClick={() => navigate('/students')}>
          <ArrowLeft className="w-4 h-4" /> Back to Students
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => window.print()} className="rounded-2xl">
            <Printer className="w-4 h-4" /> Print
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setDeleteOpen(true)} className="rounded-2xl text-rose-600 border-rose-200 hover:bg-rose-50">
            <Trash2 className="w-4 h-4" /> Delete
          </Button>
          <Button size="sm" onClick={() => setEditOpen(true)} className="bg-blue-600 hover:bg-blue-700 rounded-2xl">
            <Edit2 className="w-4 h-4" /> Edit
          </Button>
        </div>
      </div>

      {/* Prominent Photo Header */}
      <div className={`rounded-3xl border p-6 ${theme.bg} ${theme.border}`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className={`p-1.5 rounded-3xl bg-gradient-to-br ${theme.accent} w-fit shadow-md`}>
            <Avatar name={student.fullName} src={student.photoUrl} size="xl" className="w-24 h-24 rounded-[20px] ring-0" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {student.fullName}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${theme.chip}`}>
                Class {student.className}{student.section ? `-${student.section}` : ''}
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                {student.admissionNumber}
              </span>
              <Badge color={student.isActive ? 'emerald' : 'slate'}>
                {student.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-2.5 flex items-center gap-1.5">
              <School className="w-3.5 h-3.5" /> {student.schoolName}
            </p>
          </div>

          <div className="flex sm:flex-col gap-2 text-center">
            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/80 px-4 py-2.5 min-w-[96px]">
              <p className="text-[10px] font-bold uppercase text-slate-500">Attendance</p>
              <p className="font-display text-xl font-extrabold text-emerald-600">{summary.attendancePct}%</p>
            </div>
            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/80 px-4 py-2.5 min-w-[96px]">
              <p className="text-[10px] font-bold uppercase text-slate-500">Fee Due</p>
              <p className="font-display text-xl font-extrabold text-violet-600">{formatCurrency(summary.currentMonthPending)}</p>
            </div>
          </div>
        </div>

        {/* ONLY 4 Tabs */}
        <div className="mt-6 pt-4 border-t border-black/5 dark:border-white/10 flex flex-wrap gap-2 no-print">
          {TABS.map(({ id: tid, label, icon: Icon, active }) => (
            <button
              key={tid}
              onClick={() => setTab(tid)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold transition ${
                tab === tid
                  ? `${active} shadow-sm`
                  : 'bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-white'
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: Personal Details */}
      {tab === 'personal' && (
        <div className="card p-6 grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">Full Name</p>
            <p className="font-bold text-slate-900 dark:text-white mt-1">{student.fullName}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">Class & Section</p>
            <p className="font-bold text-slate-900 dark:text-white mt-1">Class {student.className}-{student.section}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">School Name</p>
            <p className="font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5"><School className="w-4 h-4 text-blue-500" />{student.schoolName}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">Parent Phone</p>
            <p className="font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5"><Phone className="w-4 h-4 text-emerald-500" />{student.parentName} — {student.parentPhone}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">Admission Date</p>
            <p className="font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5"><Calendar className="w-4 h-4 text-orange-500" />{formatDate(student.admissionDate)}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">Monthly Tuition Fee</p>
            <p className="font-extrabold text-violet-600 mt-1">{formatCurrency(student.monthlyFee)}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs font-bold uppercase text-slate-400">Address</p>
            <p className="font-medium text-slate-700 dark:text-slate-300 mt-1 flex items-start gap-1.5"><MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />{student.address}</p>
          </div>
        </div>
      )}

      {/* TAB 2: Attendance */}
      {tab === 'attendance' && (
        <div className="card overflow-hidden">
          <div className="p-4 flex flex-wrap items-center justify-between gap-2 bg-emerald-50/60 dark:bg-emerald-950/25 border-b border-slate-100 dark:border-slate-800">
            <p className="font-bold text-sm text-emerald-800 dark:text-emerald-300">
              Attendance History ({attData?.stats?.total || 0} days)
            </p>
            <div className="flex gap-2">
              <Badge color="emerald">Present: {attData?.stats?.present || 0}</Badge>
              <Badge color="rose">Absent: {attData?.stats?.absent || 0}</Badge>
            </div>
          </div>
          {!attData?.records?.length ? (
            <EmptyState icon={CalendarCheck} title="No attendance recorded yet" />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {attData.records.map((r) => (
                <div key={r._id} className="px-5 py-3 flex items-center justify-between text-sm">
                  <span className="font-semibold">{formatDate(r.date)}</span>
                  <Badge color={r.status === 'Present' ? 'emerald' : r.status === 'Late' ? 'amber' : 'rose'}>
                    {r.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Weekly Tests */}
      {tab === 'tests' && (
        <div className="space-y-4">
          {chartData.length > 0 && (
            <div className="card p-5">
              <h3 className="font-display font-bold text-sm mb-3">Saturday Test Progress (%)</h3>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 4, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="score" name="Score %" fill="#f97316" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="card overflow-hidden">
            {saturdayTests.length === 0 ? (
              <EmptyState icon={Award} title="No Saturday test results yet" />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {saturdayTests.slice().reverse().map((r) => (
                  <div key={r._id} className="px-5 py-3.5 space-y-2 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold text-slate-900 dark:text-white">{formatDate(r.testDate)}</p>
                      <p className="font-extrabold text-orange-600">
                        {r.marksObtained !== null && r.marksObtained !== undefined
                          ? `${r.marksObtained} / ${r.totalMarks} (${r.percentage}%)`
                          : 'Marks not entered'}
                      </p>
                    </div>
                    {r.papers?.length > 0 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {r.papers.map((p) => (
                          <button
                            key={p._id}
                            type="button"
                            onClick={() => setPreviewUrl(p.url)}
                            className="shrink-0 focus:outline-none"
                          >
                            <img
                              src={p.url}
                              alt={p.originalName}
                              className="w-14 h-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700 hover:opacity-85 transition"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Fees */}
      {tab === 'fees' && feeData && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-3">
              <div className="card px-5 py-3">
                <p className="text-[11px] font-bold uppercase text-slate-500">Total Paid</p>
                <p className="font-display text-xl font-extrabold text-emerald-600">{formatCurrency(feeData.totals.totalPaid)}</p>
              </div>
              <div className="card px-5 py-3">
                <p className="text-[11px] font-bold uppercase text-slate-500">Remaining</p>
                <p className="font-display text-xl font-extrabold text-violet-600">{formatCurrency(feeData.totals.totalPending)}</p>
              </div>
            </div>
            <Button
              onClick={() => {
                setPayForm({
                  month: getCurrentMonthStr(),
                  amount: String(summary.currentMonthPending > 0 ? summary.currentMonthPending : student.monthlyFee),
                  paymentMethod: 'UPI',
                  paymentDate: getTodayStr(),
                  transactionRef: '',
                });
                setPayOpen(true);
              }}
              className="bg-violet-600 hover:bg-violet-700 rounded-2xl"
            >
              <Plus className="w-4 h-4" /> Record Payment
            </Button>
          </div>

          <div className="card overflow-hidden">
            <div className="px-5 py-3 font-bold text-sm border-b border-slate-100 dark:border-slate-800">
              Payment History
            </div>
            {feeData.payments.length === 0 ? (
              <EmptyState icon={Receipt} title="No payments recorded yet" />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {feeData.payments.map((p) => (
                  <div key={p._id} className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-bold">{formatMonth(p.month)} • <span className="font-mono text-xs text-violet-600">{p.receiptNumber}</span></p>
                      <p className="text-xs text-slate-500">{formatDate(p.paymentDate)} • {p.paymentMethod}</p>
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
        </div>
      )}

      <StudentFormModal open={editOpen} onClose={() => setEditOpen(false)} student={student} onSaved={loadAll} />

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title={`Record Fee • ${student.fullName}`} size="sm">
        <form onSubmit={handleRecordPay} className="space-y-3.5">
          <div>
            <label className="label-text">Month</label>
            <input type="month" className="input-field" value={payForm.month} onChange={(e) => setPayForm({ ...payForm, month: e.target.value })} required />
          </div>
          <div>
            <label className="label-text">Amount (₹)</label>
            <input type="number" min="1" step="0.01" className="input-field" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} required />
          </div>
          <div>
            <label className="label-text">Payment Method</label>
            <select className="input-field" value={payForm.paymentMethod} onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
          <Button type="submit" className="w-full bg-violet-600 hover:bg-violet-700 rounded-2xl">
            Save Payment & View Receipt
          </Button>
        </form>
      </Modal>

      <ReceiptModal paymentId={receiptId} onClose={() => setReceiptId(null)} />

      {previewUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <button onClick={() => setPreviewUrl(null)} className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25">
            <X className="w-6 h-6" />
          </button>
          <img
            src={previewUrl}
            alt="Test Paper Preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteStudent}
        loading={deleting}
        title="Delete Student"
        confirmLabel="Delete Student"
        message={`Are you sure you want to delete ${student.fullName} (${student.admissionNumber})? Students with recorded fee payments cannot be deleted — mark them Inactive instead.`}
      />
    </div>
  );
}
