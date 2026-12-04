export type UserRole = 'patient' | 'doctor';

export interface UserSummary {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  phone: string;
  avatar_color: string;
  timezone: string;
  specialty?: string;
  clinic_name?: string;
  blood_group?: string;
}

export interface Doctor {
  id: string;
  user_id: string;
  name: string;
  email: string;
  phone: string;
  avatar_color: string;
  timezone: string;
  specialty: string;
  credentials: string;
  license_number: string;
  experience_years: number;
  consultation_fee: number;
  clinic_name: string;
  clinic_address: string;
  bio: string;
  languages: string;
  rating: number;
  review_count: number;
  slot_duration_min: number;
  working_days: number[];
  work_start: string;
  work_end: string;
  break_start: string;
  break_end: string;
  telehealth_enabled: boolean;
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  available: boolean;
  reason: 'open' | 'booked' | 'past';
}

export interface CalendarLinks {
  google: string;
  outlook: string;
  ics: string;
}

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  date: string;
  start_time: string;
  end_time: string;
  mode: 'in-person' | 'telehealth';
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  reason: string;
  symptoms: string;
  doctor_notes: string;
  meeting_link: string;
  calendar_synced: boolean;
  patient_name: string;
  patient_email: string;
  patient_phone: string;
  patient_color: string;
  patient_blood_group?: string;
  patient_allergies?: string;
  doctor_name: string;
  doctor_email: string;
  doctor_phone: string;
  doctor_color: string;
  specialty: string;
  doctor_credentials: string;
  clinic_name: string;
  clinic_address: string;
  consultation_fee: number;
  calendar_links: CalendarLinks;
}

export interface Reminder {
  id: string;
  appointment_id: string;
  user_id: string;
  channel: 'email' | 'sms' | 'push';
  offset_label: string;
  title: string;
  message: string;
  scheduled_for: string;
  status: 'pending' | 'sent' | 'read' | 'snoozed';
  created_at: string;
  appointment_date?: string;
  appointment_time?: string;
  appointment_mode?: string;
}

export interface PatientProfile {
  user_id: string;
  date_of_birth: string;
  gender: string;
  blood_group: string;
  allergies: string;
  chronic_conditions: string;
  medications: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  insurance_provider: string;
  insurance_policy_no: string;
  preferred_pharmacy: string;
  reminder_24h: boolean;
  reminder_2h: boolean;
  reminder_15m: boolean;
  calendar_provider: 'google' | 'outlook' | 'apple';
  quiet_hours_start: string;
  quiet_hours_end: string;
}

export interface DoctorProfile {
  user_id: string;
  specialty: string;
  credentials: string;
  license_number: string;
  experience_years: number;
  consultation_fee: number;
  clinic_name: string;
  clinic_address: string;
  bio: string;
  languages: string;
  rating: number;
  review_count: number;
  slot_duration_min: number;
  working_days: number[];
  work_start: string;
  work_end: string;
  break_start: string;
  break_end: string;
  telehealth_enabled: boolean;
}
