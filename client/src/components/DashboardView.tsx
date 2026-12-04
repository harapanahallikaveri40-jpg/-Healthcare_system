import { useState } from 'react';
import {
  BellRing,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  MapPin,
  RefreshCw,
  Video,
  XCircle,
} from 'lucide-react';
import type { Appointment, Reminder, TimeSlot, UserSummary } from '../types';
import { api } from '../api';
import { Avatar } from './Avatar';
import type { NavTab } from './Navbar';

interface DashboardViewProps {
  currentUser: UserSummary;
  appointments: Appointment[];
  reminders: Reminder[];
  onNavigate: (tab: NavTab) => void;
  onUpdateStatus: (
    id: string,
    payload: { status?: Appointment['status']; date?: string; startTime?: string; doctor_notes?: string }
  ) => Promise<void>;
  onTriggerTestReminder: (appointmentId?: string) => Promise<void>;
}

const STATUS_BADGES: Record<Appointment['status'], string> = {
  confirmed: 'bg-teal-50 text-teal-700 ring-teal-600/20',
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  cancelled: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

export function DashboardView({
  currentUser,
  appointments,
  reminders,
  onNavigate,
  onUpdateStatus,
  onTriggerTestReminder,
}: DashboardViewProps) {
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState<TimeSlot[]>([]);
  const [selectedNewSlot, setSelectedNewSlot] = useState('');
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [notesTarget, setNotesTarget] = useState<Appointment | null>(null);
  const [notesText, setNotesText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const upcoming = appointments.filter((a) => a.status === 'confirmed' || a.status === 'pending');
  const completed = appointments.filter((a) => a.status === 'completed');
  const nextAppt = upcoming[0];
  const syncedCount = appointments.filter((a) => a.calendar_synced && a.status !== 'cancelled').length;
  const activeReminders = reminders.filter((r) => r.status !== 'read').length;

  async function openReschedule(appt: Appointment) {
    setRescheduleTarget(appt);
    setRescheduleDate(appt.date);
    setSelectedNewSlot('');
    setSlotsLoading(true);
    try {
      const res = await api.getDoctorSlots(appt.doctor_id, appt.date);
      setRescheduleSlots(res.slots);
    } finally {
      setSlotsLoading(false);
    }
  }

  async function handleRescheduleDateChange(newDate: string) {
    if (!rescheduleTarget) return;
    setRescheduleDate(newDate);
    setSelectedNewSlot('');
    setSlotsLoading(true);
    try {
      const res = await api.getDoctorSlots(rescheduleTarget.doctor_id, newDate);
      setRescheduleSlots(res.slots);
    } finally {
      setSlotsLoading(false);
    }
  }

  async function submitReschedule() {
    if (!rescheduleTarget || !rescheduleDate || !selectedNewSlot) return;
    setBusyId(rescheduleTarget.id);
    try {
      await onUpdateStatus(rescheduleTarget.id, {
        date: rescheduleDate,
        startTime: selectedNewSlot,
        status: 'confirmed',
      });
      setRescheduleTarget(null);
    } finally {
      setBusyId(null);
    }
  }

  async function submitCompleteWithNotes() {
    if (!notesTarget) return;
    setBusyId(notesTarget.id);
    try {
      await onUpdateStatus(notesTarget.id, { status: 'completed', doctor_notes: notesText });
      setNotesTarget(null);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-800 p-6 text-white shadow-lg shadow-teal-950/10 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-emerald-400/20 blur-2xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-300 animate-pulse" />
              {currentUser.role === 'patient'
                ? 'Patient Care & Calendar Portal'
                : `${currentUser.specialty || 'Clinician'} Practice Workspace`}
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Welcome back, {currentUser.name}
            </h1>
            <p className="text-sm leading-relaxed text-teal-100 sm:text-base">
              {currentUser.role === 'patient'
                ? 'Schedule specialist consultations, sync visits directly to Google or Apple Calendar, and stay ahead with smart multi-channel reminders.'
                : 'Manage incoming patient requests, update clinical consultation notes, and keep your weekly clinic calendar synchronized.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate(currentUser.role === 'patient' ? 'book' : 'calendar')}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-teal-800 shadow-sm transition hover:bg-teal-50 cursor-pointer"
              >
                <CalendarPlus className="h-4 w-4" />
                {currentUser.role === 'patient' ? 'Book New Appointment' : 'Open Clinic Calendar'}
              </button>
              <button
                type="button"
                onClick={() => onTriggerTestReminder(nextAppt?.id)}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 cursor-pointer"
              >
                <BellRing className="h-4 w-4" />
                Send Live Reminder
              </button>
            </div>
          </div>

          {/* Next Appointment Highlight Card */}
          {nextAppt ? (
            <div className="w-full max-w-sm rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-xs font-semibold text-teal-100">
                <span>NEXT UPCOMING VISIT</span>
                <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11px] uppercase text-emerald-100">
                  {nextAppt.status}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Avatar
                  name={currentUser.role === 'patient' ? nextAppt.doctor_name : nextAppt.patient_name}
                  color={currentUser.role === 'patient' ? nextAppt.doctor_color : nextAppt.patient_color}
                />
                <div className="min-w-0">
                  <p className="truncate font-bold text-white">
                    {currentUser.role === 'patient' ? nextAppt.doctor_name : nextAppt.patient_name}
                  </p>
                  <p className="truncate text-xs text-teal-100">{nextAppt.reason}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3 text-xs text-teal-50">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Clock className="h-3.5 w-3.5" />
                  {nextAppt.date} • {nextAppt.start_time}
                </span>
                <a
                  href={nextAppt.calendar_links.ics}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1 font-semibold hover:bg-white/30"
                >
                  <Download className="h-3 w-3" /> .ICS
                </a>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-sm rounded-2xl border border-white/20 bg-white/10 p-5 text-center backdrop-blur-md">
              <p className="text-sm font-semibold text-white">No upcoming appointments</p>
              <p className="mt-1 text-xs text-teal-100">Your schedule is completely clear.</p>
            </div>
          )}
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Upcoming Visits</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{upcoming.length}</p>
          <p className="mt-1 text-xs text-teal-600 font-medium">
            {upcoming.filter((a) => a.status === 'pending').length} pending confirmation
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Calendar Synced</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{syncedCount}</p>
          <p className="mt-1 text-xs text-slate-500">Exported to Google / ICS</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Active Reminders</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{activeReminders}</p>
          <p className="mt-1 text-xs text-slate-500">24h, 2h &amp; 15m alerts armed</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Completed Care</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{completed.length}</p>
          <p className="mt-1 text-xs text-emerald-600 font-medium">Clinical notes archived</p>
        </div>
      </section>

      {/* Upcoming Appointments */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Upcoming Schedule</h2>
            <p className="text-xs text-slate-500">
              Manage visits, export to external calendars, or reschedule seamlessly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <CalendarCheck2 className="h-4 w-4 text-teal-600" />
            Full Calendar View
          </button>
        </div>

        {upcoming.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center">
            <p className="text-sm font-semibold text-slate-700">No upcoming appointments scheduled.</p>
            {currentUser.role === 'patient' && (
              <button
                type="button"
                onClick={() => onNavigate('book')}
                className="mt-3 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                Find a Specialist
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {upcoming.map((appt) => {
              const counterpartName = currentUser.role === 'patient' ? appt.doctor_name : appt.patient_name;
              const counterpartColor = currentUser.role === 'patient' ? appt.doctor_color : appt.patient_color;
              const isBusy = busyId === appt.id;

              return (
                <div
                  key={appt.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-slate-50/40 p-4 transition hover:border-teal-200 hover:bg-white lg:flex-row lg:items-center"
                >
                  <div className="flex items-start gap-3.5">
                    <Avatar name={counterpartName} color={counterpartColor} />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{counterpartName}</h3>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {appt.specialty}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ring-1 ${STATUS_BADGES[appt.status]}`}
                        >
                          {appt.status}
                        </span>
                      </div>

                      <p className="text-sm font-medium text-slate-700">{appt.reason}</p>
                      {appt.symptoms && (
                        <p className="text-xs text-slate-500">Notes: {appt.symptoms}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                          <Clock className="h-3.5 w-3.5" />
                          {appt.date} • {appt.start_time}–{appt.end_time}
                        </span>
                        {appt.mode === 'telehealth' ? (
                          <span className="inline-flex items-center gap-1 text-sky-700 font-medium">
                            <Video className="h-3.5 w-3.5" /> Video Telehealth
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-600">
                            <MapPin className="h-3.5 w-3.5" /> {appt.clinic_name}
                          </span>
                        )}
                        {currentUser.role === 'doctor' && appt.patient_blood_group && (
                          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                            Blood: {appt.patient_blood_group}
                            {appt.patient_allergies ? ` • Allergies: ${appt.patient_allergies}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Calendar Export Pills */}
                    <a
                      href={appt.calendar_links.google}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-700"
                    >
                      <ExternalLink className="h-3 w-3" /> Google Cal
                    </a>
                    <a
                      href={appt.calendar_links.ics}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-700"
                    >
                      <Download className="h-3 w-3" /> .ICS
                    </a>

                    {currentUser.role === 'doctor' && appt.status === 'pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onUpdateStatus(appt.id, { status: 'confirmed' })}
                        className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Confirm
                      </button>
                    )}

                    {currentUser.role === 'doctor' && appt.status === 'confirmed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setNotesTarget(appt);
                          setNotesText(appt.doctor_notes || '');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" /> Complete Visit
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openReschedule(appt)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" /> Reschedule
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onUpdateStatus(appt.id, { status: 'cancelled' })}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      <XCircle className="h-3 w-3" /> Cancel
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Past / Completed History */}
      {completed.length > 0 && (
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="mb-4 text-lg font-bold text-slate-900">Recent Visit Summaries</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {completed.map((appt) => (
              <div key={appt.id} className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar
                      name={currentUser.role === 'patient' ? appt.doctor_name : appt.patient_name}
                      color={currentUser.role === 'patient' ? appt.doctor_color : appt.patient_color}
                      size="sm"
                    />
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {currentUser.role === 'patient' ? appt.doctor_name : appt.patient_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {appt.date} • {appt.specialty}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-600/20">
                    Completed
                  </span>
                </div>
                <p className="mt-2.5 text-xs font-semibold text-slate-700">{appt.reason}</p>
                {appt.doctor_notes && (
                  <div className="mt-2 rounded-xl border border-emerald-100 bg-white p-3 text-xs text-slate-600">
                    <span className="font-bold text-emerald-800">Clinician Summary: </span>
                    {appt.doctor_notes}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">Reschedule Appointment</h3>
            <p className="mt-1 text-xs text-slate-500">
              {rescheduleTarget.doctor_name} • {rescheduleTarget.reason}
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">New Date</label>
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => handleRescheduleDateChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">Available Time Slots</label>
                {slotsLoading ? (
                  <p className="text-xs text-slate-500">Loading open slots...</p>
                ) : rescheduleSlots.filter((s) => s.available).length === 0 ? (
                  <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
                    No open slots on this date. Please try another day.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                    {rescheduleSlots
                      .filter((s) => s.available)
                      .map((slot) => (
                        <button
                          key={slot.startTime}
                          type="button"
                          onClick={() => setSelectedNewSlot(slot.startTime)}
                          className={`rounded-xl border py-2 text-xs font-bold transition cursor-pointer ${
                            selectedNewSlot === slot.startTime
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                          }`}
                        >
                          {slot.startTime}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedNewSlot || busyId === rescheduleTarget.id}
                onClick={submitReschedule}
                className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                Confirm New Time
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Doctor Complete Visit Modal */}
      {notesTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">Complete Visit &amp; Clinical Notes</h3>
            <p className="mt-1 text-xs text-slate-500">
              Patient: {notesTarget.patient_name} • {notesTarget.reason}
            </p>
            <textarea
              rows={4}
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder="Enter diagnosis, follow-up instructions, or prescription notes..."
              className="mt-4 w-full rounded-2xl border border-slate-200 p-3 text-sm focus:border-teal-500 focus:outline-none"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNotesTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={submitCompleteWithNotes}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                Save &amp; Mark Completed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
