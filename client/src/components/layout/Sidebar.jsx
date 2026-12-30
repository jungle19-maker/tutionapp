import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Award,
  IndianRupee,
  GraduationCap,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, activeBg: 'bg-blue-500 text-white shadow-blue-500/25' },
  { to: '/students', label: 'Students', icon: Users, activeBg: 'bg-violet-500 text-white shadow-violet-500/25' },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck, activeBg: 'bg-emerald-500 text-white shadow-emerald-500/25' },
  { to: '/tests', label: 'Weekly Tests', icon: Award, activeBg: 'bg-orange-500 text-white shadow-orange-500/25' },
  { to: '/fees', label: 'Fees', icon: IndianRupee, activeBg: 'bg-indigo-600 text-white shadow-indigo-500/25' },
];

export default function Sidebar() {
  const { admin, logout } = useAuth();

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 lg:left-0 z-30 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 no-print">
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-100 dark:border-slate-800">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 via-violet-500 to-purple-600 text-white flex items-center justify-center shadow-sm">
          <GraduationCap className="w-5 h-5" />
        </div>
        <div>
          <p className="font-display font-extrabold text-base leading-none text-slate-900 dark:text-white">
            Rishi Classes
          </p>
          <p className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 mt-1">
            Tuition Manager
          </p>
        </div>
      </div>

      {/* 5 Main Sections */}
      <nav className="flex-1 px-3 py-5 space-y-2">
        {NAV_ITEMS.map(({ to, label, icon: Icon, activeBg }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition ${
                isActive
                  ? `${activeBg} shadow-md`
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`
            }
          >
            <Icon className="w-5 h-5 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Compact Footer */}
      <div className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
        <div className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
          <p className="text-xs font-bold text-slate-800 dark:text-white truncate">{admin?.name || 'Admin'}</p>
          <p className="text-[11px] text-slate-500 truncate">{admin?.email}</p>
        </div>
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
