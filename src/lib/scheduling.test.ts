import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAvailableSlots,
  canCustomerModifyAppointment,
  formatNgn,
  formatDuration,
  formatTimeDisplay,
  intervalsOverlap,
} from './scheduling';

test('formatNgn and formatDuration render luxury Nigerian pricing and durations cleanly', () => {
  assert.equal(formatNgn(45000), '₦45,000');
  assert.equal(formatNgn(12500), '₦12,500');
  assert.equal(formatDuration(45), '45 mins');
  assert.equal(formatDuration(60), '1 hr');
  assert.equal(formatDuration(90), '1 hr 30 mins');
  assert.equal(formatDuration(120), '2 hrs');
  assert.equal(formatTimeDisplay('09:00'), '9:00 AM');
  assert.equal(formatTimeDisplay('14:30'), '2:30 PM');
});

test('intervalsOverlap detects partial and exact overlaps without false positives on adjacent slots', () => {
  assert.equal(intervalsOverlap(540, 600, 600, 660), false); // 09:00-10:00 and 10:00-11:00
  assert.equal(intervalsOverlap(540, 630, 600, 660), true); // 09:00-10:30 overlaps 10:00-11:00
});

test('computeAvailableSlots excludes closed days, full-day blocks, breaks, and double-booked capacity', () => {
  const futureDate = '2030-05-15';
  const now = new Date(2030, 4, 14, 10, 0, 0);

  // Closed day
  assert.deepEqual(
    computeAvailableSlots({
      dateStr: futureDate,
      serviceDurationMinutes: 60,
      dayHours: { isOpen: false, openTime: '09:00', closeTime: '17:00' },
      blockedWindows: [],
      existingAppointments: [],
      slotIntervalMinutes: 60,
      concurrentCapacity: 1,
      bookingNoticeHours: 2,
      now,
    }),
    [],
  );

  // Full day blocked
  assert.deepEqual(
    computeAvailableSlots({
      dateStr: futureDate,
      serviceDurationMinutes: 60,
      dayHours: { isOpen: true, openTime: '09:00', closeTime: '17:00' },
      blockedWindows: [{ startTime: null, endTime: null }],
      existingAppointments: [],
      slotIntervalMinutes: 60,
      concurrentCapacity: 2,
      bookingNoticeHours: 2,
      now,
    }),
    [],
  );

  // Break 12:00-13:00, partial block 15:00-16:00, existing booking at 10:00-11:00 (capacity 1)
  // Plus one cancelled booking at 11:00-12:00 which should NOT block 11:00
  const slots = computeAvailableSlots({
    dateStr: futureDate,
    serviceDurationMinutes: 60,
    dayHours: {
      isOpen: true,
      openTime: '09:00',
      closeTime: '17:00',
      breakStart: '12:00',
      breakEnd: '13:00',
    },
    blockedWindows: [{ startTime: '15:00', endTime: '16:00' }],
    existingAppointments: [
      { startTime: '10:00', endTime: '11:00', status: 'confirmed' },
      { startTime: '11:00', endTime: '12:00', status: 'cancelled' },
    ],
    slotIntervalMinutes: 60,
    concurrentCapacity: 1,
    bookingNoticeHours: 2,
    now,
  });

  assert.deepEqual(
    slots.map((s) => s.startTime),
    ['09:00', '11:00', '13:00', '14:00', '16:00'],
  );
});

test('computeAvailableSlots enforces concurrent capacity and service duration boundaries', () => {
  const futureDate = '2030-05-15';
  const now = new Date(2030, 4, 14, 10, 0, 0);

  // Capacity 2: 09:00 has 1 confirmed booking, so 1 slot remains; 10:00 has 2 bookings so 10:00 is removed
  // Service duration 90 mins with closeTime 12:00 means last start is 10:30 (ends 12:00), 11:00 excluded
  const slots = computeAvailableSlots({
    dateStr: futureDate,
    serviceDurationMinutes: 90,
    dayHours: { isOpen: true, openTime: '09:00', closeTime: '12:00' },
    blockedWindows: [],
    existingAppointments: [
      { startTime: '09:00', endTime: '10:00', status: 'confirmed' },
      { startTime: '10:00', endTime: '11:30', status: 'pending' },
      { startTime: '10:00', endTime: '11:00', status: 'confirmed' },
    ],
    slotIntervalMinutes: 30,
    concurrentCapacity: 2,
    bookingNoticeHours: 2,
    now,
  });

  // 09:00-10:30 overlaps the 10:00 bookings (2 overlapping bookings -> capacity 0!)
  // Wait: 09:00-10:30 overlaps 09:00-10:00 (1), 10:00-11:30 (2), 10:00-11:00 (3) -> 0 remaining!
  assert.equal(slots.length, 0);

  // With only 1 booking at 10:00-11:30, 09:00-10:30 overlaps 1 booking -> remainingCapacity 1
  const slotsWithOne = computeAvailableSlots({
    dateStr: futureDate,
    serviceDurationMinutes: 90,
    dayHours: { isOpen: true, openTime: '09:00', closeTime: '12:00' },
    blockedWindows: [],
    existingAppointments: [{ startTime: '10:00', endTime: '11:30', status: 'confirmed' }],
    slotIntervalMinutes: 30,
    concurrentCapacity: 2,
    bookingNoticeHours: 2,
    now,
  });

  assert.deepEqual(
    slotsWithOne.map((s) => s.startTime),
    ['09:00', '09:30', '10:00', '10:30'],
  );
  assert.equal(slotsWithOne[0].remainingCapacity, 1);
});

test('canCustomerModifyAppointment enforces notice window and terminal statuses', () => {
  const now = new Date(2030, 4, 15, 8, 0, 0); // 08:00 AM
  assert.equal(
    canCustomerModifyAppointment({
      appointmentDate: '2030-05-15',
      startTime: '18:00', // 10 hours away, policy is 12
      status: 'confirmed',
      cancellationNoticeHours: 12,
      now,
    }).allowed,
    false,
  );

  assert.equal(
    canCustomerModifyAppointment({
      appointmentDate: '2030-05-16',
      startTime: '10:00', // 26 hours away
      status: 'confirmed',
      cancellationNoticeHours: 12,
      now,
    }).allowed,
    true,
  );

  assert.equal(
    canCustomerModifyAppointment({
      appointmentDate: '2030-05-20',
      startTime: '10:00',
      status: 'completed',
      cancellationNoticeHours: 12,
      now,
    }).allowed,
    false,
  );
});
