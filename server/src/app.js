import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import { buildCalendarLinks, buildIcsCalendar } from './ics.js';
import { generateDoctorSlots, minutesToTime, timeToMinutes } from './slots.js';

function enrichAppointment(row) {
  const appt = { ...row, calendar_synced: Boolean(row.calendar_synced) };
  appt.calendar_links = buildCalendarLinks(appt);
  return appt;
}

const APPOINTMENT_SELECT = `
  SELECT
    a.*,
    p.name AS patient_name,
    p.email AS patient_email,
    p.phone AS patient_phone,
    p.avatar_color AS patient_color,
    pp.blood_group AS patient_blood_group,
    pp.allergies AS patient_allergies,
    d.name AS doctor_name,
    d.email AS doctor_email,
    d.phone AS doctor_phone,
    d.avatar_color AS doctor_color,
    dp.specialty AS specialty,
    dp.credentials AS doctor_credentials,
    dp.clinic_name AS clinic_name,
    dp.clinic_address AS clinic_address,
    dp.consultation_fee AS consultation_fee
  FROM appointments a
  JOIN users p ON a.patient_id = p.id
  LEFT JOIN patient_profiles pp ON pp.user_id = p.id
  JOIN users d ON a.doctor_id = d.id
  JOIN doctor_profiles dp ON dp.user_id = d.id
`;

