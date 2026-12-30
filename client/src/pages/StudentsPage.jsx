import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, Phone, School, Users } from 'lucide-react';
import { studentsApi } from '../api/index.js';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatCurrency } from '../utils/format.js';
import { getStudentTheme } from '../utils/palette.js';
import { Avatar, Button, EmptyState, LoadingSpinner } from '../components/ui/index.jsx';
import StudentFormModal from '../components/students/StudentFormModal.jsx';

export default function StudentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [className, setClassName] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, metaRes] = await Promise.all([
        studentsApi.list({ search, className, status: 'all' }),
        studentsApi.meta(),
      ]);
      setStudents(listRes.students);
      setClasses(metaRes.classes || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, className]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
    if (searchParams.get('add') === '1') {
      setModalOpen(true);
      searchParams.delete('add');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Students
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {students.length} student(s) • Click any card to view full profile
          </p>
        </div>
        <Button
          onClick={() => setModalOpen(true)}
          className="bg-violet-600 hover:bg-violet-700 rounded-2xl px-5 py-3 shadow-md shadow-violet-500/20"
        >
          <Plus className="w-4 h-4" /> Add Student
        </Button>
      </div>

      {/* Simple Search & Class Filter */}
      <div className="card p-3.5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name or admission no..."
            className="input-field pl-10"
          />
        </div>
        <select
          className="input-field sm:w-44"
          value={className}
          onChange={(e) => setClassName(e.target.value)}
        >
          <option value="ALL">All Classes</option>
          {classes.map((c) => (
            <option key={c} value={c}>Class {c}</option>
          ))}
        </select>
      </div>

      {/* Colorful Rounded Student Profile Cards */}
      {loading ? (
        <LoadingSpinner label="Loading students..." />
      ) : students.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Users}
            title="No students found"
            description="Add your first student or clear the search filter."
            action={
              <Button onClick={() => setModalOpen(true)} className="bg-violet-600 hover:bg-violet-700 rounded-2xl">
                <Plus className="w-4 h-4" /> Add Student
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {students.map((s, idx) => {
            const theme = getStudentTheme(idx);
            return (
              <button
                key={s._id}
                onClick={() => navigate(`/students/${s._id}`)}
                className={`text-left rounded-3xl border p-5 ${theme.bg} ${theme.border} hover:shadow-md hover:-translate-y-0.5 transition flex flex-col gap-4`}
              >
                <div className="flex items-center gap-4">
                  <div className={`p-1 rounded-2xl bg-gradient-to-br ${theme.accent} shrink-0`}>
                    <Avatar name={s.fullName} src={s.photoUrl} size="lg" className="rounded-[14px] ring-0" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display font-extrabold text-base text-slate-900 dark:text-white truncate">
                      {s.fullName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${theme.chip}`}>
                        Class {s.className}{s.section ? `-${s.section}` : ''}
                      </span>
                      {!s.isActive && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                          Inactive
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-black/5 dark:border-white/5">
                  <p className="flex items-center gap-2 truncate">
                    <School className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    <span className="truncate">{s.schoolName}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    <span className="font-semibold">{s.parentPhone}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-black/5 dark:border-white/5 text-xs">
                  <span className="font-medium text-slate-500">Monthly Fee</span>
                  <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                    {formatCurrency(s.monthlyFee)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <StudentFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        student={null}
        onSaved={loadData}
      />
    </div>
  );
}
