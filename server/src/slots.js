export function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes) {
  const h = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const m = String(totalMinutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function generateDoctorSlots(doctorProfile, dateStr, bookedAppointments, now = new Date()) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetDate = new Date(y, m - 1, d);
  const dayOfWeek = targetDate.getDay(); // 0 = Sun ... 6 = Sat

  let workingDays = [1, 2, 3, 4, 5];
  try {
    workingDays = JSON.parse(doctorProfile.working_days);
  } catch {
    workingDays = [1, 2, 3, 4, 5];
  }

  if (!workingDays.includes(dayOfWeek)) {
    return [];
  }

  const duration = Number(doctorProfile.slot_duration_min) || 30;
  const startMin = timeToMinutes(doctorProfile.work_start || '09:00');
  const endMin = timeToMinutes(doctorProfile.work_end || '17:00');
  const breakStartMin = doctorProfile.break_start ? timeToMinutes(doctorProfile.break_start) : null;
  const breakEndMin = doctorProfile.break_end ? timeToMinutes(doctorProfile.break_end) : null;

  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const isToday = dateStr === todayStr;
  const currentMin = now.getHours() * 60 + now.getMinutes();

  const activeBookings = bookedAppointments.filter((a) => a.status !== 'cancelled');
  const slots = [];

  for (let t = startMin; t + duration <= endMin; t += duration) {
    const slotEnd = t + duration;

    // Skip lunch/break window
    if (breakStartMin !== null && breakEndMin !== null && t < breakEndMin && slotEnd > breakStartMin) {
      continue;
    }

    const startTime = minutesToTime(t);
    const endTime = minutesToTime(slotEnd);

    const isBooked = activeBookings.some((b) => {
      const bStart = timeToMinutes(b.start_time);
      const bEnd = timeToMinutes(b.end_time);
      return t < bEnd && slotEnd > bStart;
    });

    const isPast = isToday && t <= currentMin + 15;

    slots.push({
      startTime,
      endTime,
      available: !isBooked && !isPast,
      reason: isBooked ? 'booked' : isPast ? 'past' : 'open',
    });
  }

  return slots;
}
