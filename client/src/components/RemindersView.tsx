import { useState } from 'react';
import { Bell, BellRing, Check, Clock, Mail, MessageSquare, Smartphone, Sparkles } from 'lucide-react';
import type { Appointment, Reminder, UserSummary } from '../types';

interface RemindersViewProps {
  currentUser: UserSummary;
  reminders: Reminder[];
  appointments: Appointment[];
  onTriggerReminder: (appointmentId?: string, channel?: 'push' | 'sms' | 'email') => Promise<void>;
  onUpdateReminderStatus: (id: string, status: Reminder['status']) => Promise<void>;
}

const CHANNEL_ICON = {
  email: Mail,
  sms: MessageSquare,
  push: Smartphone,
};

export function RemindersView({
  currentUser,
  reminders,
  appointments,
  onTriggerReminder,
  onUpdateReminderStatus,
}: RemindersViewProps) {
  const [filter, setFilter] = useState<'all' | 'unread' | 'snoozed'>('all');
  const [demoApptId, setDemoApptId] = useState<string>('');
  const [demoChannel, setDemoChannel] = useState<'push' | 'sms' | 'email'>('push');
  const [sending, setSending] = useState(false);

  const upcomingAppts = appointments.filter((a) => a.status === 'confirmed' || a.status === 'pending');

  const filteredReminders = reminders.filter((r) => {
    if (filter === 'unread') return r.status !== 'read';
    if (filter === 'snoozed') return r.status === 'snoozed';
    return true;
  });

  async function handleFireDemo() {
    setSending(true);
    try {
      await onTriggerReminder(demoApptId || upcomingAppts[0]?.id, demoChannel);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Live Reminder Simulator */}
      <section className="rounded-3xl border border-teal-200 bg-gradient-to-br from-white to-teal-50/60 p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-xl space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-800">
              <Sparkles className="h-3.5 w-3.5" /> Interactive Reminder Engine
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Appointment Reminders &amp; Alerts
            </h1>
            <p className="text-sm text-slate-600">
              Automatic reminders are scheduled at 24h (Email), 2h (SMS), and 15m (Push) before each visit. Test a live dispatch right now:
            </p>
          </div>

          <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
            <select
              value={demoApptId || upcomingAppts[0]?.id || ''}
              onChange={(e) => setDemoApptId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:border-teal-500 focus:outline-none"
            >
              {upcomingAppts.length === 0 ? (
                <option value="">No upcoming visits</option>
              ) : (
                upcomingAppts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.date} {a.start_time} — {currentUser.role === 'patient' ? a.doctor_name : a.patient_name}
                  </option>
                ))
              )}
            </select>

            <select
              value={demoChannel}
              onChange={(e) => setDemoChannel(e.target.value as 'push' | 'sms' | 'email')}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:border-teal-500 focus:outline-none"
            >
              <option value="push">Push Alert</option>
              <option value="sms">SMS Alert</option>
              <option value="email">Email Digest</option>
            </select>

            <button
              type="button"
              disabled={sending || upcomingAppts.length === 0}
              onClick={handleFireDemo}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
            >
              <BellRing className="h-3.5 w-3.5" />
              {sending ? 'Dispatching...' : 'Trigger Live Reminder'}
            </button>
          </div>
        </div>
      </section>

      {/* Reminder Feed */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-teal-600" />
            <h2 className="text-lg font-bold text-slate-900">Reminder Timeline</h2>
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1">
            {(['all', 'unread', 'snoozed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition cursor-pointer ${
                  filter === tab ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredReminders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 py-12 text-center text-sm text-slate-500">
            No reminders matching this filter.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredReminders.map((rem) => {
              const Icon = CHANNEL_ICON[rem.channel] || Bell;
              const isRead = rem.status === 'read';
              return (
                <div
                  key={rem.id}
                  className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 transition sm:flex-row sm:items-center ${
                    isRead
                      ? 'border-slate-100 bg-slate-50/50 opacity-75'
                      : 'border-teal-200 bg-teal-50/30'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        isRead ? 'bg-slate-200 text-slate-600' : 'bg-teal-600 text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{rem.title}</h3>
                        <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-teal-700 ring-1 ring-teal-200">
                          {rem.channel} • {rem.offset_label}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600">
                          {rem.status}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600">{rem.message}</p>
                      <p className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" /> Scheduled for {rem.scheduled_for.slice(0, 16).replace('T', ' ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {rem.status !== 'snoozed' && rem.status !== 'read' && (
                      <button
                        type="button"
                        onClick={() => onUpdateReminderStatus(rem.id, 'snoozed')}
                        className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Snooze 15m
                      </button>
                    )}
                    {rem.status !== 'read' && (
                      <button
                        type="button"
                        onClick={() => onUpdateReminderStatus(rem.id, 'read')}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" /> Mark Read
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
