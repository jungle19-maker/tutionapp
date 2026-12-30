import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CalendarCheck2,
  Camera,
  Download,
  Eye,
  FileText,
  ImagePlus,
  RefreshCw,
  Save,
  Trash2,
  X,
  BarChart2,
  Edit3,
  CheckCircle2,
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
import { testsApi, studentsApi } from '../api/index.js';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate, formatMonth, getCurrentMonthStr } from '../utils/format.js';
import { exportAllMonthlyTestPdfs, exportSingleMonthlyTestPdf } from '../utils/exportPdf.js';
import { getStudentTheme } from '../utils/palette.js';
import { Avatar, Badge, Button, ConfirmDialog, EmptyState, LoadingSpinner, Modal } from '../components/ui/index.jsx';

function getLatestSaturdayStr() {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 6 ? 0 : day + 1;
  const sat = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
  return `${sat.getFullYear()}-${String(sat.getMonth() + 1).padStart(2, '0')}-${String(sat.getDate()).padStart(2, '0')}`;
}

function perfColor(label) {
  switch (label) {
    case 'Excellent':
      return 'emerald';
    case 'Very Good':
      return 'blue';
    case 'Good':
      return 'indigo';
    case 'Needs Practice':
      return 'amber';
    default:
      return 'slate';
  }
}

