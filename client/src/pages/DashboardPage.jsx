import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserX,
  IndianRupee,
  Plus,
  CalendarCheck,
  Award,
  ArrowRight,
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
import { dashboardApi } from '../api/index.js';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatCurrency, formatDate } from '../utils/format.js';
import { Avatar, SkeletonCard } from '../components/ui/index.jsx';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    dashboardApi
      .summary()
      .then(setData)
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-44 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  const k = data?.kpis || {};
  const kpiCards = [
    {
      label: 'Total Students',
      value: k.totalActiveStudents ?? 0,
      sub: 'Active students',
      icon: Users,
      gradient: 'from-blue-500 to-sky-500',
      shadow: 'shadow-blue-500/20',
      to: '/students',
    },
    {
      label: 'Present Today',
      value: k.presentToday ?? 0,
      sub: k.markedToday ? `of ${k.markedToday} marked` : 'Not marked yet',
      icon: UserCheck,
      gradient: 'from-emerald-500 to-teal-500',
      shadow: 'shadow-emerald-500/20',
      to: '/attendance',
    },
    {
      label: 'Absent Today',
      value: k.absentToday ?? 0,
      sub: k.absentToday ? 'Tap to view list' : 'Zero absents',
      icon: UserX,
      gradient: 'from-orange-500 to-amber-500',
      shadow: 'shadow-orange-500/20',
      to: '/attendance',
    },
    {
      label: 'Pending Fees',
      value: formatCurrency(k.pendingFeesThisMonth ?? 0),
      sub: `${k.pendingStudentsCount ?? 0} students pending`,
      icon: IndianRupee,
      gradient: 'from-violet-500 to-purple-600',
      shadow: 'shadow-violet-500/20',
      to: '/fees',
    },
  ];

  const quickActions = [
    { label: 'Add Student', icon: Plus, color: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800', to: '/students?add=1' },
    { label: 'Mark Attendance', icon: CalendarCheck, color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800', to: '/attendance' },
    { label: 'Add Test Result', icon: Award, color: 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800', to: '/tests?new=1' },
    { label: 'Collect Fee', icon: IndianRupee, color: 'bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800', to: '/fees' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Welcome back!
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Rishi Classes overview for {formatDate(data?.today)}
        </p>
      </div>

      {/* ONLY 4 Colorful KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map(({ label, value, sub, icon: Icon, gradient, shadow, to }) => (
          <button
            key={label}
            onClick={() => navigate(to)}
            className={`text-left rounded-3xl p-5 text-white bg-gradient-to-br ${gradient} shadow-lg ${shadow} hover:scale-[1.015] active:scale-[0.99] transition`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-white/85">{label}</p>
                <p className="font-display text-2xl sm:text-3xl font-extrabold mt-2 truncate">{value}</p>
                <p className="text-xs text-white/80 mt-1">{sub}</p>
              </div>
              <div className="p-2.5 rounded-2xl bg-white/20 shrink-0">
                <Icon className="w-5 h-5" />
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {quickActions.map(({ label, icon: Icon, color, to }) => (
          <button
            key={label}
            onClick={() => navigate(to)}
            className={`flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-3.5 text-sm font-bold transition ${color}`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Compact Student Attendance Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Attendance Overview
              </h2>
              <p className="text-xs text-slate-500">Last 7 days present vs absent</p>
            </div>
            <button
              onClick={() => navigate('/attendance')}
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700"
            >
              Open Attendance <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.attendanceTrend || []} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="Present" fill="#10b981" radius={[8, 8, 0, 0]} />
                <Bar dataKey="Absent" fill="#f97316" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 flex flex-col">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white mb-1">
            Absent Today
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            {data?.absentListToday?.length
              ? `${data.absentListToday.length} student(s) marked absent`
              : 'All marked students are present!'}
          </p>
          {data?.absentListToday?.length ? (
            <div className="space-y-2.5 flex-1">
              {data.absentListToday.map((s) => (
                <button
                  key={s._id}
                  onClick={() => navigate(`/students/${s._id}`)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-orange-50/80 dark:bg-orange-950/35 border border-orange-200/70 dark:border-orange-900/50 text-left hover:bg-orange-100/70 transition"
                >
                  <Avatar name={s.fullName} src={s.photoUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{s.fullName}</p>
                    <p className="text-xs text-slate-500">Class {s.className} • {s.parentPhone}</p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 p-6 text-center">
              <UserCheck className="w-8 h-8 text-emerald-500 mb-2" />
              <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">Everyone is here!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
