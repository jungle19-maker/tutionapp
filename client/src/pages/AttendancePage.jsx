import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, CheckCircle2, CalendarDays, Save, UserCheck, UserX } from 'lucide-react';
import { attendanceApi, studentsApi } from '../api/index.js';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate, formatMonth, getCurrentMonthStr, getTodayStr } from '../utils/format.js';
import { Avatar, Badge, Button, EmptyState, LoadingSpinner } from '../components/ui/index.jsx';

export default function AttendancePage() {
  const toast = useToast();
  const [tab, setTab] = useState('daily');
  const [classes, setClasses] = useState([]);
  const [className, setClassName] = useState('ALL');
  const [date, setDate] = useState(getTodayStr());
  const [month, setMonth] = useState(getCurrentMonthStr());

  const [rows, setRows] = useState([]);
  const [draft, setDraft] = useState({});
  const [monthly, setMonthly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    studentsApi.meta().then((m) => setClasses(m.classes || [])).catch(() => {});
  }, []);

  const loadDaily = useCallback(async () => {
    setLoading(true);
    try {
      const res = await attendanceApi.sheet({ date, className });
      setRows(res.rows);
      const next = {};
      for (const r of res.rows) {
        next[r.student._id] = r.attendance?.status === 'Absent' ? 'Absent' : 'Present';
      }
      setDraft(next);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [date, className]);

  const loadMonthly = useCallback(async () => {
    setLoading(true);
    try {
      const res = await attendanceApi.monthly({ month, className });
      setMonthly(res);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [month, className]);

  useEffect(() => {
    if (tab === 'daily') loadDaily();
    else loadMonthly();
  }, [tab, loadDaily, loadMonthly]);

  const markAllPresent = () => {
    const next = {};
    for (const r of rows) next[r.student._id] = 'Present';
    setDraft(next);
    toast.success('All students marked Present — tap Save Attendance');
  };

  const handleSave = async () => {
    if (!rows.length) return;
    setSaving(true);
    try {
      const records = rows.map((r) => ({
        studentId: r.student._id,
        status: draft[r.student._id] || 'Present',
      }));
      await attendanceApi.saveBulk({ date, records });
      toast.success(`Attendance saved for ${formatDate(date)}`);
      loadDaily();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const presentCount = rows.filter((r) => (draft[r.student._id] || 'Present') === 'Present').length;
  const absentCount = rows.length - presentCount;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Attendance
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Mark daily Present or Absent & view monthly history
          </p>
        </div>
        {tab === 'daily' && rows.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={markAllPresent} className="rounded-2xl">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Mark All Present
            </Button>
            <Button
              onClick={handleSave}
              loading={saving}
              className="bg-emerald-600 hover:bg-emerald-700 rounded-2xl shadow-md shadow-emerald-500/20"
            >
              <Save className="w-4 h-4" /> Save Attendance
            </Button>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 gap-1">
          <button
            onClick={() => setTab('daily')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === 'daily' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <CalendarCheck className="w-4 h-4" /> Daily
          </button>
          <button
            onClick={() => setTab('monthly')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
              tab === 'monthly' ? 'bg-blue-500 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <CalendarDays className="w-4 h-4" /> Monthly History
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tab === 'daily' ? (
            <input type="date" className="input-field w-auto" value={date} onChange={(e) => setDate(e.target.value)} />
          ) : (
            <input type="month" className="input-field w-auto" value={month} onChange={(e) => setMonth(e.target.value)} />
          )}
          <select className="input-field w-auto" value={className} onChange={(e) => setClassName(e.target.value)}>
            <option value="ALL">All Classes</option>
            {classes.map((c) => <option key={c} value={c}>Class {c}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading attendance..." />
      ) : tab === 'daily' ? (
        <>
          {/* Daily Summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-3xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/50 p-4 text-center">
              <p className="text-xs font-bold uppercase text-blue-600 dark:text-blue-400">Total</p>
              <p className="font-display text-2xl font-extrabold text-blue-700 dark:text-blue-300 mt-1">{rows.length}</p>
            </div>
            <div className="rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 p-4 text-center">
              <p className="text-xs font-bold uppercase text-emerald-600 dark:text-emerald-400">Present</p>
              <p className="font-display text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1">{presentCount}</p>
            </div>
            <div className="rounded-3xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/70 dark:border-orange-800/50 p-4 text-center">
              <p className="text-xs font-bold uppercase text-orange-600 dark:text-orange-400">Absent</p>
              <p className="font-display text-2xl font-extrabold text-orange-700 dark:text-orange-300 mt-1">{absentCount}</p>
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="card"><EmptyState icon={CalendarCheck} title="No students in this class" /></div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rows.map(({ student }) => {
                const status = draft[student._id] || 'Present';
                const isPresent = status === 'Present';
                return (
                  <div
                    key={student._id}
                    className={`rounded-3xl border p-4 transition ${
                      isPresent
                        ? 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-950/30 dark:border-emerald-800/60'
                        : 'bg-orange-50/80 border-orange-200/90 dark:bg-orange-950/35 dark:border-orange-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <Avatar name={student.fullName} src={student.photoUrl} size="lg" className="rounded-2xl" />
                      <div className="min-w-0">
                        <p className="font-display font-extrabold text-base text-slate-900 dark:text-white truncate">
                          {student.fullName}
                        </p>
                        <p className="text-xs font-semibold text-slate-500">
                          Class {student.className}{student.section ? `-${student.section}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, [student._id]: 'Present' }))}
                        className={`flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-sm font-bold transition ${
                          isPresent
                            ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <UserCheck className="w-4 h-4" /> Present
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, [student._id]: 'Absent' }))}
                        className={`flex items-center justify-center gap-1.5 py-2.5 rounded-2xl text-sm font-bold transition ${
                          !isPresent
                            ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/30'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <UserX className="w-4 h-4" /> Absent
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display font-bold text-base">
              Monthly Attendance History • {formatMonth(month)}
            </h2>
          </div>
          {!monthly?.rows?.length ? (
            <EmptyState icon={CalendarDays} title="No attendance records for this month" />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {monthly.rows.map(({ student, stats }) => (
                <div key={student._id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={student.fullName} src={student.photoUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate">{student.fullName}</p>
                      <p className="text-xs text-slate-500">Class {student.className}-{student.section}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge color="emerald">P: {stats.present + stats.late}</Badge>
                    <Badge color="rose">A: {stats.absent}</Badge>
                    <Badge color={stats.percentage >= 75 ? 'indigo' : 'amber'}>{stats.percentage}%</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