export function createApp(db) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'CareSync API', timestamp: new Date().toISOString() });
  });

  // List demo users for login / role switcher
  app.get('/api/users', (_req, res) => {
    const users = db.prepare(`
      SELECT u.*, dp.specialty, dp.clinic_name, pp.blood_group
      FROM users u
      LEFT JOIN doctor_profiles dp ON dp.user_id = u.id
      LEFT JOIN patient_profiles pp ON pp.user_id = u.id
      ORDER BY u.role ASC, u.name ASC
    `).all();
    res.json({ users });
  });

  // Register a new Patient or Doctor
  app.post('/api/auth/register', (req, res) => {
    const { role, name, email, phone, specialty, clinic_name, clinic_address, blood_group } = req.body || {};
    if (!role || !['patient', 'doctor'].includes(role) || !name?.trim() || !email?.trim()) {
      return res.status(400).json({ error: 'Role, name, and email are required.' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(email.trim());
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const id = `${role === 'doctor' ? 'doc' : 'pat'}-${crypto.randomUUID().slice(0, 8)}`;
    const nowIso = new Date().toISOString();
    const palette = ['#0d9488', '#0284c7', '#7c3aed', '#059669', '#db2777', '#d97706'];
    const color = palette[Math.floor(Math.random() * palette.length)];

    db.prepare(`
      INSERT INTO users (id, role, name, email, phone, avatar_color, timezone, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'Asia/Kolkata', ?)
    `).run(id, role, name.trim(), email.trim(), phone?.trim() || '+91 90000 00000', color, nowIso);

    if (role === 'patient') {
      db.prepare(`INSERT INTO patient_profiles (user_id, blood_group) VALUES (?, ?)`).run(id, blood_group || 'O+');
    } else {
      db.prepare(`
        INSERT INTO doctor_profiles (
          user_id, specialty, credentials, license_number, clinic_name, clinic_address, bio
        ) VALUES (?, ?, 'MBBS, MD', ?, ?, ?, ?)
      `).run(
        id,
        specialty || 'General Medicine',
        `MCI-${Math.floor(10000 + Math.random() * 89999)}`,
        clinic_name || 'CareSync Partner Clinic',
        clinic_address || 'Bengaluru Medical Hub',
        'Committed to patient-first, evidence-based medical care.'
      );
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    res.status(201).json({ user });
  });

  // List doctors with optional search / specialty / telehealth filters
  app.get('/api/doctors', (req, res) => {
    const { specialty, search, telehealth } = req.query;
    const conditions = ["u.role = 'doctor'"];
    const params = [];

    if (specialty && specialty !== 'All') {
      conditions.push('dp.specialty = ?');
      params.push(specialty);
    }
    if (telehealth === 'true') {
      conditions.push('dp.telehealth_enabled = 1');
    }
    if (search && String(search).trim()) {
      const q = `%${String(search).trim().toLowerCase()}%`;
      conditions.push('(LOWER(u.name) LIKE ? OR LOWER(dp.specialty) LIKE ? OR LOWER(dp.clinic_name) LIKE ?)');
      params.push(q, q, q);
    }

    const rows = db.prepare(`
      SELECT u.id, u.name, u.email, u.phone, u.avatar_color, u.timezone, dp.*
      FROM users u
      JOIN doctor_profiles dp ON dp.user_id = u.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY dp.rating DESC, u.name ASC
    `).all(...params);

    const doctors = rows.map((r) => ({
      ...r,
      telehealth_enabled: Boolean(r.telehealth_enabled),
      working_days: JSON.parse(r.working_days || '[1,2,3,4,5]'),
    }));

    res.json({ doctors });
  });

  // Get available slots for a doctor on a given date
  app.get('/api/doctors/:id/slots', (req, res) => {
    const { id } = req.params;
    const dateStr = req.query.date;
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr))) {
      return res.status(400).json({ error: 'Valid date query param (YYYY-MM-DD) is required.' });
    }

    const doc = db.prepare('SELECT * FROM doctor_profiles WHERE user_id = ?').get(id);
    if (!doc) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }

    const booked = db.prepare(`
      SELECT start_time, end_time, status
      FROM appointments
      WHERE doctor_id = ? AND date = ? AND status != 'cancelled'
    `).all(id, String(dateStr));

    const slots = generateDoctorSlots(doc, String(dateStr), booked);
    res.json({ doctorId: id, date: String(dateStr), slotDurationMin: doc.slot_duration_min, slots });
  });

  // Get appointments for a user (patient or doctor)
  app.get('/api/appointments', (req, res) => {
    const { userId, role, status } = req.query;
    const conditions = [];
    const params = [];

    if (userId) {
      if (role === 'doctor') {
        conditions.push('a.doctor_id = ?');
      } else if (role === 'patient') {
        conditions.push('a.patient_id = ?');
      } else {
        conditions.push('(a.patient_id = ? OR a.doctor_id = ?)');
        params.push(userId);
      }
      params.push(userId);
    }
    if (status && status !== 'all') {
      conditions.push('a.status = ?');
      params.push(status);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db.prepare(`
      ${APPOINTMENT_SELECT}
      ${whereClause}
      ORDER BY a.date ASC, a.start_time ASC
    `).all(...params);

    res.json({ appointments: rows.map(enrichAppointment) });
  });

  // Create a new appointment + schedule automatic reminders
  app.post('/api/appointments', (req, res) => {
    const { patientId, doctorId, date, startTime, mode, reason, symptoms } = req.body || {};

    if (!patientId || !doctorId || !date || !startTime || !reason?.trim()) {
      return res.status(400).json({ error: 'patientId, doctorId, date, startTime, and reason are required.' });
    }

    const doc = db.prepare('SELECT * FROM doctor_profiles WHERE user_id = ?').get(doctorId);
    const patUser = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'patient'").get(patientId);
    const docUser = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'doctor'").get(doctorId);
    if (!doc || !patUser || !docUser) {
      return res.status(404).json({ error: 'Patient or doctor not found.' });
    }

    const visitMode = mode === 'telehealth' ? 'telehealth' : 'in-person';
    if (visitMode === 'telehealth' && !doc.telehealth_enabled) {
      return res.status(400).json({ error: 'This doctor only accepts in-person appointments.' });
    }

    const duration = Number(doc.slot_duration_min) || 30;
    const startMin = timeToMinutes(startTime);
    const endTime = minutesToTime(startMin + duration);

    // Check overlap
    const conflict = db.prepare(`
      SELECT id, start_time, end_time FROM appointments
      WHERE doctor_id = ? AND date = ? AND status != 'cancelled'
    `).all(doctorId, date).some((b) => {
      const bStart = timeToMinutes(b.start_time);
      const bEnd = timeToMinutes(b.end_time);
      return startMin < bEnd && startMin + duration > bStart;
    });

    if (conflict) {
      return res.status(409).json({ error: 'Selected time slot is already booked. Please choose another time.' });
    }

    const id = `apt-${crypto.randomUUID().slice(0, 6)}`;
    const nowIso = new Date().toISOString();
    const meetingLink = visitMode === 'telehealth' ? `https://meet.caresync.demo/${id}` : '';

    db.prepare(`
      INSERT INTO appointments (
        id, patient_id, doctor_id, date, start_time, end_time, mode, status,
        reason, symptoms, doctor_notes, meeting_link, calendar_synced, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, '', ?, 0, ?, ?)
    `).run(id, patientId, doctorId, date, startTime, endTime, visitMode, reason.trim(), symptoms?.trim() || '', meetingLink, nowIso, nowIso);

    // Auto-create reminders based on patient preferences
    const patPrefs = db.prepare('SELECT * FROM patient_profiles WHERE user_id = ?').get(patientId);
    const insertRem = db.prepare(`
      INSERT INTO reminders (id, appointment_id, user_id, channel, offset_label, title, message, scheduled_for, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const apptDateTime = new Date(`${date}T${startTime}:00`);
    const createOffsetReminder = (offsetHours, label, channel) => {
      const sched = new Date(apptDateTime.getTime() - offsetHours * 3600 * 1000).toISOString();
      insertRem.run(
        `rem-${crypto.randomUUID().slice(0, 8)}`,
        id,
        patientId,
        channel,
        label,
        `Appointment Reminder (${label})`,
        `${docUser.name} (${doc.specialty}) on ${date} at ${startTime} (${visitMode}).`,
        sched,
        'pending',
        nowIso
      );
    };

    if (!patPrefs || patPrefs.reminder_24h) createOffsetReminder(24, '24h', 'email');
    if (!patPrefs || patPrefs.reminder_2h) createOffsetReminder(2, '2h', 'sms');
    if (!patPrefs || patPrefs.reminder_15m) createOffsetReminder(0.25, '15m', 'push');

    // Notify doctor of new booking request
    insertRem.run(
      `rem-${crypto.randomUUID().slice(0, 8)}`,
      id,
      doctorId,
      'push',
      'instant',
      'New Appointment Request',
      `${patUser.name} booked ${date} at ${startTime} (${visitMode}) — ${reason.trim()}`,
      nowIso,
      'sent',
      nowIso
    );

    const created = db.prepare(`${APPOINTMENT_SELECT} WHERE a.id = ?`).get(id);
    res.status(201).json({ appointment: enrichAppointment(created) });
  });

  // Update appointment status, reschedule, doctor_notes, or calendar_synced
  app.patch('/api/appointments/:id', (req, res) => {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    const { status, date, startTime, doctor_notes, calendar_synced } = req.body || {};
    let nextDate = existing.date;
    let nextStart = existing.start_time;
    let nextEnd = existing.end_time;

    if (date && startTime && (date !== existing.date || startTime !== existing.start_time)) {
      const doc = db.prepare('SELECT slot_duration_min FROM doctor_profiles WHERE user_id = ?').get(existing.doctor_id);
      const duration = Number(doc?.slot_duration_min) || 30;
      const startMin = timeToMinutes(startTime);
      const endMin = startMin + duration;

      const conflict = db.prepare(`
        SELECT id, start_time, end_time FROM appointments
        WHERE doctor_id = ? AND date = ? AND id != ? AND status != 'cancelled'
      `).all(existing.doctor_id, date, id).some((b) => {
        const bStart = timeToMinutes(b.start_time);
        const bEnd = timeToMinutes(b.end_time);
        return startMin < bEnd && endMin > bStart;
      });

      if (conflict) {
        return res.status(409).json({ error: 'Reschedule slot conflicts with another appointment.' });
      }

      nextDate = date;
      nextStart = startTime;
      nextEnd = minutesToTime(endMin);
    }

    const validStatuses = ['pending', 'confirmed', 'completed', 'cancelled'];
    const nextStatus = status && validStatuses.includes(status) ? status : existing.status;
    const nextNotes = doctor_notes !== undefined ? String(doctor_notes) : existing.doctor_notes;
    const nextSynced = calendar_synced !== undefined ? (calendar_synced ? 1 : 0) : existing.calendar_synced;
    const nowIso = new Date().toISOString();

    db.prepare(`
      UPDATE appointments
      SET date = ?, start_time = ?, end_time = ?, status = ?, doctor_notes = ?, calendar_synced = ?, updated_at = ?
      WHERE id = ?
    `).run(nextDate, nextStart, nextEnd, nextStatus, nextNotes, nextSynced, nowIso, id);

    // Notify patient on status change or reschedule
    if (nextStatus !== existing.status || nextDate !== existing.date || nextStart !== existing.start_time) {
      const docUser = db.prepare('SELECT name FROM users WHERE id = ?').get(existing.doctor_id);
      const actionText =
        nextDate !== existing.date || nextStart !== existing.start_time
          ? `rescheduled to ${nextDate} at ${nextStart}`
          : `marked as ${nextStatus}`;
      db.prepare(`
        INSERT INTO reminders (id, appointment_id, user_id, channel, offset_label, title, message, scheduled_for, status, created_at)
        VALUES (?, ?, ?, 'push', 'instant', ?, ?, ?, 'sent', ?)
      `).run(
        `rem-${crypto.randomUUID().slice(0, 8)}`,
        id,
        existing.patient_id,
        `Appointment ${nextStatus === 'confirmed' ? 'Confirmed' : 'Updated'}`,
        `Your visit with ${docUser?.name || 'your doctor'} was ${actionText}.`,
        nowIso,
        nowIso
      );
    }

    const updated = db.prepare(`${APPOINTMENT_SELECT} WHERE a.id = ?`).get(id);
    res.json({ appointment: enrichAppointment(updated) });
  });

  // Download single appointment .ics
  app.get('/api/appointments/:id/ics', (req, res) => {
    const row = db.prepare(`${APPOINTMENT_SELECT} WHERE a.id = ?`).get(req.params.id);
    if (!row) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }
    db.prepare('UPDATE appointments SET calendar_synced = 1 WHERE id = ?').run(row.id);
    const ics = buildIcsCalendar([row], `CareSync - ${row.doctor_name}`);
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="caresync-${row.id}.ics"`);
    res.send(ics);
  });

  // Full personal iCal feed
  app.get('/api/calendar/feed.ics', (req, res) => {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({ error: 'userId query param is required.' });
    }
    const rows = db.prepare(`
      ${APPOINTMENT_SELECT}
      WHERE (a.patient_id = ? OR a.doctor_id = ?) AND a.status != 'cancelled'
      ORDER BY a.date ASC, a.start_time ASC
    `).all(userId, userId);

    const ics = buildIcsCalendar(rows, 'CareSync Personal Schedule');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="caresync-schedule-${userId}.ics"`);
    res.send(ics);
  });

  // Reminders
  app.get('/api/reminders', (req, res) => {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({ error: 'userId is required.' });
    }
    const reminders = db.prepare(`
      SELECT r.*, a.date AS appointment_date, a.start_time AS appointment_time, a.mode AS appointment_mode
      FROM reminders r
      LEFT JOIN appointments a ON a.id = r.appointment_id
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC
    `).all(userId);
    res.json({ reminders });
  });

  app.post('/api/reminders/trigger', (req, res) => {
    const { userId, appointmentId, channel = 'push' } = req.body || {};
    if (!userId) {
      return res.status(400).json({ error: 'userId is required.' });
    }

    let appt = null;
    if (appointmentId) {
      appt = db.prepare(`${APPOINTMENT_SELECT} WHERE a.id = ?`).get(appointmentId);
    } else {
      appt = db.prepare(`
        ${APPOINTMENT_SELECT}
        WHERE (a.patient_id = ? OR a.doctor_id = ?) AND a.status IN ('confirmed', 'pending')
        ORDER BY a.date ASC, a.start_time ASC
        LIMIT 1
      `).get(userId, userId);
    }

    if (!appt) {
      return res.status(404).json({ error: 'No upcoming appointment found to trigger a reminder.' });
    }

    const nowIso = new Date().toISOString();
    const id = `rem-${crypto.randomUUID().slice(0, 8)}`;
    const title = `Live Reminder (${channel.toUpperCase()})`;
    const message = `${appt.doctor_name} (${appt.specialty}) with ${appt.patient_name} on ${appt.date} at ${appt.start_time} (${appt.mode}).`;

    db.prepare(`
      INSERT INTO reminders (id, appointment_id, user_id, channel, offset_label, title, message, scheduled_for, status, created_at)
      VALUES (?, ?, ?, ?, 'instant', ?, ?, ?, 'sent', ?)
    `).run(id, appt.id, userId, channel, title, message, nowIso, nowIso);

    const created = db.prepare('SELECT * FROM reminders WHERE id = ?').get(id);
    res.status(201).json({ reminder: created });
  });

  app.patch('/api/reminders/:id', (req, res) => {
    const { id } = req.params;
    const { status } = req.body || {};
    const valid = ['pending', 'sent', 'read', 'snoozed'];
    if (!valid.includes(status)) {
      return res.status(400).json({ error: 'Invalid reminder status.' });
    }
    const existing = db.prepare('SELECT * FROM reminders WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }
    db.prepare('UPDATE reminders SET status = ? WHERE id = ?').run(status, id);
    const updated = db.prepare('SELECT * FROM reminders WHERE id = ?').get(id);
    res.json({ reminder: updated });
  });

  // Get & update user profiles
  app.get('/api/profiles/:userId', (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (user.role === 'patient') {
      const profile = db.prepare('SELECT * FROM patient_profiles WHERE user_id = ?').get(user.id);
      return res.json({
        user,
        profile: profile
          ? {
              ...profile,
              reminder_24h: Boolean(profile.reminder_24h),
              reminder_2h: Boolean(profile.reminder_2h),
              reminder_15m: Boolean(profile.reminder_15m),
            }
          : null,
      });
    }

    const profile = db.prepare('SELECT * FROM doctor_profiles WHERE user_id = ?').get(user.id);
    return res.json({
      user,
      profile: profile
        ? {
            ...profile,
            working_days: JSON.parse(profile.working_days || '[1,2,3,4,5]'),
            telehealth_enabled: Boolean(profile.telehealth_enabled),
          }
        : null,
    });
  });

  app.put('/api/profiles/:userId', (req, res) => {
    const { userId } = req.params;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const { user: userData = {}, profile: profileData = {} } = req.body || {};

    db.prepare(`
      UPDATE users SET name = ?, phone = ?, timezone = ? WHERE id = ?
    `).run(
      userData.name?.trim() || user.name,
      userData.phone?.trim() || user.phone,
      userData.timezone?.trim() || user.timezone,
      userId
    );

    if (user.role === 'patient') {
      const curr = db.prepare('SELECT * FROM patient_profiles WHERE user_id = ?').get(userId) || {};
      db.prepare(`
        UPDATE patient_profiles SET
          date_of_birth = ?, gender = ?, blood_group = ?, allergies = ?,
          chronic_conditions = ?, medications = ?, emergency_contact_name = ?,
          emergency_contact_phone = ?, insurance_provider = ?, insurance_policy_no = ?,
          preferred_pharmacy = ?, reminder_24h = ?, reminder_2h = ?, reminder_15m = ?,
          calendar_provider = ?, quiet_hours_start = ?, quiet_hours_end = ?
        WHERE user_id = ?
      `).run(
        profileData.date_of_birth ?? curr.date_of_birth ?? '',
        profileData.gender ?? curr.gender ?? '',
        profileData.blood_group ?? curr.blood_group ?? '',
        profileData.allergies ?? curr.allergies ?? '',
        profileData.chronic_conditions ?? curr.chronic_conditions ?? '',
        profileData.medications ?? curr.medications ?? '',
        profileData.emergency_contact_name ?? curr.emergency_contact_name ?? '',
        profileData.emergency_contact_phone ?? curr.emergency_contact_phone ?? '',
        profileData.insurance_provider ?? curr.insurance_provider ?? '',
        profileData.insurance_policy_no ?? curr.insurance_policy_no ?? '',
        profileData.preferred_pharmacy ?? curr.preferred_pharmacy ?? '',
        profileData.reminder_24h !== undefined ? (profileData.reminder_24h ? 1 : 0) : curr.reminder_24h ?? 1,
        profileData.reminder_2h !== undefined ? (profileData.reminder_2h ? 1 : 0) : curr.reminder_2h ?? 1,
        profileData.reminder_15m !== undefined ? (profileData.reminder_15m ? 1 : 0) : curr.reminder_15m ?? 1,
        profileData.calendar_provider ?? curr.calendar_provider ?? 'google',
        profileData.quiet_hours_start ?? curr.quiet_hours_start ?? '22:00',
        profileData.quiet_hours_end ?? curr.quiet_hours_end ?? '07:00',
        userId
      );
    } else {
      const curr = db.prepare('SELECT * FROM doctor_profiles WHERE user_id = ?').get(userId) || {};
      const workingDaysJson = Array.isArray(profileData.working_days)
        ? JSON.stringify(profileData.working_days)
        : curr.working_days || '[1,2,3,4,5]';

      db.prepare(`
        UPDATE doctor_profiles SET
          specialty = ?, credentials = ?, experience_years = ?, consultation_fee = ?,
          clinic_name = ?, clinic_address = ?, bio = ?, languages = ?,
          slot_duration_min = ?, working_days = ?, work_start = ?, work_end = ?,
          break_start = ?, break_end = ?, telehealth_enabled = ?
        WHERE user_id = ?
      `).run(
        profileData.specialty ?? curr.specialty,
        profileData.credentials ?? curr.credentials,
        Number(profileData.experience_years ?? curr.experience_years ?? 5),
        Number(profileData.consultation_fee ?? curr.consultation_fee ?? 800),
        profileData.clinic_name ?? curr.clinic_name,
        profileData.clinic_address ?? curr.clinic_address,
        profileData.bio ?? curr.bio,
        profileData.languages ?? curr.languages,
        Number(profileData.slot_duration_min ?? curr.slot_duration_min ?? 30),
        workingDaysJson,
        profileData.work_start ?? curr.work_start ?? '09:00',
        profileData.work_end ?? curr.work_end ?? '17:00',
        profileData.break_start ?? curr.break_start ?? '13:00',
        profileData.break_end ?? curr.break_end ?? '14:00',
        profileData.telehealth_enabled !== undefined ? (profileData.telehealth_enabled ? 1 : 0) : curr.telehealth_enabled ?? 1,
        userId
      );
    }

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const rawProfile =
      updatedUser.role === 'patient'
        ? db.prepare('SELECT * FROM patient_profiles WHERE user_id = ?').get(userId)
        : db.prepare('SELECT * FROM doctor_profiles WHERE user_id = ?').get(userId);

    const formattedProfile =
      updatedUser.role === 'patient'
        ? {
            ...rawProfile,
            reminder_24h: Boolean(rawProfile.reminder_24h),
            reminder_2h: Boolean(rawProfile.reminder_2h),
            reminder_15m: Boolean(rawProfile.reminder_15m),
          }
        : {
            ...rawProfile,
            working_days: JSON.parse(rawProfile.working_days || '[1,2,3,4,5]'),
            telehealth_enabled: Boolean(rawProfile.telehealth_enabled),
          };

    res.json({ user: updatedUser, profile: formattedProfile });
  });

  return app;
}
