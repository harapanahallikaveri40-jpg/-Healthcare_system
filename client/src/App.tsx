import { useCallback, useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { api } from './api';
import type { Appointment, Doctor, Reminder, UserSummary } from './types';
import { Navbar, type NavTab } from './components/Navbar';
import { DashboardView } from './components/DashboardView';
import { BookAppointmentView } from './components/BookAppointmentView';
import { CalendarView } from './components/CalendarView';
import { RemindersView } from './components/RemindersView';
import { ProfileView } from './components/ProfileView';
import { AuthModal } from './components/AuthModal';

interface Toast {
  id: string;
  title: string;
  message: string;
}

export function App() {
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [preselectedDate, setPreselectedDate] = useState<string | undefined>(undefined);
  const [showRegister, setShowRegister] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [loading, setLoading] = useState(true);

  const showToast = useCallback((title: string, message: string) => {
    const id = String(Date.now());
    setToast({ id, title, message });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 5000);
  }, []);

  const loadUserWorkspace = useCallback(async (user: UserSummary) => {
    const [apptRes, remRes, docRes] = await Promise.all([
      api.getAppointments(user.id, user.role),
      api.getReminders(user.id),
      api.getDoctors(),
    ]);
    setAppointments(apptRes.appointments);
    setReminders(remRes.reminders);
    setDoctors(docRes.doctors);
  }, []);

  useEffect(() => {
    Promise.all([api.getUsers(), api.getDoctors()])
      .then(async ([uRes, dRes]) => {
        setUsers(uRes.users);
        setDoctors(dRes.doctors);
        const defaultUser = uRes.users.find((u) => u.id === 'pat-1') || uRes.users[0];
        if (defaultUser) {
          setCurrentUser(defaultUser);
          await loadUserWorkspace(defaultUser);
        }
      })
      .finally(() => setLoading(false));
  }, [loadUserWorkspace]);

  async function handleSwitchUser(user: UserSummary) {
    setCurrentUser(user);
    setActiveTab('dashboard');
    await loadUserWorkspace(user);
    showToast('Switched Account', `Signed in as ${user.name} (${user.role})`);
  }

  async function handleUpdateAppointment(
    id: string,
    payload: { status?: Appointment['status']; date?: string; startTime?: string; doctor_notes?: string }
  ) {
    if (!currentUser) return;
    await api.updateAppointment(id, payload);
    await loadUserWorkspace(currentUser);
    showToast('Appointment Updated', 'Schedule and notifications have been synced.');
  }

  async function handleTriggerReminder(appointmentId?: string, channel: 'push' | 'sms' | 'email' = 'push') {
    if (!currentUser) return;
    try {
      const res = await api.triggerReminder({ userId: currentUser.id, appointmentId, channel });
      setReminders((prev) => [res.reminder, ...prev]);
      showToast(res.reminder.title, res.reminder.message);
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(res.reminder.title, { body: res.reminder.message });
      } else if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => undefined);
      }
    } catch (err) {
      showToast('Reminder Info', err instanceof Error ? err.message : 'No upcoming appointment to remind.');
    }
  }

  async function handleUpdateReminderStatus(id: string, status: Reminder['status']) {
    await api.updateReminderStatus(id, status);
    setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  }

  async function handleAppointmentCreated(appt: Appointment) {
    if (!currentUser) return;
    await loadUserWorkspace(currentUser);
    showToast('Appointment Booked', `${appt.doctor_name} on ${appt.date} at ${appt.start_time}`);
  }

  async function handleUserUpdated(updated: UserSummary) {
    setCurrentUser(updated);
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
    const docRes = await api.getDoctors();
    setDoctors(docRes.doctors);
    showToast('Profile Saved', 'Your profile and preferences are up to date.');
  }

  async function handleRegistered(user: UserSummary) {
    setUsers((prev) => [...prev, user]);
    setShowRegister(false);
    await handleSwitchUser(user);
  }

  if (loading || !currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="space-y-2 text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
          <p className="text-sm font-semibold text-slate-600">Loading CareSync Healthcare System...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f9f9] pb-16">
      <Navbar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setPreselectedDate(undefined);
          setActiveTab(tab);
        }}
        currentUser={currentUser}
        users={users}
        onSwitchUser={handleSwitchUser}
        onOpenRegister={() => setShowRegister(true)}
        reminders={reminders}
        onTriggerTestReminder={() => handleTriggerReminder(undefined, 'push')}
        onMarkReminderRead={(id) => handleUpdateReminderStatus(id, 'read')}
      />

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            currentUser={currentUser}
            appointments={appointments}
            reminders={reminders}
            onNavigate={setActiveTab}
            onUpdateStatus={handleUpdateAppointment}
            onTriggerTestReminder={(apptId) => handleTriggerReminder(apptId, 'push')}
          />
        )}

        {activeTab === 'book' && (
          <BookAppointmentView
            currentUser={currentUser}
            doctors={doctors}
            initialDate={preselectedDate}
            onAppointmentCreated={handleAppointmentCreated}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            currentUser={currentUser}
            appointments={appointments}
            onBookForDate={(isoDate) => {
              setPreselectedDate(isoDate);
              setActiveTab('book');
            }}
          />
        )}

        {activeTab === 'reminders' && (
          <RemindersView
            currentUser={currentUser}
            reminders={reminders}
            appointments={appointments}
            onTriggerReminder={handleTriggerReminder}
            onUpdateReminderStatus={handleUpdateReminderStatus}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView currentUser={currentUser} onUserUpdated={handleUserUpdated} />
        )}
      </main>

      {showRegister && (
        <AuthModal onClose={() => setShowRegister(false)} onRegistered={handleRegistered} />
      )}

      {/* Floating Live Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-2xl border border-teal-200 bg-white p-4 shadow-xl shadow-slate-900/15">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
            <BellRing className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-slate-900">{toast.title}</p>
            <p className="mt-0.5 text-xs text-slate-600">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
