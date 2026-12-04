import { useEffect, useState } from 'react';
import { CalendarCog, CheckCircle2, HeartPulse, Save, ShieldCheck, Stethoscope } from 'lucide-react';
import type { DoctorProfile, PatientProfile, UserSummary } from '../types';
import { api } from '../api';
import { Avatar } from './Avatar';

interface ProfileViewProps {
  currentUser: UserSummary;
  onUserUpdated: (updated: UserSummary) => void;
}

const DAYS = [
  { num: 0, label: 'Sun' },
  { num: 1, label: 'Mon' },
  { num: 2, label: 'Tue' },
  { num: 3, label: 'Wed' },
  { num: 4, label: 'Thu' },
  { num: 5, label: 'Fri' },
  { num: 6, label: 'Sat' },
];

export function ProfileView({ currentUser, onUserUpdated }: ProfileViewProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const [name, setName] = useState(currentUser.name);
  const [phone, setPhone] = useState(currentUser.phone);
  const [timezone, setTimezone] = useState(currentUser.timezone);

  const [patientProfile, setPatientProfile] = useState<PatientProfile | null>(null);
  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(null);

  useEffect(() => {
    setLoading(true);
    setSavedBanner(false);
    api
      .getProfile(currentUser.id)
      .then((res) => {
        setName(res.user.name);
        setPhone(res.user.phone);
        setTimezone(res.user.timezone);
        if (res.user.role === 'patient') {
          setPatientProfile(res.profile as PatientProfile);
          setDoctorProfile(null);
        } else {
          setDoctorProfile(res.profile as DoctorProfile);
          setPatientProfile(null);
        }
      })
      .finally(() => setLoading(false));
  }, [currentUser.id]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      const profilePayload = currentUser.role === 'patient' ? patientProfile : doctorProfile;
      const res = await api.updateProfile(currentUser.id, {
        user: { name, phone, timezone },
        profile: profilePayload || {},
      });
      onUserUpdated(res.user);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  function toggleWorkingDay(dayNum: number) {
    if (!doctorProfile) return;
    const exists = doctorProfile.working_days.includes(dayNum);
    const nextDays = exists
      ? doctorProfile.working_days.filter((d) => d !== dayNum)
      : [...doctorProfile.working_days, dayNum].sort((a, b) => a - b);
    setDoctorProfile({ ...doctorProfile, working_days: nextDays });
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
        Loading profile...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header Card */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Avatar name={name} color={currentUser.avatar_color} size="lg" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-slate-900">{name}</h1>
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold capitalize text-teal-700 ring-1 ring-teal-600/20">
                {currentUser.role} Profile
              </span>
            </div>
            <p className="text-xs text-slate-500">{currentUser.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {savedBanner && (
            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Changes Saved
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </section>

      {/* Common Contact Settings */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-slate-900">Account &amp; Regional Details</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Phone Number</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Timezone</label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="America/New_York">America/New_York (EST)</option>
              <option value="Europe/London">Europe/London (GMT)</option>
              <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Patient Medical & Preferences */}
      {currentUser.role === 'patient' && patientProfile && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <HeartPulse className="h-5 w-5 text-rose-500" />
              Health Passport
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Date of Birth</label>
                <input
                  type="date"
                  value={patientProfile.date_of_birth}
                  onChange={(e) => setPatientProfile({ ...patientProfile, date_of_birth: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Gender</label>
                <input
                  type="text"
                  value={patientProfile.gender}
                  onChange={(e) => setPatientProfile({ ...patientProfile, gender: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Blood Group</label>
                <select
                  value={patientProfile.blood_group}
                  onChange={(e) => setPatientProfile({ ...patientProfile, blood_group: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Known Allergies</label>
              <input
                type="text"
                value={patientProfile.allergies}
                onChange={(e) => setPatientProfile({ ...patientProfile, allergies: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Chronic Conditions</label>
              <input
                type="text"
                value={patientProfile.chronic_conditions}
                onChange={(e) => setPatientProfile({ ...patientProfile, chronic_conditions: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Active Medications</label>
              <textarea
                rows={2}
                value={patientProfile.medications}
                onChange={(e) => setPatientProfile({ ...patientProfile, medications: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </section>

          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <ShieldCheck className="h-5 w-5 text-teal-600" />
                Emergency &amp; Insurance
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Emergency Contact</label>
                  <input
                    type="text"
                    value={patientProfile.emergency_contact_name}
                    onChange={(e) =>
                      setPatientProfile({ ...patientProfile, emergency_contact_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Emergency Phone</label>
                  <input
                    type="text"
                    value={patientProfile.emergency_contact_phone}
                    onChange={(e) =>
                      setPatientProfile({ ...patientProfile, emergency_contact_phone: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Insurance Provider</label>
                  <input
                    type="text"
                    value={patientProfile.insurance_provider}
                    onChange={(e) => setPatientProfile({ ...patientProfile, insurance_provider: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Policy Number</label>
                  <input
                    type="text"
                    value={patientProfile.insurance_policy_no}
                    onChange={(e) => setPatientProfile({ ...patientProfile, insurance_policy_no: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Preferred Pharmacy</label>
                <input
                  type="text"
                  value={patientProfile.preferred_pharmacy}
                  onChange={(e) => setPatientProfile({ ...patientProfile, preferred_pharmacy: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <CalendarCog className="h-5 w-5 text-teal-600" />
                Calendar &amp; Reminder Preferences
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Default Calendar App</label>
                <select
                  value={patientProfile.calendar_provider}
                  onChange={(e) =>
                    setPatientProfile({
                      ...patientProfile,
                      calendar_provider: e.target.value as PatientProfile['calendar_provider'],
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="google">Google Calendar</option>
                  <option value="outlook">Microsoft Outlook</option>
                  <option value="apple">Apple Calendar (.ICS)</option>
                </select>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <span>24-hour Email Reminder</span>
                  <input
                    type="checkbox"
                    checked={patientProfile.reminder_24h}
                    onChange={(e) => setPatientProfile({ ...patientProfile, reminder_24h: e.target.checked })}
                    className="h-4 w-4 accent-teal-600"
                  />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <span>2-hour SMS Reminder</span>
                  <input
                    type="checkbox"
                    checked={patientProfile.reminder_2h}
                    onChange={(e) => setPatientProfile({ ...patientProfile, reminder_2h: e.target.checked })}
                    className="h-4 w-4 accent-teal-600"
                  />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <span>15-minute Pre-visit Push Alert</span>
                  <input
                    type="checkbox"
                    checked={patientProfile.reminder_15m}
                    onChange={(e) => setPatientProfile({ ...patientProfile, reminder_15m: e.target.checked })}
                    className="h-4 w-4 accent-teal-600"
                  />
                </label>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Doctor Credentials & Availability Engine */}
      {currentUser.role === 'doctor' && doctorProfile && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Stethoscope className="h-5 w-5 text-teal-600" />
              Clinical Credentials &amp; Practice
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Specialty</label>
                <input
                  type="text"
                  value={doctorProfile.specialty}
                  onChange={(e) => setDoctorProfile({ ...doctorProfile, specialty: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Credentials</label>
                <input
                  type="text"
                  value={doctorProfile.credentials}
                  onChange={(e) => setDoctorProfile({ ...doctorProfile, credentials: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Experience (Years)</label>
                <input
                  type="number"
                  value={doctorProfile.experience_years}
                  onChange={(e) => setDoctorProfile({ ...doctorProfile, experience_years: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Consultation Fee (₹)</label>
                <input
                  type="number"
                  value={doctorProfile.consultation_fee}
                  onChange={(e) => setDoctorProfile({ ...doctorProfile, consultation_fee: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Clinic Name</label>
              <input
                type="text"
                value={doctorProfile.clinic_name}
                onChange={(e) => setDoctorProfile({ ...doctorProfile, clinic_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Clinic Address</label>
              <input
                type="text"
                value={doctorProfile.clinic_address}
                onChange={(e) => setDoctorProfile({ ...doctorProfile, clinic_address: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Doctor Bio</label>
              <textarea
                rows={3}
                value={doctorProfile.bio}
                onChange={(e) => setDoctorProfile({ ...doctorProfile, bio: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <CalendarCog className="h-5 w-5 text-teal-600" />
              Weekly Availability &amp; Slot Engine
            </div>
            <p className="text-xs text-slate-500">
              Changes here dynamically update the live time slots shown to patients during booking.
            </p>

            <div>
              <label className="mb-2 block text-xs font-bold text-slate-600">Working Days</label>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((d) => {
                  const active = doctorProfile.working_days.includes(d.num);
                  return (
                    <button
                      key={d.num}
                      type="button"
                      onClick={() => toggleWorkingDay(d.num)}
                      className={`rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Clinic Start</label>
                <input
                  type="time"
                  value={doctorProfile.work_start}
                  onChange={(e) => setDoctorProfile({ ...doctorProfile, work_start: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Clinic End</label>
                <input
                  type="time"
                  value={doctorProfile.work_end}
                  onChange={(e) => setDoctorProfile({ ...doctorProfile, work_end: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Break Start</label>
                <input
                  type="time"
                  value={doctorProfile.break_start}
                  onChange={(e) => setDoctorProfile({ ...doctorProfile, break_start: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Break End</label>
                <input
                  type="time"
                  value={doctorProfile.break_end}
                  onChange={(e) => setDoctorProfile({ ...doctorProfile, break_end: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Slot Duration</label>
                <select
                  value={doctorProfile.slot_duration_min}
                  onChange={(e) => setDoctorProfile({ ...doctorProfile, slot_duration_min: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                  <option value={45}>45 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <span>Telehealth Video</span>
                  <input
                    type="checkbox"
                    checked={doctorProfile.telehealth_enabled}
                    onChange={(e) => setDoctorProfile({ ...doctorProfile, telehealth_enabled: e.target.checked })}
                    className="h-4 w-4 accent-teal-600"
                  />
                </label>
              </div>
            </div>
          </section>
        </div>
      )}
    </form>
  );
}
