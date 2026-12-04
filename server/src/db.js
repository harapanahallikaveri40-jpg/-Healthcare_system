import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function addDaysISO(baseDate, offsetDays) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function initDatabase(
  dbPath = process.env.DATABASE_PATH || path.resolve(__dirname, '../caresync.db')
) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK(role IN ('patient', 'doctor')),
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#0d9488',
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patient_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      date_of_birth TEXT NOT NULL DEFAULT '',
      gender TEXT NOT NULL DEFAULT '',
      blood_group TEXT NOT NULL DEFAULT '',
      allergies TEXT NOT NULL DEFAULT '',
      chronic_conditions TEXT NOT NULL DEFAULT '',
      medications TEXT NOT NULL DEFAULT '',
      emergency_contact_name TEXT NOT NULL DEFAULT '',
      emergency_contact_phone TEXT NOT NULL DEFAULT '',
      insurance_provider TEXT NOT NULL DEFAULT '',
      insurance_policy_no TEXT NOT NULL DEFAULT '',
      preferred_pharmacy TEXT NOT NULL DEFAULT '',
      reminder_24h INTEGER NOT NULL DEFAULT 1,
      reminder_2h INTEGER NOT NULL DEFAULT 1,
      reminder_15m INTEGER NOT NULL DEFAULT 1,
      calendar_provider TEXT NOT NULL DEFAULT 'google',
      quiet_hours_start TEXT NOT NULL DEFAULT '22:00',
      quiet_hours_end TEXT NOT NULL DEFAULT '07:00'
    );

    CREATE TABLE IF NOT EXISTS doctor_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      specialty TEXT NOT NULL,
      credentials TEXT NOT NULL,
      license_number TEXT NOT NULL,
      experience_years INTEGER NOT NULL DEFAULT 5,
      consultation_fee INTEGER NOT NULL DEFAULT 800,
      clinic_name TEXT NOT NULL,
      clinic_address TEXT NOT NULL,
      bio TEXT NOT NULL,
      languages TEXT NOT NULL DEFAULT 'English',
      rating REAL NOT NULL DEFAULT 4.8,
      review_count INTEGER NOT NULL DEFAULT 40,
      slot_duration_min INTEGER NOT NULL DEFAULT 30,
      working_days TEXT NOT NULL DEFAULT '[1,2,3,4,5,6]',
      work_start TEXT NOT NULL DEFAULT '09:00',
      work_end TEXT NOT NULL DEFAULT '17:00',
      break_start TEXT NOT NULL DEFAULT '13:00',
      break_end TEXT NOT NULL DEFAULT '14:00',
      telehealth_enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      doctor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      mode TEXT NOT NULL CHECK(mode IN ('in-person', 'telehealth')),
      status TEXT NOT NULL CHECK(status IN ('pending', 'confirmed', 'completed', 'cancelled')),
      reason TEXT NOT NULL,
      symptoms TEXT NOT NULL DEFAULT '',
      doctor_notes TEXT NOT NULL DEFAULT '',
      meeting_link TEXT NOT NULL DEFAULT '',
      calendar_synced INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY,
      appointment_id TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel TEXT NOT NULL CHECK(channel IN ('email', 'sms', 'push')),
      offset_label TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      scheduled_for TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending', 'sent', 'read', 'snoozed')),
      created_at TEXT NOT NULL
    );
  `);

  const count = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (count === 0) {
    seedDatabase(db);
  }
  return db;
}

function seedDatabase(db) {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = addDaysISO(now, 0);
  const tomorrow = addDaysISO(now, 1);
  const inTwoDays = addDaysISO(now, 2);
  const inFourDays = addDaysISO(now, 4);
  const yesterday = addDaysISO(now, -2);

  const insertUser = db.prepare(`
    INSERT INTO users (id, role, name, email, phone, avatar_color, timezone, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPatient = db.prepare(`
    INSERT INTO patient_profiles (
      user_id, date_of_birth, gender, blood_group, allergies, chronic_conditions,
      medications, emergency_contact_name, emergency_contact_phone,
      insurance_provider, insurance_policy_no, preferred_pharmacy,
      reminder_24h, reminder_2h, reminder_15m, calendar_provider,
      quiet_hours_start, quiet_hours_end
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertDoctor = db.prepare(`
    INSERT INTO doctor_profiles (
      user_id, specialty, credentials, license_number, experience_years,
      consultation_fee, clinic_name, clinic_address, bio, languages,
      rating, review_count, slot_duration_min, working_days,
      work_start, work_end, break_start, break_end, telehealth_enabled
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Patients
  insertUser.run('pat-1', 'patient', 'Aarav Sharma', 'aarav.sharma@caresync.demo', '+91 98765 43210', '#0d9488', 'Asia/Kolkata', nowIso);
  insertPatient.run(
    'pat-1',
    '1998-05-14',
    'Male',
    'O+',
    'Penicillin, Dust Mites',
    'Mild Seasonal Asthma',
    'Albuterol Inhaler (PRN), Vitamin D3 1000 IU',
    'Priya Sharma (Mother)',
    '+91 98765 11223',
    'Star Health Comprehensive',
    'SH-904821-IN',
    'Apollo Pharmacy - Indiranagar',
    1,
    1,
    1,
    'google',
    '22:30',
    '07:00'
  );

  insertUser.run('pat-2', 'patient', 'Maya Lin', 'maya.lin@caresync.demo', '+91 98111 22334', '#0284c7', 'Asia/Kolkata', nowIso);
  insertPatient.run(
    'pat-2',
    '1995-11-02',
    'Female',
    'A+',
    'Sulfa Drugs',
    'Migraine (Episodic)',
    'Sumatriptan 50mg (PRN), Magnesium Glycinate',
    'Daniel Lin (Brother)',
    '+91 98111 99887',
    'HDFC Ergo Optima',
    'HE-552310-BLR',
    'MedPlus Koramangala',
    1,
    1,
    0,
    'outlook',
    '23:00',
    '07:30'
  );

  // Doctors
  const doctors = [
    {
      id: 'doc-1',
      name: 'Dr. Elena Vance',
      email: 'elena.vance@caresync.demo',
      phone: '+91 80 4120 8801',
      color: '#0f766e',
      specialty: 'Cardiology',
      credentials: 'MD, DM (Cardiology), FACC',
      license: 'MCI-48291-KA',
      exp: 12,
      fee: 1200,
      clinic: 'CareSync Heart & Vascular Institute',
      address: '100 Feet Road, Indiranagar, Bengaluru',
      bio: 'Preventive cardiologist focused on hypertension, arrhythmia screening, and lifestyle-driven cardiovascular longevity.',
      languages: 'English, Hindi',
      rating: 4.9,
      reviews: 214,
      duration: 30,
      days: '[0,1,2,3,4,5,6]',
      start: '09:00',
      end: '17:30',
      bStart: '13:00',
      bEnd: '14:00',
      telehealth: 1,
    },
    {
      id: 'doc-2',
      name: 'Dr. Arjun Mehta',
      email: 'arjun.mehta@caresync.demo',
      phone: '+91 80 4120 8802',
      color: '#0369a1',
      specialty: 'Dermatology',
      credentials: 'MD (Dermatology), DDVL',
      license: 'MCI-59102-KA',
      exp: 9,
      fee: 900,
      clinic: 'Lumina Skin & Allergy Clinic',
      address: '4th Block, Koramangala, Bengaluru',
      bio: 'Specialist in clinical dermatology, eczema management, acne protocols, and digital dermoscopy.',
      languages: 'English, Hindi, Gujarati',
      rating: 4.8,
      reviews: 168,
      duration: 30,
      days: '[0,1,2,3,4,5,6]',
      start: '10:00',
      end: '18:00',
      bStart: '13:30',
      bEnd: '14:30',
      telehealth: 1,
    },
    {
      id: 'doc-3',
      name: 'Dr. Sophia Chen',
      email: 'sophia.chen@caresync.demo',
      phone: '+91 80 4120 8803',
      color: '#7c3aed',
      specialty: 'Neurology',
      credentials: 'MD, DM (Neurology)',
      license: 'MCI-61422-KA',
      exp: 11,
      fee: 1400,
      clinic: 'NeuroWell Center',
      address: 'Lavelle Road, Bengaluru',
      bio: 'Treats migraines, sleep disorders, and peripheral neuropathy with evidence-based holistic care plans.',
      languages: 'English, Mandarin',
      rating: 4.9,
      reviews: 142,
      duration: 30,
      days: '[1,2,3,4,5,6]',
      start: '09:30',
      end: '17:00',
      bStart: '13:00',
      bEnd: '14:00',
      telehealth: 1,
    },
    {
      id: 'doc-4',
      name: 'Dr. Rohan Nair',
      email: 'rohan.nair@caresync.demo',
      phone: '+91 80 4120 8804',
      color: '#059669',
      specialty: 'General Medicine',
      credentials: 'MBBS, MD (Internal Medicine)',
      license: 'MCI-33918-KA',
      exp: 14,
      fee: 700,
      clinic: 'CareSync Primary Care Hub',
      address: 'MG Road, Bengaluru',
      bio: 'Primary care physician managing chronic metabolic health, annual wellness checkups, and respiratory care.',
      languages: 'English, Malayalam, Hindi',
      rating: 4.8,
      reviews: 310,
      duration: 30,
      days: '[0,1,2,3,4,5,6]',
      start: '08:30',
      end: '18:00',
      bStart: '13:00',
      bEnd: '14:00',
      telehealth: 1,
    },
    {
      id: 'doc-5',
      name: 'Dr. Ananya Rao',
      email: 'ananya.rao@caresync.demo',
      phone: '+91 80 4120 8805',
      color: '#db2777',
      specialty: 'Pediatrics',
      credentials: 'MBBS, MD (Pediatrics)',
      license: 'MCI-70215-KA',
      exp: 8,
      fee: 850,
      clinic: 'BrightSteps Child Health',
      address: 'Jayanagar 3rd Block, Bengaluru',
      bio: 'Dedicated pediatrician offering immunization tracking, developmental milestones, and gentle acute care.',
      languages: 'English, Kannada, Telugu',
      rating: 4.9,
      reviews: 195,
      duration: 30,
      days: '[1,2,3,4,5,6]',
      start: '09:00',
      end: '16:30',
      bStart: '12:30',
      bEnd: '13:30',
      telehealth: 1,
    },
    {
      id: 'doc-6',
      name: 'Dr. Vikram Sethi',
      email: 'vikram.sethi@caresync.demo',
      phone: '+91 80 4120 8806',
      color: '#d97706',
      specialty: 'Orthopedics',
      credentials: 'MS (Orthopedics), Fellowship Sports Med',
      license: 'MCI-52819-KA',
      exp: 10,
      fee: 1100,
      clinic: 'ActiveMotion Spine & Joint Clinic',
      address: 'Whitefield Main Road, Bengaluru',
      bio: 'Sports injury recovery, posture rehabilitation, and minimally invasive joint care.',
      languages: 'English, Hindi, Punjabi',
      rating: 4.7,
      reviews: 129,
      duration: 30,
      days: '[1,2,3,4,5]',
      start: '10:00',
      end: '17:30',
      bStart: '13:30',
      bEnd: '14:30',
      telehealth: 0,
    },
  ];

  for (const d of doctors) {
    insertUser.run(d.id, 'doctor', d.name, d.email, d.phone, d.color, 'Asia/Kolkata', nowIso);
    insertDoctor.run(
      d.id, d.specialty, d.credentials, d.license, d.exp, d.fee, d.clinic, d.address,
      d.bio, d.languages, d.rating, d.reviews, d.duration, d.days,
      d.start, d.end, d.bStart, d.bEnd, d.telehealth
    );
  }

  // Appointments
  const insertAppt = db.prepare(`
    INSERT INTO appointments (
      id, patient_id, doctor_id, date, start_time, end_time, mode, status,
      reason, symptoms, doctor_notes, meeting_link, calendar_synced, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const appts = [
    {
      id: 'apt-101',
      patient: 'pat-1',
      doctor: 'doc-1',
      date: today,
      start: '15:00',
      end: '15:30',
      mode: 'telehealth',
      status: 'confirmed',
      reason: 'Annual Blood Pressure & ECG Review',
      symptoms: 'Occasional morning fatigue; home BP avg 124/80.',
      notes: '',
      link: 'https://meet.caresync.demo/apt-101',
      synced: 1,
    },
    {
      id: 'apt-102',
      patient: 'pat-1',
      doctor: 'doc-4',
      date: tomorrow,
      start: '10:30',
      end: '11:00',
      mode: 'in-person',
      status: 'confirmed',
      reason: 'Asthma Inhaler Refill & Spirometry',
      symptoms: 'Mild wheezing during early morning jogs.',
      notes: '',
      link: '',
      synced: 0,
    },
    {
      id: 'apt-103',
      patient: 'pat-1',
      doctor: 'doc-2',
      date: inTwoDays,
      start: '16:00',
      end: '16:30',
      mode: 'telehealth',
      status: 'pending',
      reason: 'Seasonal Skin Rash Follow-up',
      symptoms: 'Dry patches on forearms over the past 5 days.',
      notes: '',
      link: 'https://meet.caresync.demo/apt-103',
      synced: 0,
    },
    {
      id: 'apt-104',
      patient: 'pat-2',
      doctor: 'doc-1',
      date: tomorrow,
      start: '11:30',
      end: '12:00',
      mode: 'in-person',
      status: 'pending',
      reason: 'Palpitations Screening',
      symptoms: 'Intermittent fast heartbeat after caffeine.',
      notes: '',
      link: '',
      synced: 0,
    },
    {
      id: 'apt-105',
      patient: 'pat-1',
      doctor: 'doc-4',
      date: yesterday,
      start: '11:00',
      end: '11:30',
      mode: 'in-person',
      status: 'completed',
      reason: 'Comprehensive Lab Results Discussion',
      symptoms: 'Routine annual preventive labs.',
      notes: 'Vitamin D slightly low (22 ng/mL). Continue Vitamin D3 1000 IU daily for 8 weeks and recheck.',
      link: '',
      synced: 1,
    },
    {
      id: 'apt-106',
      patient: 'pat-2',
      doctor: 'doc-3',
      date: inFourDays,
      start: '14:30',
      end: '15:00',
      mode: 'telehealth',
      status: 'confirmed',
      reason: 'Migraine Prevention Check-in',
      symptoms: 'Frequency reduced to 1 episode this month.',
      notes: '',
      link: 'https://meet.caresync.demo/apt-106',
      synced: 1,
    },
  ];

  for (const a of appts) {
    insertAppt.run(
      a.id, a.patient, a.doctor, a.date, a.start, a.end, a.mode, a.status,
      a.reason, a.symptoms, a.notes, a.link, a.synced, nowIso, nowIso
    );
  }

  // Reminders
  const insertReminder = db.prepare(`
    INSERT INTO reminders (id, appointment_id, user_id, channel, offset_label, title, message, scheduled_for, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertReminder.run(
    'rem-1',
    'apt-101',
    'pat-1',
    'push',
    '2h',
    'Upcoming Telehealth Visit Today',
    'Dr. Elena Vance (Cardiology) at 15:00 today. Join link is ready in your dashboard.',
    `${today}T13:00:00`,
    'sent',
    nowIso
  );
  insertReminder.run(
    'rem-2',
    'apt-102',
    'pat-1',
    'email',
    '24h',
    '24-Hour Appointment Reminder',
    'Tomorrow at 10:30 with Dr. Rohan Nair at CareSync Primary Care Hub.',
    `${today}T10:30:00`,
    'pending',
    nowIso
  );
  insertReminder.run(
    'rem-3',
    'apt-104',
    'doc-1',
    'push',
    '24h',
    'New Patient Request Pending Review',
    'Maya Lin requested a Cardiology consultation tomorrow at 11:30.',
    `${today}T11:30:00`,
    'sent',
    nowIso
  );
}
