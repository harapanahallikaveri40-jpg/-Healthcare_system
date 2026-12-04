import { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  MapPin,
  Search,
  Star,
  Video,
  X,
} from 'lucide-react';
import type { Appointment, Doctor, TimeSlot, UserSummary } from '../types';
import { api } from '../api';
import { Avatar } from './Avatar';

interface BookAppointmentViewProps {
  currentUser: UserSummary;
  doctors: Doctor[];
  initialDate?: string;
  onAppointmentCreated: (appt: Appointment) => void;
}

const SPECIALTIES = [
  'All',
  'Cardiology',
  'Dermatology',
  'Neurology',
  'General Medicine',
  'Pediatrics',
  'Orthopedics',
];

function getNextDays(count = 7) {
  const list: { iso: string; label: string; day: string }[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    list.push({
      iso,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      day: d.toLocaleDateString('en-US', { weekday: 'short' }),
    });
  }
  return list;
}

export function BookAppointmentView({
  currentUser,
  doctors,
  initialDate,
  onAppointmentCreated,
}: BookAppointmentViewProps) {
  const [specialty, setSpecialty] = useState('All');
  const [search, setSearch] = useState('');
  const [telehealthOnly, setTelehealthOnly] = useState(false);

  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [date, setDate] = useState(initialDate || getNextDays(2)[1].iso);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [mode, setMode] = useState<'telehealth' | 'in-person'>('telehealth');
  const [reason, setReason] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedAppt, setBookedAppt] = useState<Appointment | null>(null);

  const quickDays = getNextDays(7);

  const filteredDoctors = doctors.filter((doc) => {
    if (specialty !== 'All' && doc.specialty !== specialty) return false;
    if (telehealthOnly && !doc.telehealth_enabled) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.specialty.toLowerCase().includes(q) ||
        doc.clinic_name.toLowerCase().includes(q)
      );
    }
    return true;
  });

  useEffect(() => {
    if (!selectedDoctor) return;
    setLoadingSlots(true);
    setSelectedSlot('');
    api
      .getDoctorSlots(selectedDoctor.id, date)
      .then((res) => setSlots(res.slots))
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [selectedDoctor, date]);

  function openBookingModal(doc: Doctor) {
    setSelectedDoctor(doc);
    setBookedAppt(null);
    setError('');
    setReason('');
    setSymptoms('');
    setMode(doc.telehealth_enabled ? 'telehealth' : 'in-person');
    if (initialDate) setDate(initialDate);
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDoctor || !selectedSlot || !reason.trim()) {
      setError('Please select a time slot and enter your reason for the visit.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.createAppointment({
        patientId: currentUser.id,
        doctorId: selectedDoctor.id,
        date,
        startTime: selectedSlot,
        mode,
        reason: reason.trim(),
        symptoms: symptoms.trim(),
      });
      setBookedAppt(res.appointment);
      onAppointmentCreated(res.appointment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to book appointment.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + Search */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              {currentUser.role === 'patient' ? 'Find & Book a Specialist' : 'CareSync Specialist Directory'}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Real-time slot availability synced directly with each doctor&apos;s clinic calendar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search doctor, specialty..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={telehealthOnly}
                onChange={(e) => setTelehealthOnly(e.target.checked)}
                className="accent-teal-600"
              />
              <Video className="h-3.5 w-3.5 text-sky-600" />
              Telehealth Only
            </label>
          </div>
        </div>

        {/* Specialty Filter Pills */}
        <div className="mt-5 flex flex-wrap gap-2">
          {SPECIALTIES.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpecialty(sp)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                specialty === sp
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {sp}
            </button>
          ))}
        </div>
      </section>

      {/* Doctors Grid */}
      <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filteredDoctors.map((doc) => (
          <div
            key={doc.id}
            className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={doc.name} color={doc.avatar_color} size="lg" />
                  <div>
                    <h3 className="font-bold text-slate-900">{doc.name}</h3>
                    <p className="text-xs font-semibold text-teal-700">{doc.specialty}</p>
                    <p className="text-[11px] text-slate-500">{doc.credentials}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {doc.rating.toFixed(1)}
                </span>
              </div>

              <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">{doc.bio}</p>

              <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate">{doc.clinic_name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {doc.experience_years} yrs exp • {doc.slot_duration_min}m slots
                  </span>
                  <span className="font-bold text-slate-900">₹{doc.consultation_fee}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 pt-2">
              {doc.telehealth_enabled ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700">
                  <Video className="h-3 w-3" /> Video &amp; Clinic
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                  Clinic Only
                </span>
              )}

              {currentUser.role === 'patient' ? (
                <button
                  type="button"
                  onClick={() => openBookingModal(doc)}
                  className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-teal-700 cursor-pointer"
                >
                  Book Slot
                </button>
              ) : (
                <span className="text-[11px] font-medium text-slate-400">Switch to Patient to book</span>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Booking Modal */}
      {selectedDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <Avatar name={selectedDoctor.name} color={selectedDoctor.avatar_color} />
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">{selectedDoctor.name}</h2>
                  <p className="text-xs font-semibold text-teal-700">
                    {selectedDoctor.specialty} • {selectedDoctor.clinic_name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDoctor(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {bookedAppt ? (
              <div className="py-6 text-center space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Appointment Requested!</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {bookedAppt.date} at {bookedAppt.start_time} ({bookedAppt.mode}) with {bookedAppt.doctor_name}.
                  </p>
                </div>

                <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-4 text-left text-xs text-teal-900">
                  <p className="font-bold flex items-center gap-1.5">
                    <Bell className="h-3.5 w-3.5" /> Automatic Reminders Armed
                  </p>
                  <p className="mt-1 text-teal-800">
                    Scheduled 24h email, 2h SMS, and 15m push reminders based on your profile preferences.
                  </p>
                </div>

                <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                  <a
                    href={bookedAppt.calendar_links.google}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Add to Google Calendar
                  </a>
                  <a
                    href={bookedAppt.calendar_links.outlook}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Outlook
                  </a>
                  <a
                    href={bookedAppt.calendar_links.ics}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> Download .ICS
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedDoctor(null)}
                  className="mt-2 rounded-xl bg-slate-100 px-6 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleBook} className="mt-5 space-y-5">
                {/* Mode */}
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Consultation Mode
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={!selectedDoctor.telehealth_enabled}
                      onClick={() => setMode('telehealth')}
                      className={`flex items-center justify-center gap-2 rounded-2xl border p-3 text-xs font-bold transition cursor-pointer disabled:opacity-40 ${
                        mode === 'telehealth'
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Video className="h-4 w-4" /> Video Telehealth
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('in-person')}
                      className={`flex items-center justify-center gap-2 rounded-2xl border p-3 text-xs font-bold transition cursor-pointer ${
                        mode === 'in-person'
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <MapPin className="h-4 w-4" /> In-Person Clinic
                    </button>
                  </div>
                </div>

                {/* Date Picker */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Select Date</label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {quickDays.map((d) => (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => setDate(d.iso)}
                        className={`rounded-xl border py-2 text-center transition cursor-pointer ${
                          date === d.iso
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300'
                        }`}
                      >
                        <div className="text-[10px] font-semibold opacity-80">{d.day}</div>
                        <div className="text-xs font-bold">{d.label}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Slots */}
                <div>
                  <label className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Calendar className="h-3.5 w-3.5" /> Available Time Slots
                  </label>
                  {loadingSlots ? (
                    <p className="text-xs text-slate-500">Checking live availability...</p>
                  ) : slots.length === 0 ? (
                    <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                      Doctor is unavailable on this day of the week. Choose another date.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 max-h-44 overflow-y-auto pr-1">
                      {slots.map((slot) => (
                        <button
                          key={slot.startTime}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => setSelectedSlot(slot.startTime)}
                          className={`rounded-xl border py-2 text-xs font-bold transition ${
                            !slot.available
                              ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through'
                              : selectedSlot === slot.startTime
                                ? 'cursor-pointer border-teal-600 bg-teal-600 text-white shadow-xs'
                                : 'cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                          }`}
                        >
                          {slot.startTime}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Reason & Symptoms */}
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">Reason for Visit *</label>
                    <input
                      type="text"
                      required
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g., Annual checkup, follow-up lab review..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Symptoms / Pre-visit Notes (optional)
                    </label>
                    <textarea
                      rows={2}
                      value={symptoms}
                      onChange={(e) => setSymptoms(e.target.value)}
                      placeholder="Any symptoms, vitals, or questions for the doctor..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </div>

                {error && <p className="rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">{error}</p>}

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <div className="text-xs text-slate-500">
                    Consultation Fee: <span className="font-extrabold text-slate-900">₹{selectedDoctor.consultation_fee}</span>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || !selectedSlot}
                    className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? 'Booking...' : 'Confirm Booking'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
