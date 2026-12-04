import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Download,
  ExternalLink,
  MapPin,
  Plus,
  Video,
} from 'lucide-react';
import type { Appointment, UserSummary } from '../types';

interface CalendarViewProps {
  currentUser: UserSummary;
  appointments: Appointment[];
  onBookForDate: (isoDate: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const CHIP_COLORS: Record<Appointment['status'], string> = {
  confirmed: 'bg-teal-100 text-teal-900 border-teal-300',
  pending: 'bg-amber-100 text-amber-900 border-amber-300',
  completed: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  cancelled: 'bg-rose-100 text-rose-800 border-rose-200 line-through opacity-70',
};

function toIsoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function CalendarView({ currentUser, appointments, onBookForDate }: CalendarViewProps) {
  const today = new Date();
  const todayIso = toIsoDate(today);
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [copiedFeed, setCopiedFeed] = useState(false);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { iso: string; dayNum: number; inMonth: boolean }[] = [];

    // Prev month padding
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      cells.push({ iso: toIsoDate(d), dayNum: d.getDate(), inMonth: false });
    }
    // Current month
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ iso: toIsoDate(d), dayNum: day, inMonth: true });
    }
    // Next month padding to 35 or 42 cells
    const totalNeeded = cells.length > 35 ? 42 : 35;
    let nextDay = 1;
    while (cells.length < totalNeeded) {
      const d = new Date(year, month + 1, nextDay++);
      cells.push({ iso: toIsoDate(d), dayNum: d.getDate(), inMonth: false });
    }
    return cells;
  }, [year, month]);

  const apptsByDate = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const a of appointments) {
      const list = map.get(a.date) || [];
      list.push(a);
      map.set(a.date, list);
    }
    return map;
  }, [appointments]);

  const selectedDayAppts = apptsByDate.get(selectedDate) || [];
  const feedUrl = `${window.location.origin}/api/calendar/feed.ics?userId=${currentUser.id}`;

  function copyFeedUrl() {
    navigator.clipboard?.writeText(feedUrl);
    setCopiedFeed(true);
    setTimeout(() => setCopiedFeed(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Sync Hub Bar */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-teal-200/80 bg-gradient-to-r from-teal-50/90 to-emerald-50/70 p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-extrabold text-teal-950">
            <CalendarDays className="h-4 w-4 text-teal-700" />
            Two-Way Calendar Integration Hub
          </div>
          <p className="text-xs text-teal-800">
            Export your CareSync schedule to Google Calendar, Apple Calendar, or Microsoft Outlook via live .ics feed.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyFeedUrl}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-white px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50 cursor-pointer"
          >
            {copiedFeed ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedFeed ? 'Copied iCal URL' : 'Copy iCal Feed URL'}
          </button>
          <a
            href={`/api/calendar/feed.ics?userId=${currentUser.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-teal-700"
          >
            <Download className="h-3.5 w-3.5" />
            Download Full .ICS
          </a>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Month Grid */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCursor(new Date(today.getFullYear(), today.getMonth(), 1));
                  setSelectedDate(todayIso);
                }}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setCursor(new Date(year, month - 1, 1))}
                className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursor(new Date(year, month + 1, 1))}
                className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-wider text-slate-400 pb-2">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => {
              const dayAppts = apptsByDate.get(cell.iso) || [];
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDate;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`flex min-h-24 flex-col items-stretch rounded-2xl border p-1.5 text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-teal-600 bg-teal-50/40 ring-2 ring-teal-500/20'
                      : cell.inMonth
                        ? 'border-slate-200/70 bg-white hover:border-teal-300'
                        : 'border-slate-100 bg-slate-50/50 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between px-1">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        isToday ? 'bg-teal-600 text-white' : ''
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {dayAppts.length > 0 && (
                      <span className="text-[10px] font-bold text-teal-700">{dayAppts.length}</span>
                    )}
                  </div>
                  <div className="mt-1 space-y-1">
                    {dayAppts.slice(0, 2).map((a) => (
                      <div
                        key={a.id}
                        className={`truncate rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${CHIP_COLORS[a.status]}`}
                      >
                        {a.start_time} {currentUser.role === 'patient' ? a.doctor_name.replace('Dr. ', '') : a.patient_name.split(' ')[0]}
                      </div>
                    ))}
                    {dayAppts.length > 2 && (
                      <div className="px-1 text-[10px] font-bold text-slate-500">+{dayAppts.length - 2} more</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Agenda */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-teal-600">Day Agenda</p>
              <h3 className="text-base font-extrabold text-slate-900">{selectedDate}</h3>
            </div>
            {currentUser.role === 'patient' && (
              <button
                type="button"
                onClick={() => onBookForDate(selectedDate)}
                className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Book
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            {selectedDayAppts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center">
                <p className="text-xs font-semibold text-slate-500">No visits on {selectedDate}.</p>
                {currentUser.role === 'patient' && (
                  <button
                    type="button"
                    onClick={() => onBookForDate(selectedDate)}
                    className="mt-3 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700 hover:bg-teal-100 cursor-pointer"
                  >
                    Schedule on this day
                  </button>
                )}
              </div>
            ) : (
              selectedDayAppts.map((a) => (
                <div key={a.id} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-teal-700">
                      {a.start_time} – {a.end_time}
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${CHIP_COLORS[a.status]}`}>
                      {a.status}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {currentUser.role === 'patient' ? a.doctor_name : a.patient_name}
                  </p>
                  <p className="text-xs text-slate-600">{a.reason}</p>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    {a.mode === 'telehealth' ? <Video className="h-3.5 w-3.5 text-sky-600" /> : <MapPin className="h-3.5 w-3.5" />}
                    <span>{a.mode === 'telehealth' ? 'Telehealth Video Room' : a.clinic_name}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <a
                      href={a.calendar_links.google}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:text-teal-700"
                    >
                      <ExternalLink className="h-3 w-3" /> Google
                    </a>
                    <a
                      href={a.calendar_links.outlook}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:text-teal-700"
                    >
                      <ExternalLink className="h-3 w-3" /> Outlook
                    </a>
                    <a
                      href={a.calendar_links.ics}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:text-teal-700"
                    >
                      <Download className="h-3 w-3" /> .ICS
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
