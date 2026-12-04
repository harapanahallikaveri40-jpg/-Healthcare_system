import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { initDatabase } from '../src/db.js';
import { createApp } from '../src/app.js';

function startTestServer() {
  const db = initDatabase(':memory:');
  const app = createApp(db);
  const server = http.createServer(app);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise((res) => {
            server.close(() => {
              db.close();
              res();
            });
          }),
      });
    });
  });
}

test('CareSync API end-to-end flow: doctors, slots, booking, conflict check, ICS, reminders, profile', async () => {
  const srv = await startTestServer();
  try {
    // 1. Health & Doctors
    const docRes = await fetch(`${srv.baseUrl}/api/doctors?specialty=Cardiology`);
    assert.equal(docRes.status, 200);
    const docData = await docRes.json();
    assert.ok(docData.doctors.length >= 1);
    const cardiologist = docData.doctors[0];

    // 2. Get available slots for a future weekday (next Monday)
    const d = new Date();
    d.setDate(d.getDate() + 10);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    const futureDate = d.toISOString().slice(0, 10);

    const slotsRes = await fetch(`${srv.baseUrl}/api/doctors/${cardiologist.id}/slots?date=${futureDate}`);
    assert.equal(slotsRes.status, 200);
    const slotsData = await slotsRes.json();
    const openSlot = slotsData.slots.find((s) => s.available);
    assert.ok(openSlot, 'Expected at least one open slot');

    // 3. Book an appointment
    const bookRes = await fetch(`${srv.baseUrl}/api/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patientId: 'pat-1',
        doctorId: cardiologist.id,
        date: futureDate,
        startTime: openSlot.startTime,
        mode: 'telehealth',
        reason: 'Follow-up ECG consultation',
        symptoms: 'None',
      }),
    });
    assert.equal(bookRes.status, 201);
    const bookData = await bookRes.json();
    assert.equal(bookData.appointment.status, 'pending');
    assert.ok(bookData.appointment.calendar_links.google.includes('calendar.google.com'));

    // 4. Double-booking same slot must return 409 Conflict
    const conflictRes = await fetch(`${srv.baseUrl}/api/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patientId: 'pat-2',
        doctorId: cardiologist.id,
        date: futureDate,
        startTime: openSlot.startTime,
        mode: 'in-person',
        reason: 'Duplicate slot test',
      }),
    });
    assert.equal(conflictRes.status, 409);

    // 5. Confirm appointment
    const patchRes = await fetch(`${srv.baseUrl}/api/appointments/${bookData.appointment.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'confirmed', doctor_notes: 'Bring prior ECG report' }),
    });
    assert.equal(patchRes.status, 200);
    const patchData = await patchRes.json();
    assert.equal(patchData.appointment.status, 'confirmed');

    // 6. Export valid .ics calendar file
    const icsRes = await fetch(`${srv.baseUrl}/api/appointments/${bookData.appointment.id}/ics`);
    assert.equal(icsRes.status, 200);
    const icsText = await icsRes.text();
    assert.ok(icsText.includes('BEGIN:VCALENDAR'));
    assert.ok(icsText.includes('BEGIN:VEVENT'));
    assert.ok(icsText.includes('BEGIN:VALARM'));

    // 7. Trigger live reminder & mark as read
    const remRes = await fetch(`${srv.baseUrl}/api/reminders/trigger`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'pat-1', appointmentId: bookData.appointment.id, channel: 'sms' }),
    });
    assert.equal(remRes.status, 201);
    const remData = await remRes.json();
    assert.equal(remData.reminder.channel, 'sms');

    // 8. Update patient profile
    const profRes = await fetch(`${srv.baseUrl}/api/profiles/pat-1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user: { name: 'Aarav Sharma', phone: '+91 98765 00001' },
        profile: { blood_group: 'O+', allergies: 'Penicillin', reminder_15m: true },
      }),
    });
    assert.equal(profRes.status, 200);
    const profData = await profRes.json();
    assert.equal(profData.user.phone, '+91 98765 00001');
  } finally {
    await srv.close();
  }
});
