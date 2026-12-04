import { useState } from 'react';
import {
  Bell,
  CalendarDays,
  ChevronDown,
  LayoutDashboard,
  PlusCircle,
  Stethoscope,
  UserCircle2,
  UserPlus,
} from 'lucide-react';
import type { Reminder, UserSummary } from '../types';
import { Avatar } from './Avatar';

export type NavTab = 'dashboard' | 'book' | 'calendar' | 'reminders' | 'profile';

interface NavbarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  currentUser: UserSummary;
  users: UserSummary[];
  onSwitchUser: (user: UserSummary) => void;
  onOpenRegister: () => void;
  reminders: Reminder[];
  onTriggerTestReminder: () => void;
  onMarkReminderRead: (id: string) => void;
}

export function Navbar({
  activeTab,
  setActiveTab,
  currentUser,
  users,
  onSwitchUser,
  onOpenRegister,
  reminders,
  onTriggerTestReminder,
  onMarkReminderRead,
}: NavbarProps) {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showBellMenu, setShowBellMenu] = useState(false);

  const unreadReminders = reminders.filter((r) => r.status !== 'read');

  const navItems: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'book',
      label: currentUser.role === 'patient' ? 'Book Visit' : 'Doctors',
      icon: currentUser.role === 'patient' ? PlusCircle : Stethoscope,
    },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'reminders', label: 'Reminders', icon: Bell },
    { id: 'profile', label: 'Profile', icon: UserCircle2 },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-teal-900/10 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="flex items-center gap-2.5 text-left group cursor-pointer"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-sm shadow-teal-900/20 transition-transform group-hover:scale-105">
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="2.2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">CareSync</span>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700 ring-1 ring-teal-600/20">
                {currentUser.role}
              </span>
            </div>
            <p className="hidden text-xs text-slate-500 sm:block">Smart Care &amp; Calendar Sync</p>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 rounded-2xl bg-slate-100/80 p-1 lg:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.id === 'reminders' && unreadReminders.length > 0 && (
                  <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadReminders.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right actions: Bell + Demo Role Switcher */}
        <div className="flex items-center gap-2.5">
          {/* Reminder Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowBellMenu((v) => !v);
                setShowUserMenu(false);
              }}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-teal-300 hover:text-teal-700 cursor-pointer"
              aria-label="Open reminders"
            >
              <Bell className="h-4 w-4" />
              {unreadReminders.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                  {unreadReminders.length}
                </span>
              )}
            </button>

            {showBellMenu && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/10">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-sm font-bold text-slate-900">Notifications</span>
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerTestReminder();
                      setShowBellMenu(false);
                    }}
                    className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-100 cursor-pointer"
                  >
                    + Test Alert
                  </button>
                </div>
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {reminders.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">No reminders yet.</p>
                  ) : (
                    reminders.slice(0, 5).map((r) => (
                      <div
                        key={r.id}
                        className={`rounded-xl border p-2.5 text-xs transition ${
                          r.status === 'read'
                            ? 'border-slate-100 bg-slate-50/70 text-slate-500'
                            : 'border-teal-100 bg-teal-50/50 text-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold">{r.title}</span>
                          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-teal-700 ring-1 ring-teal-200">
                            {r.channel}
                          </span>
                        </div>
                        <p className="mt-1 leading-relaxed">{r.message}</p>
                        {r.status !== 'read' && (
                          <button
                            type="button"
                            onClick={() => onMarkReminderRead(r.id)}
                            className="mt-1.5 font-semibold text-teal-700 hover:underline cursor-pointer"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowBellMenu(false);
                    setActiveTab('reminders');
                  }}
                  className="mt-2 w-full rounded-xl bg-slate-100 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Open Reminder Center
                </button>
              </div>
            )}
          </div>

          {/* Account Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowUserMenu((v) => !v);
                setShowBellMenu(false);
              }}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-2.5 transition hover:border-teal-300 cursor-pointer"
            >
              <Avatar name={currentUser.name} color={currentUser.avatar_color} size="sm" />
              <div className="hidden text-left sm:block">
                <p className="text-xs font-bold leading-tight text-slate-900">{currentUser.name}</p>
                <p className="text-[11px] capitalize text-slate-500">
                  {currentUser.role === 'doctor' ? currentUser.specialty || 'Doctor' : 'Patient Portal'}
                </p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/10">
                <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Switch Demo Account
                </div>
                <div className="max-h-72 space-y-1 overflow-y-auto">
                  {users.map((u) => {
                    const selected = u.id === currentUser.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          onSwitchUser(u);
                          setShowUserMenu(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                          selected ? 'bg-teal-50 text-teal-900' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <Avatar name={u.name} color={u.avatar_color} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold">{u.name}</p>
                          <p className="truncate text-[11px] text-slate-500 capitalize">
                            {u.role} {u.specialty ? `• ${u.specialty}` : ''}
                          </p>
                        </div>
                        {selected && <span className="h-2 w-2 rounded-full bg-teal-600" />}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserMenu(false);
                      onOpenRegister();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Create New Account
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Nav */}
      <div className="flex items-center justify-around border-t border-slate-100 px-2 py-1.5 lg:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                active ? 'text-teal-700 bg-teal-50' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