export default function TestsPage() {
  const toast = useToast();
  const paperUploadRef = useRef(null);
  const paperReplaceRef = useRef(null);

  const [tab, setTab] = useState('entry'); // entry | history | reports
  const [classes, setClasses] = useState([]);
  const [className, setClassName] = useState('ALL');

  // Selected Saturday date & rows
  const [testDate, setTestDate] = useState(getLatestSaturdayStr());
  const [isSaturday, setIsSaturday] = useState(true);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ totalStudents: 0, gradedCount: 0, totalPapers: 0 });
  const [loadingSheet, setLoadingSheet] = useState(true);

  // Individual Student Test Record Modal
  const [activeStudent, setActiveStudent] = useState(null);
  const [activeMarks, setActiveMarks] = useState('');
  const [activeMax, setActiveMax] = useState('50');
  const [activePapers, setActivePapers] = useState([]);
  const [savingStudent, setSavingStudent] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [replacePhotoId, setReplacePhotoId] = useState(null);

  // Confirmations & Lightbox
  const [deletePhotoTarget, setDeletePhotoTarget] = useState(null);
  const [deleteRecordTarget, setDeleteRecordTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);

  // Saturday History
  const [savedDates, setSavedDates] = useState([]);
  const [loadingDates, setLoadingDates] = useState(false);

  // Monthly Reports
  const [month, setMonth] = useState(getCurrentMonthStr());
  const [monthlyData, setMonthlyData] = useState(null);
  const [includePhotos, setIncludePhotos] = useState(false);
  const [loadingReports, setLoadingReports] = useState(false);
  const [exportingAll, setExportingAll] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  useEffect(() => {
    studentsApi.meta().then((m) => setClasses(m.classes || [])).catch(() => {});
  }, []);

  const loadDates = useCallback(async () => {
    setLoadingDates(true);
    try {
      const res = await testsApi.dates();
      setSavedDates(res.dates || []);
    } catch {
      // silent
    } finally {
      setLoadingDates(false);
    }
  }, []);

  const loadSheet = useCallback(async () => {
    setLoadingSheet(true);
    try {
      const res = await testsApi.sheet({ date: testDate, className });
      setIsSaturday(res.isSaturday);
      setSummary(res.summary || { totalStudents: 0, gradedCount: 0, totalPapers: 0 });
      setRows(res.rows || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingSheet(false);
    }
  }, [testDate, className]);

  const loadMonthly = useCallback(async () => {
    setLoadingReports(true);
    try {
      const res = await testsApi.monthlyReport({ month, className });
      setMonthlyData(res);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingReports(false);
    }
  }, [month, className]);

  useEffect(() => {
    if (tab === 'entry') loadSheet();
    else if (tab === 'history') loadDates();
    else if (tab === 'reports') loadMonthly();
  }, [tab, loadSheet, loadDates, loadMonthly]);

  const shiftWeek = (deltaWeeks) => {
    const [y, m, d] = testDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d + deltaWeeks * 7);
    const day = dt.getDay();
    if (day !== 6) dt.setDate(dt.getDate() - (day + 1));
    setTestDate(
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
    );
  };

  const openStudentRecord = (student, record) => {
    setActiveStudent(student);
    setActiveMarks(record && record.marksObtained !== null && record.marksObtained !== undefined ? String(record.marksObtained) : '');
    setActiveMax(String(record?.totalMarks || 50));
    setActivePapers(record?.papers || []);
  };

  const handleSaveStudentRecord = async (e) => {
    e.preventDefault();
    if (!activeStudent) return;
    const maxVal = Number(activeMax);
    if (Number.isNaN(maxVal) || maxVal <= 0 || maxVal > 1000) {
      toast.error('Maximum marks must be between 1 and 1000.');
      return;
    }
    if (activeMarks !== '') {
      const mVal = Number(activeMarks);
      if (Number.isNaN(mVal) || mVal < 0 || mVal > maxVal) {
        toast.error(`Marks obtained must be between 0 and ${maxVal}.`);
        return;
      }
    }
    setSavingStudent(true);
    try {
      const res = await testsApi.saveStudentMark(activeStudent._id, testDate, {
        marksObtained: activeMarks === '' ? null : Number(activeMarks),
        totalMarks: maxVal,
      });
      setActivePapers(res.data.record.papers || []);
      toast.success(res.message);
      await loadSheet();
      loadDates();
      setActiveStudent(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingStudent(false);
    }
  };

  const handleUploadPapers = async (e) => {
    const files = e.target.files;
    if (!files?.length || !activeStudent) return;
    setUploadingPhoto(true);
    try {
      const res = await testsApi.uploadStudentPapers(activeStudent._id, testDate, files);
      setActivePapers(res.record.papers || []);
      toast.success(`Uploaded ${files.length} photo(s) for ${activeStudent.fullName}`);
      loadSheet();
      loadDates();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleReplacePaper = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeStudent || !replacePhotoId) return;
    setUploadingPhoto(true);
    try {
      const res = await testsApi.replaceStudentPaper(activeStudent._id, testDate, replacePhotoId, file);
      setActivePapers(res.record.papers || []);
      toast.success('Photo replaced');
      loadSheet();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploadingPhoto(false);
      setReplacePhotoId(null);
      e.target.value = '';
    }
  };

  const confirmDeletePaper = async () => {
    if (!deletePhotoTarget || !activeStudent) return;
    setDeleting(true);
    try {
      const res = await testsApi.deleteStudentPaper(activeStudent._id, testDate, deletePhotoTarget._id);
      setActivePapers(res.record.papers || []);
      toast.success('Photo deleted');
      setDeletePhotoTarget(null);
      loadSheet();
      loadDates();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteRecord = async () => {
    if (!deleteRecordTarget) return;
    setDeleting(true);
    try {
      await testsApi.deleteStudentRecord(deleteRecordTarget._id, testDate);
      toast.success(`Deleted ${deleteRecordTarget.fullName}'s test record`);
      setDeleteRecordTarget(null);
      setActiveStudent(null);
      loadSheet();
      loadDates();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleExportSingle = async (report) => {
    try {
      await exportSingleMonthlyTestPdf(report, { includePhotos });
      toast.success(`PDF downloaded for ${report.student.fullName}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to generate PDF'));
    }
  };

  const handleExportAll = async () => {
    if (!monthlyData?.reports?.length) return;
    setExportingAll(true);
    try {
      await exportAllMonthlyTestPdfs(monthlyData.reports, month, { includePhotos });
      toast.success(`Exported PDF for all ${monthlyData.reports.length} students!`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to export PDFs'));
    } finally {
      setExportingAll(false);
    }
  };

  const livePct =
    activeMarks !== '' && Number(activeMax) > 0 && !Number.isNaN(Number(activeMarks))
      ? Math.round((Number(activeMarks) / Number(activeMax)) * 1000) / 10
      : null;

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Weekly Tests
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Individual Saturday marks, student-only test paper photos & monthly PDF reports
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1 self-start">
          {[
            { id: 'entry', label: 'Saturday Tests', icon: CalendarCheck2, active: 'bg-orange-500 text-white' },
            { id: 'history', label: 'Test History', icon: Calendar, active: 'bg-blue-500 text-white' },
            { id: 'reports', label: 'Monthly Reports', icon: FileText, active: 'bg-violet-600 text-white' },
          ].map(({ id, label, icon: Icon, active }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                tab === id ? `${active} shadow-sm` : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: INDIVIDUAL SATURDAY STUDENT RECORDS */}
      {tab === 'entry' && (
        <div className="space-y-5">
          {/* Date Picker Bar */}
          <div className="card p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="label-text">Test Date (Saturday)</label>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => shiftWeek(-1)} className="rounded-xl">
                    ← Prev Sat
                  </Button>
                  <input
                    type="date"
                    className="input-field w-auto font-bold"
                    value={testDate}
                    onChange={(e) => setTestDate(e.target.value)}
                  />
                  <Button variant="secondary" size="sm" onClick={() => shiftWeek(1)} className="rounded-xl">
                    Next Sat →
                  </Button>
                </div>
                {!isSaturday && (
                  <p className="text-[11px] font-semibold text-orange-600 mt-1">
                    Heads up: selected date is not a Saturday.
                  </p>
                )}
              </div>

              <div>
                <label className="label-text">Class</label>
                <select className="input-field w-auto" value={className} onChange={(e) => setClassName(e.target.value)}>
                  <option value="ALL">All Classes</option>
                  {classes.map((c) => <option key={c} value={c}>Class {c}</option>)}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-xs font-bold">
              <div className="px-3.5 py-2 rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                {summary.totalStudents} Students
              </div>
              <div className="px-3.5 py-2 rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                {summary.gradedCount} Graded
              </div>
              <div className="px-3.5 py-2 rounded-2xl bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
                {summary.totalPapers} Papers
              </div>
            </div>
          </div>

          <p className="text-xs font-semibold text-slate-500">
            Click any student card to enter their individual marks, max marks, and upload their own test-paper photos.
          </p>

          {loadingSheet ? (
            <LoadingSpinner label="Loading Saturday student records..." />
          ) : rows.length === 0 ? (
            <div className="card"><EmptyState icon={Calendar} title="No active students found" /></div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rows.map(({ student, record }, idx) => {
                const theme = getStudentTheme(idx);
                const hasMarks = record && record.marksObtained !== null && record.marksObtained !== undefined;
                const paperCount = record?.papers?.length || 0;
                return (
                  <button
                    key={student._id}
                    onClick={() => openStudentRecord(student, record)}
                    className={`text-left rounded-3xl border p-5 ${theme.bg} ${theme.border} hover:shadow-md hover:-translate-y-0.5 transition flex flex-col gap-4`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={`p-1 rounded-2xl bg-gradient-to-br ${theme.accent} shrink-0`}>
                        <Avatar name={student.fullName} src={student.photoUrl} size="lg" className="rounded-[14px] ring-0" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display font-extrabold text-base text-slate-900 dark:text-white truncate">
                          {student.fullName}
                        </h3>
                        <p className="text-xs font-semibold text-slate-500 mt-0.5">
                          Class {student.className}{student.section ? `-${student.section}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-white/85 dark:bg-slate-900/75 rounded-2xl p-3 text-center">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Marks</p>
                        <p className="font-display font-extrabold text-base text-slate-900 dark:text-white mt-0.5">
                          {hasMarks ? `${record.marksObtained}/${record.totalMarks}` : 'Not Entered'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Score %</p>
                        <p className={`font-display font-extrabold text-base mt-0.5 ${hasMarks ? 'text-orange-600' : 'text-slate-400'}`}>
                          {hasMarks ? `${record.percentage}%` : '—'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-300">
                        <Camera className="w-3.5 h-3.5 text-blue-500" />
                        {paperCount} Paper Photo{paperCount === 1 ? '' : 's'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-blue-400">
                        <Edit3 className="w-3.5 h-3.5" /> Open Record
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SATURDAY TEST HISTORY */}
      {tab === 'history' && (
        loadingDates ? (
          <LoadingSpinner label="Loading Saturday history..." />
        ) : savedDates.length === 0 ? (
          <div className="card"><EmptyState icon={Calendar} title="No Saturday test history yet" /></div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedDates.map((d, idx) => {
              const theme = getStudentTheme(idx);
              return (
                <button
                  key={d.testDate}
                  onClick={() => {
                    setTestDate(d.testDate);
                    setTab('entry');
                  }}
                  className={`text-left rounded-3xl border p-5 ${theme.bg} ${theme.border} hover:shadow-md hover:-translate-y-0.5 transition flex flex-col gap-3`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${theme.chip}`}>
                      {d.isSaturday ? 'Saturday Test' : 'Test Date'}
                    </span>
                    <Badge color="indigo">{d.paperCount} photo(s)</Badge>
                  </div>
                  <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                    {formatDate(d.testDate)}
                  </h3>
                  <div className="grid grid-cols-2 gap-2 bg-white/85 dark:bg-slate-900/75 rounded-2xl p-3 text-center text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Graded</p>
                      <p className="font-display font-extrabold text-lg text-blue-600">{d.studentsGraded}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400">Average %</p>
                      <p className="font-display font-extrabold text-lg text-emerald-600">{d.avgPercentage}%</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )
      )}

      {/* TAB 3: MONTHLY STUDENT REPORTS + OPTIONAL PHOTO APPENDIX PDF */}
      {tab === 'reports' && (
        <div className="space-y-5">
          <div className="card p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="label-text">Month & Year</label>
                <input
                  type="month"
                  className="input-field w-auto font-bold"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                />
              </div>
              <div>
                <label className="label-text">Class</label>
                <select className="input-field w-auto" value={className} onChange={(e) => setClassName(e.target.value)}>
                  <option value="ALL">All Classes</option>
                  {classes.map((c) => <option key={c} value={c}>Class {c}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePhotos}
                  onChange={(e) => setIncludePhotos(e.target.checked)}
                  className="w-4 h-4 rounded text-violet-600"
                />
                Include paper photos appendix in PDF
              </label>
            </div>

            <Button
              onClick={handleExportAll}
              loading={exportingAll}
              disabled={!monthlyData?.reports?.length}
              className="bg-violet-600 hover:bg-violet-700 rounded-2xl px-5 py-3 shadow-md shadow-violet-500/20"
            >
              <Download className="w-4 h-4" /> Export All Students PDF
            </Button>
          </div>

          {loadingReports ? (
            <LoadingSpinner label="Generating monthly reports..." />
          ) : !monthlyData?.reports?.length ? (
            <div className="card"><EmptyState icon={FileText} title="No student reports for this month" /></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {monthlyData.reports.map((report, idx) => {
                const theme = getStudentTheme(idx);
                const chartRows = report.tests.map((t) => ({
                  date: t.testDate.slice(5),
                  pct: t.taken ? t.percentage : null,
                }));
                return (
                  <div key={report.student._id} className="card p-5 space-y-4">
                    <div className="flex items-center gap-3.5">
                      <div className={`p-1 rounded-2xl bg-gradient-to-br ${theme.accent} shrink-0`}>
                        <Avatar name={report.student.fullName} src={report.student.photoUrl} size="lg" className="rounded-[14px] ring-0" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display font-extrabold text-base text-slate-900 dark:text-white truncate">
                          {report.student.fullName}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Class {report.student.className} • {formatMonth(report.month)}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          <Badge color={perfColor(report.performance)}>{report.performance}</Badge>
                          {report.totalPaperPhotos > 0 && (
                            <Badge color="blue">{report.totalPaperPhotos} paper(s)</Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center text-xs">
                      <div className="rounded-2xl bg-blue-50 dark:bg-blue-950/40 p-2.5">
                        <p className="text-[10px] font-bold uppercase text-blue-600">Total</p>
                        <p className="font-extrabold mt-0.5 truncate">{report.testsTaken ? `${report.totalObtained}/${report.totalMaxMarks}` : '—'}</p>
                      </div>
                      <div className="rounded-2xl bg-violet-50 dark:bg-violet-950/40 p-2.5">
                        <p className="text-[10px] font-bold uppercase text-violet-600">Avg %</p>
                        <p className="font-extrabold mt-0.5">{report.avgPercentage !== null ? `${report.avgPercentage}%` : '—'}</p>
                      </div>
                      <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 p-2.5">
                        <p className="text-[10px] font-bold uppercase text-emerald-600">High</p>
                        <p className="font-extrabold mt-0.5">{report.highestMarks ? report.highestMarks.marksObtained : '—'}</p>
                      </div>
                      <div className="rounded-2xl bg-orange-50 dark:bg-orange-950/40 p-2.5">
                        <p className="text-[10px] font-bold uppercase text-orange-600">Low</p>
                        <p className="font-extrabold mt-0.5">{report.lowestMarks ? report.lowestMarks.marksObtained : '—'}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {report.tests.length === 0 ? (
                        <span className="text-xs text-slate-400">No weekly tests recorded this month</span>
                      ) : (
                        report.tests.map((t) => (
                          <span
                            key={t.testDate}
                            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
                              t.taken
                                ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                                : 'bg-slate-100/70 dark:bg-slate-800/40 border-dashed border-slate-300 text-slate-400'
                            }`}
                          >
                            {t.testDate.slice(5)}: {t.taken ? `${t.marksObtained}/${t.totalMarks} (${t.percentage}%)` : 'Not Taken'}
                          </span>
                        ))
                      )}
                    </div>

                    {chartRows.some((c) => c.pct !== null) && (
                      <div className="h-32">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={chartRows} margin={{ top: 4, right: 6, left: -26, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                            <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b' }} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b' }} />
                            <Tooltip contentStyle={{ borderRadius: 12, fontSize: 11 }} />
                            <Bar dataKey="pct" name="Score %" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" className="flex-1 rounded-2xl" onClick={() => setSelectedReport(report)}>
                        <BarChart2 className="w-4 h-4" /> View Report
                      </Button>
                      <Button size="sm" className="flex-1 bg-blue-600 hover:bg-blue-700 rounded-2xl" onClick={() => handleExportSingle(report)}>
                        <Download className="w-4 h-4" /> PDF
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* INDIVIDUAL STUDENT SATURDAY RECORD MODAL */}
      <Modal
        open={Boolean(activeStudent)}
        onClose={() => setActiveStudent(null)}
        title={activeStudent?.fullName || 'Student Test Record'}
        subtitle={activeStudent ? `Class ${activeStudent.className} • ${formatDate(testDate)} • Private to this student only` : ''}
        size="lg"
      >
        {activeStudent && (
          <div className="space-y-6">
            <form onSubmit={handleSaveStudentRecord} className="space-y-4">
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
                <Avatar name={activeStudent.fullName} src={activeStudent.photoUrl} size="lg" />
                <div className="flex-1 min-w-0">
                  <p className="font-display font-extrabold text-base truncate">{activeStudent.fullName}</p>
                  <p className="text-xs text-slate-500">{activeStudent.admissionNumber} • Class {activeStudent.className}</p>
                </div>
                {livePct !== null && (
                  <div className="px-4 py-2 rounded-2xl bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 font-display text-lg font-extrabold">
                    {livePct}%
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Marks Obtained</label>
                  <input
                    type="number"
                    min="0"
                    max={Number(activeMax) || 1000}
                    step="0.5"
                    placeholder="Leave blank if not taken"
                    className="input-field font-display text-lg font-extrabold text-center"
                    value={activeMarks}
                    onChange={(e) => setActiveMarks(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label-text">Maximum Marks *</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    className="input-field font-display text-lg font-extrabold text-center"
                    value={activeMax}
                    onChange={(e) => setActiveMax(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeleteRecordTarget(activeStudent)}
                  className="text-rose-600 hover:bg-rose-50 rounded-xl"
                >
                  <Trash2 className="w-4 h-4" /> Delete Record
                </Button>
                <Button type="submit" loading={savingStudent} className="bg-orange-500 hover:bg-orange-600 rounded-2xl px-6">
                  <Save className="w-4 h-4" /> Save Marks
                </Button>
              </div>
            </form>

            {/* Student's Own Test Paper Photos */}
            <div className="pt-5 border-t border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-sm flex items-center gap-2">
                    <Camera className="w-4 h-4 text-blue-500" />
                    {activeStudent.fullName}&apos;s Test Paper Photos ({activePapers.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Stored exclusively on this student&apos;s {formatDate(testDate)} record
                  </p>
                </div>
                <div>
                  <input ref={paperUploadRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={handleUploadPapers} />
                  <input ref={paperReplaceRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleReplacePaper} />
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={uploadingPhoto}
                    onClick={() => paperUploadRef.current?.click()}
                    className="rounded-2xl bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                  >
                    <ImagePlus className="w-4 h-4" /> Upload Photos
                  </Button>
                </div>
              </div>

              {activePapers.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 py-6 text-center text-xs text-slate-400">
                  No paper photos uploaded for {activeStudent.fullName} on this date yet.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {activePapers.map((p) => (
                    <div key={p._id} className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 aspect-[3/4]">
                      <img
                        src={p.url}
                        alt={p.originalName}
                        onClick={() => setPreviewUrl(p.url)}
                        className="w-full h-full object-cover cursor-pointer"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-1.5 flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewUrl(p.url)}
                          className="p-1.5 rounded-lg bg-white/90 text-slate-800"
                          title="Preview"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplacePhotoId(p._id);
                            paperReplaceRef.current?.click();
                          }}
                          className="p-1.5 rounded-lg bg-blue-500 text-white"
                          title="Replace"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletePhotoTarget(p)}
                          className="p-1.5 rounded-lg bg-rose-500 text-white"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Individual Monthly Report Preview Modal */}
      <Modal
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title={`RISHI CLASSES • ${selectedReport?.student?.fullName || ''}`}
        subtitle={selectedReport ? `Class ${selectedReport.student.className} • ${formatMonth(selectedReport.month)}` : ''}
        size="md"
      >
        {selectedReport && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Avatar name={selectedReport.student.fullName} src={selectedReport.student.photoUrl} size="lg" />
                <div>
                  <p className="font-bold">{selectedReport.student.fullName}</p>
                  <p className="text-xs text-slate-500">{selectedReport.performance}</p>
                </div>
              </div>
              <Button size="sm" onClick={() => handleExportSingle(selectedReport)} className="bg-blue-600 rounded-2xl">
                <Download className="w-4 h-4" /> PDF
              </Button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
              {selectedReport.tests.map((t, i) => (
                <div key={t.testDate} className="px-4 py-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold flex items-center gap-1.5">
                      {t.taken && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                      Week {i + 1} • {formatDate(t.testDate)}
                    </span>
                    <span className={t.taken ? 'font-extrabold text-violet-600' : 'text-slate-400 italic'}>
                      {t.taken ? `${t.marksObtained}/${t.totalMarks} (${t.percentage}%)` : 'Not Taken'}
                    </span>
                  </div>
                  {t.papers?.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pt-1">
                      {t.papers.map((p) => (
                        <img
                          key={p._id}
                          src={p.url}
                          alt={p.originalName}
                          onClick={() => setPreviewUrl(p.url)}
                          className="w-12 h-16 rounded-lg object-cover border border-slate-200 cursor-pointer shrink-0"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Lightbox Photo Preview */}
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

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={Boolean(deletePhotoTarget)}
        onClose={() => setDeletePhotoTarget(null)}
        onConfirm={confirmDeletePaper}
        loading={deleting}
        title="Delete Test Paper Photo"
        confirmLabel="Delete Photo"
        message={`Permanently delete this paper photo from ${activeStudent?.fullName}'s ${formatDate(testDate)} test record?`}
      />

      <ConfirmDialog
        open={Boolean(deleteRecordTarget)}
        onClose={() => setDeleteRecordTarget(null)}
        onConfirm={confirmDeleteRecord}
        loading={deleting}
        title="Delete Student Test Record"
        confirmLabel="Delete Record"
        message={`Delete ${deleteRecordTarget?.fullName}'s marks and uploaded paper photos for ${formatDate(testDate)}?`}
      />
    </div>
  );
}
