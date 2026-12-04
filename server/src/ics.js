function escapeIcsText(str = '') {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsDateTime(dateStr, timeStr) {
  const [y, m, d] = dateStr.split('-');
  const [hh, mm] = timeStr.split(':');
  return `${y}${m}${d}T${hh}${mm}00`;
}

function formatUtcStamp(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildIcsEvent(appointment) {
  const dtStart = toIcsDateTime(appointment.date, appointment.start_time);
  const dtEnd = toIcsDateTime(appointment.date, appointment.end_time);
  const stamp = formatUtcStamp();
  const location =
    appointment.mode === 'telehealth'
      ? appointment.meeting_link || 'CareSync Video Consultation'
      : `${appointment.clinic_name}, ${appointment.clinic_address}`;

  const summary = `Medical Appointment: ${appointment.doctor_name} (${appointment.specialty})`;
  const descriptionLines = [
    `Patient: ${appointment.patient_name}`,
    `Doctor: ${appointment.doctor_name} (${appointment.specialty})`,
    `Mode: ${appointment.mode === 'telehealth' ? 'Video Telehealth' : 'In-Person Clinic'}`,
    `Reason: ${appointment.reason}`,
    appointment.symptoms ? `Symptoms/Notes: ${appointment.symptoms}` : '',
    appointment.meeting_link ? `Video Link: ${appointment.meeting_link}` : '',
  ].filter(Boolean);

  return [
    'BEGIN:VEVENT',
    `UID:${appointment.id}@caresync.health`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join('\n'))}`,
    `LOCATION:${escapeIcsText(location)}`,
    `STATUS:${appointment.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Reminder: ${summary}`)}`,
    'END:VALARM',
    'END:VEVENT',
  ].join('\r\n');
}

export function buildIcsCalendar(appointments, calName = 'CareSync Appointments') {
  const events = appointments.map(buildIcsEvent).join('\r\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CareSync//Healthcare Appointment System//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
    events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function buildCalendarLinks(appointment) {
  const start = toIcsDateTime(appointment.date, appointment.start_time);
  const end = toIcsDateTime(appointment.date, appointment.end_time);
  const title = `${appointment.doctor_name} — ${appointment.specialty} Consultation`;
  const location =
    appointment.mode === 'telehealth'
      ? appointment.meeting_link || 'CareSync Video Telehealth'
      : `${appointment.clinic_name}, ${appointment.clinic_address}`;
  const details = `CareSync Appointment (${appointment.mode})\nReason: ${appointment.reason}\nPatient: ${appointment.patient_name}`;

  const googleParams = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${start}/${end}`,
    details,
    location,
  });

  const outlookStart = `${appointment.date}T${appointment.start_time}:00`;
  const outlookEnd = `${appointment.date}T${appointment.end_time}:00`;
  const outlookParams = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: title,
    startdt: outlookStart,
    enddt: outlookEnd,
    body: details,
    location,
  });

  return {
    google: `https://calendar.google.com/calendar/render?${googleParams.toString()}`,
    outlook: `https://outlook.live.com/calendar/0/deeplink/compose?${outlookParams.toString()}`,
    ics: `/api/appointments/${appointment.id}/ics`,
  };
}
