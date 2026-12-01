export interface DayHoursInput {
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  breakStart?: string | null;
  breakEnd?: string | null;
}

export interface BlockedWindowInput {
  startTime: string | null;
  endTime: string | null;
}

export interface ExistingBookingInput {
  startTime: string;
  endTime: string;
  status: string;
  staffId?: number | null;
}

export interface AvailableSlot {
  startTime: string;
  endTime: string;
  displayTime: string;
  remainingCapacity: number;
}

export interface ComputeSlotsParams {
  dateStr: string; // YYYY-MM-DD
  serviceDurationMinutes: number;
  dayHours: DayHoursInput | null;
  blockedWindows: BlockedWindowInput[];
  existingAppointments: ExistingBookingInput[];
  slotIntervalMinutes: number;
  concurrentCapacity: number;
  bookingNoticeHours: number;
  staffId?: number | null;
  now?: Date;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (
    Number.isNaN(h) ||
    Number.isNaN(m) ||
    h < 0 ||
    h > 23 ||
    m < 0 ||
    m > 59
  ) {
    throw new Error(`Invalid time string: ${hhmm}`);
  }
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatTimeDisplay(hhmm: string): string {
  const total = parseTimeToMinutes(hhmm);
  const hours24 = Math.floor(total / 60);
  const mins = total % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function formatNgn(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} mins`;
  }
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) {
    return hrs === 1 ? '1 hr' : `${hrs} hrs`;
  }
  return `${hrs} hr${hrs > 1 ? 's' : ''} ${rem} mins`;
}

export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

const ACTIVE_BOOKING_STATUSES = new Set(['pending', 'confirmed', 'completed']);

export function computeAvailableSlots(params: ComputeSlotsParams): AvailableSlot[] {
  const {
    dateStr,
    serviceDurationMinutes,
    dayHours,
    blockedWindows,
    existingAppointments,
    slotIntervalMinutes,
    concurrentCapacity,
    bookingNoticeHours,
    staffId = null,
    now = new Date(),
  } = params;

  if (!dayHours || !dayHours.isOpen || serviceDurationMinutes <= 0) {
    return [];
  }

  // Full day block check
  if (blockedWindows.some((b) => !b.startTime || !b.endTime)) {
    return [];
  }

  const openMinutes = parseTimeToMinutes(dayHours.openTime);
  const closeMinutes = parseTimeToMinutes(dayHours.closeTime);
  if (openMinutes >= closeMinutes) {
    return [];
  }

  const breakRange =
    dayHours.breakStart && dayHours.breakEnd
      ? {
          start: parseTimeToMinutes(dayHours.breakStart),
          end: parseTimeToMinutes(dayHours.breakEnd),
        }
      : null;

  const parsedBlocks = blockedWindows
    .filter((b): b is { startTime: string; endTime: string } => Boolean(b.startTime && b.endTime))
    .map((b) => ({
      start: parseTimeToMinutes(b.startTime),
      end: parseTimeToMinutes(b.endTime),
    }));

  const relevantBookings = existingAppointments
    .filter((appt) => ACTIVE_BOOKING_STATUSES.has(appt.status))
    .filter((appt) => (staffId ? appt.staffId === staffId : true))
    .map((appt) => ({
      start: parseTimeToMinutes(appt.startTime),
      end: parseTimeToMinutes(appt.endTime),
    }));

  const effectiveCapacity = staffId ? 1 : Math.max(1, concurrentCapacity);
  const interval = Math.max(15, slotIntervalMinutes);
  const noticeThresholdMs = now.getTime() + Math.max(0, bookingNoticeHours) * 60 * 60 * 1000;

  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) {
    return [];
  }

  const available: AvailableSlot[] = [];

  for (
    let slotStart = openMinutes;
    slotStart + serviceDurationMinutes <= closeMinutes;
    slotStart += interval
  ) {
    const slotEnd = slotStart + serviceDurationMinutes;

    // Notice period check against local calendar date/time
    const slotDateObj = new Date(
      year,
      month - 1,
      day,
      Math.floor(slotStart / 60),
      slotStart % 60,
      0,
      0,
    );
    if (slotDateObj.getTime() < noticeThresholdMs) {
      continue;
    }

    // Break check
    if (breakRange && intervalsOverlap(slotStart, slotEnd, breakRange.start, breakRange.end)) {
      continue;
    }

    // Blocked window check
    if (parsedBlocks.some((b) => intervalsOverlap(slotStart, slotEnd, b.start, b.end))) {
      continue;
    }

    // Existing booking overlap check
    const overlappingCount = relevantBookings.filter((b) =>
      intervalsOverlap(slotStart, slotEnd, b.start, b.end),
    ).length;

    const remainingCapacity = effectiveCapacity - overlappingCount;
    if (remainingCapacity <= 0) {
      continue;
    }

    const startTime = minutesToTime(slotStart);
    const endTime = minutesToTime(slotEnd);
    available.push({
      startTime,
      endTime,
      displayTime: formatTimeDisplay(startTime),
      remainingCapacity,
    });
  }

  return available;
}

export function canCustomerModifyAppointment(params: {
  appointmentDate: string;
  startTime: string;
  status: string;
  cancellationNoticeHours: number;
  now?: Date;
}): { allowed: boolean; reason?: string } {
  const {
    appointmentDate,
    startTime,
    status,
    cancellationNoticeHours,
    now = new Date(),
  } = params;

  if (status !== 'pending' && status !== 'confirmed') {
    return {
      allowed: false,
      reason: `Appointments with status "${status}" can no longer be modified.`,
    };
  }

  const [year, month, day] = appointmentDate.split('-').map(Number);
  const startMins = parseTimeToMinutes(startTime);
  const apptDate = new Date(
    year,
    month - 1,
    day,
    Math.floor(startMins / 60),
    startMins % 60,
    0,
    0,
  );

  const minModifyTime = now.getTime() + cancellationNoticeHours * 60 * 60 * 1000;
  if (apptDate.getTime() < minModifyTime) {
    return {
      allowed: false,
      reason: `Changes must be made at least ${cancellationNoticeHours} hours before your scheduled time.`,
    };
  }

  return { allowed: true };
}
