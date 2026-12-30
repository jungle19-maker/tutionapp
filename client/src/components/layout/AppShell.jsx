import { NavLink, Outlet } from 'react-router-dom';
import Sidebar, { NAV_ITEMS } from './Sidebar.jsx';
import Topbar from './Topbar.jsx';

export default function AppShell() {
  return (
    <div className="min-h-screen bg-[#f4f7ff] dark:bg-slate-950 overflow-x-hidden">
      <Sidebar />
      <div className="lg:pl-60 flex flex-col min-h-screen print-full">
        <Topbar />
        <main className="flex-1 p-4 sm:p-6 lg:p-7 pb-24 lg:pb-8 max-w-[1320px] w-full mx-auto print-full">
          <Outlet />
        </main>
      </div>

      {/* Simple Mobile Bottom Navigation (5 sections) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-1 py-1.5 grid grid-cols-5 no-print">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1.5 rounded-2xl text-[10px] font-bold transition ${
                isActive
                  ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60'
                  : 'text-slate-500 dark:text-slate-400'
              }`
            }
          >
            <Icon className="w-5 h-5 mb-0.5" />
            <span className="truncate max-w-full px-1">
              {label === 'Weekly Tests' ? 'Tests' : label}
            </span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
