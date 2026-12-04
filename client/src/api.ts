
/// <reference types="vite/client" />//
import type {
  Appointment,
  Doctor,
  DoctorProfile,
  PatientProfile,
  Reminder,
  TimeSlot,
  UserSummary,
} from './types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${url}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  getUsers: () => request<{ users: UserSummary[] }>('/api/users'),

  registerUser: (payload: {
    role: 'patient' | 'doctor';
    name: string;
    email: string;
    phone: string;
    specialty?: string;
    clinic_name?: string;
    clinic_address?: string;
    blood_group?: string;
  }) => request<{ user: UserSummary }>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  getDoctors: (params?: { specialty?: string; search?: string; telehealth?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.specialty && params.specialty !== 'All') q.set('specialty', params.specialty);
    if (params?.search) q.set('search', params.search);
    if (params?.telehealth) q.set('telehealth', 'true');
    const qs = q.toString();
    return request<{ doctors: Doctor[] }>(`/api/doctors${qs ? `?${qs}` : ''}`);
  },

  getDoctorSlots: (doctorId: string, date: string) =>
    request<{ doctorId: string; date: string; slotDurationMin: number; slots: TimeSlot[] }>(
      `/api/doctors/${doctorId}/slots?date=${encodeURIComponent(date)}`
    ),

  getAppointments: (userId: string, role: string) =>
    request<{ appointments: Appointment[] }>(
      `/api/appointments?userId=${encodeURIComponent(userId)}&role=${encodeURIComponent(role)}`
    ),

  createAppointment: (payload: {
    patientId: string;
    doctorId: string;
    date: string;
    startTime: string;
    mode: 'in-person' | 'telehealth';
    reason: string;
    symptoms?: string;
  }) => request<{ appointment: Appointment }>('/api/appointments', { method: 'POST', body: JSON.stringify(payload) }),

  updateAppointment: (
    id: string,
    payload: {
      status?: Appointment['status'];
      date?: string;
      startTime?: string;
      doctor_notes?: string;
      calendar_synced?: boolean;
    }
  ) => request<{ appointment: Appointment }>(`/api/appointments/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getReminders: (userId: string) =>
    request<{ reminders: Reminder[] }>(`/api/reminders?userId=${encodeURIComponent(userId)}`),

  triggerReminder: (payload: { userId: string; appointmentId?: string; channel?: 'push' | 'sms' | 'email' }) =>
    request<{ reminder: Reminder }>('/api/reminders/trigger', { method: 'POST', body: JSON.stringify(payload) }),

  updateReminderStatus: (id: string, status: Reminder['status']) =>
    request<{ reminder: Reminder }>(`/api/reminders/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  getProfile: (userId: string) =>
    request<{ user: UserSummary; profile: PatientProfile | DoctorProfile }>(`/api/profiles/${userId}`),

  updateProfile: (
    userId: string,
    payload: { user: Partial<UserSummary>; profile: Partial<PatientProfile | DoctorProfile> }
  ) =>
    request<{ user: UserSummary; profile: PatientProfile | DoctorProfile }>(`/api/profiles/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};
