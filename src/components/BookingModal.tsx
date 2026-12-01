import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Sparkles, X, ArrowLeft } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDuration, formatNgn, formatTimeDisplay } from '../lib/scheduling';
import {
  AvailabilityResponse,
  BusinessSettings,
  Profile,
  ServiceCategory,
  ServiceItem,
  StaffMember,
} from '../types';

interface BookingModalProps {
  isOpen: boolean;
  initialServiceId?: number | null;
  categories: ServiceCategory[];
  services: ServiceItem[];
  staff: StaffMember[];
  settings: BusinessSettings | null;
  currentUser: Profile | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onBookingComplete: () => void;
  onGoToPortal: () => void;
}

function getLocalDateStr(daysOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function BookingModal({
  isOpen,
  initialServiceId,
  categories,
  services,
  staff,
  settings,
  currentUser,
  onClose,
  onRequireAuth,
  onBookingComplete,
  onGoToPortal,
}: BookingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [activeCatSlug, setActiveCatSlug] = useState<string>('all');
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(
    initialServiceId ?? null,
  );
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateStr(1));
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);
  const [selectedStartTime, setSelectedStartTime] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedApptId, setConfirmedApptId] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setConfirmedApptId(null);
      if (initialServiceId) {
        setSelectedServiceId(initialServiceId);
        setStep(2);
      } else {
        setStep(1);
      }
      setSelectedStartTime(null);
    }
  }, [isOpen, initialServiceId]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || null,
    [services, selectedServiceId],
  );

  const filteredServices = useMemo(() => {
    if (activeCatSlug === 'all') return services;
    return services.filter((s) => s.categorySlug === activeCatSlug);
  }, [services, activeCatSlug]);

  const quickDates = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const dateStr = getLocalDateStr(idx);
      const d = new Date();
      d.setDate(d.getDate() + idx);
      return {
        dateStr,
        label:
          idx === 0
            ? 'Today'
            : idx === 1
              ? 'Tomorrow'
              : d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }),
      };
    });
  }, []);

  useEffect(() => {
    if (!isOpen || !selectedServiceId || !selectedDate) return;
    let cancelled = false;
    setLoadingSlots(true);
    setError(null);
    setSelectedStartTime(null);

    const params = new URLSearchParams({
      serviceId: String(selectedServiceId),
      date: selectedDate,
    });
    if (selectedStaffId) {
      params.set('staffId', String(selectedStaffId));
    }

    apiRequest<AvailabilityResponse>(`/api/availability?${params.toString()}`)
      .then((res) => {
        if (!cancelled) {
          setAvailability(res);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Unable to fetch available times.',
          );
          setAvailability(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedServiceId, selectedDate, selectedStaffId]);

  if (!isOpen) return null;

  async function handleConfirmBooking() {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!selectedService || !selectedDate || !selectedStartTime) {
      setError('Please select a service, date, and available time slot.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ appointment: { id: number } }>(
        '/api/appointments',
        {
          method: 'POST',
          body: JSON.stringify({
            serviceId: selectedService.id,
            appointmentDate: selectedDate,
            startTime: selectedStartTime,
            staffId: selectedStaffId,
            notes,
          }),
        },
      );
      setConfirmedApptId(res.appointment.id);
      setStep(4);
      onBookingComplete();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Could not complete your booking.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-[#2C201B]/60 p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="relative w-full max-w-3xl bg-[#FAF7F2] border-t sm:border border-[#E2D6C8] shadow-2xl max-h-[92dvh] sm:max-h-[90vh] rounded-t-2xl sm:rounded-none flex flex-col">
        {/* Mobile grab indicator */}
        <div className="sm:hidden w-10 h-1 bg-[#D8CBB8] rounded-full mx-auto mt-2.5 mb-0.5 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-5 border-b border-[#E2D6C8] bg-[#F2ECE3]/60 rounded-t-2xl sm:rounded-none">
          <div>
            <p className="text-xs tracking-widest uppercase text-[#9D6B67]">
              {step < 4 ? `Step ${step} of 3` : 'Reservation Confirmed'}
            </p>
            <h2
              id="booking-modal-title"
              className="font-serif-display text-2xl sm:text-3xl font-medium text-[#2C201B]"
            >
              {step === 1 && 'Select Your Ritual'}
              {step === 2 && 'Choose Date & Time'}
              {step === 3 && 'Confirm Reservation'}
              {step === 4 && 'We Look Forward to Welcoming You'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#6B584E] hover:text-[#2C201B] transition-colors -mr-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 sm:space-y-6 flex-1">
          {error && (
            <div
              role="alert"
              className="p-3.5 bg-[#F9EAE8] border border-[#D8B4B0] text-xs text-[#7D3632]"
            >
              {error}
            </div>
          )}

          {/* STEP 1: SERVICE SELECTION */}
          {step === 1 && (
            <div className="space-y-4 sm:space-y-5">
              <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:pb-0">
                <button
                  type="button"
                  onClick={() => setActiveCatSlug('all')}
                  className={`min-h-[44px] px-4 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    activeCatSlug === 'all'
                      ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
                      : 'bg-white text-[#6B584E] border-[#E2D6C8] hover:text-[#2C201B]'
                  }`}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCatSlug(cat.slug)}
                    className={`min-h-[44px] px-4 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      activeCatSlug === cat.slug
                        ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
                        : 'bg-white text-[#6B584E] border-[#E2D6C8] hover:text-[#2C201B]'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredServices.map((svc) => {
                  const selected = selectedServiceId === svc.id;
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => {
                        setSelectedServiceId(svc.id);
                        setStep(2);
                      }}
                      className={`text-left p-4 border transition-colors flex flex-col justify-between gap-3 ${
                        selected
                          ? 'bg-[#F2ECE3] border-[#2C201B]'
                          : 'bg-white border-[#E2D6C8] hover:border-[#9D6B67]'
                      }`}
                    >
                      <div>
                        <p className="text-xs text-[#9D6B67] mb-1">
                          {svc.categoryName}
                        </p>
                        <h3 className="font-serif-display text-xl font-semibold text-[#2C201B]">
                          {svc.name}
                        </h3>
                        <p className="text-xs text-[#6B584E] mt-1 line-clamp-2">
                          {svc.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#E2D6C8]/70 text-xs tabular-nums">
                        <span className="font-semibold text-[#2C201B]">
                          {formatNgn(svc.priceNgn)}
                        </span>
                        <span className="text-[#6B584E]">
                          {formatDuration(svc.durationMinutes)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: DATE & TIME SLOT SELECTION */}
          {step === 2 && selectedService && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-[#F2ECE3] border border-[#E2D6C8]">
                <div>
                  <p className="text-xs text-[#9D6B67]">
                    {selectedService.categoryName} ·{' '}
                    {formatDuration(selectedService.durationMinutes)}
                  </p>
                  <p className="font-serif-display text-2xl font-medium text-[#2C201B]">
                    {selectedService.name}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-[#2C201B] tabular-nums">
                    {formatNgn(selectedService.priceNgn)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs text-[#6B584E] hover:text-[#2C201B] underline"
                  >
                    Change ritual
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                <div>
                  <label
                    htmlFor="booking-date-input"
                    className="block text-xs font-medium text-[#2C201B] mb-2"
                  >
                    Preferred Date
                  </label>
                  <input
                    id="booking-date-input"
                    type="date"
                    min={getLocalDateStr(0)}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] mb-2.5"
                  />
                  <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                    {quickDates.map((qd) => (
                      <button
                        key={qd.dateStr}
                        type="button"
                        onClick={() => setSelectedDate(qd.dateStr)}
                        className={`min-h-[40px] px-3 py-1.5 text-xs border transition-colors whitespace-nowrap shrink-0 ${
                          selectedDate === qd.dateStr
                            ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
                            : 'bg-white text-[#6B584E] border-[#E2D6C8] hover:text-[#2C201B]'
                        }`}
                      >
                        {qd.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="booking-staff-select"
                    className="block text-xs font-medium text-[#2C201B] mb-2"
                  >
                    Specialist Preference (Optional)
                  </label>
                  <select
                    id="booking-staff-select"
                    value={selectedStaffId ?? ''}
                    onChange={(e) =>
                      setSelectedStaffId(
                        e.target.value ? Number(e.target.value) : null,
                      )
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B]"
                  >
                    <option value="">Any Available Specialist</option>
                    {staff.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.fullName} — {st.specialty}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-medium text-[#2C201B] mb-3">
                  Available Appointment Times
                </h3>
                {loadingSlots ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-11 bg-[#EAE0D5]/70 animate-pulse border border-[#E2D6C8]"
                      />
                    ))}
                  </div>
                ) : availability && !availability.isOpen ? (
                  <div className="p-5 bg-[#F2ECE3] border border-[#E2D6C8] text-sm text-[#6B584E]">
                    {availability.closedReason ||
                      'No appointments are available on this date. Please select another day.'}
                  </div>
                ) : availability && availability.slots.length === 0 ? (
                  <div className="p-5 bg-[#F2ECE3] border border-[#E2D6C8] text-sm text-[#6B584E]">
                    All slots for this ritual and date are reserved or outside the{' '}
                    {settings?.bookingNoticeHours ?? 2}-hour booking notice window.
                    Please choose another date.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {availability?.slots.map((slot) => {
                      const active = selectedStartTime === slot.startTime;
                      return (
                        <button
                          key={slot.startTime}
                          type="button"
                          onClick={() => setSelectedStartTime(slot.startTime)}
                          className={`min-h-[44px] py-2.5 px-3 border text-xs font-medium tabular-nums transition-colors ${
                            active
                              ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
                              : 'bg-white text-[#2C201B] border-[#D8CBB8] hover:border-[#2C201B]'
                          }`}
                        >
                          {slot.displayTime}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: NOTES, AUTH GATE & CONFIRMATION */}
          {step === 3 && selectedService && selectedStartTime && (
            <div className="space-y-5">
              <div className="p-5 bg-white border border-[#E2D6C8] space-y-3">
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E2D6C8]">
                  <div>
                    <p className="text-xs text-[#9D6B67]">
                      {selectedService.categoryName}
                    </p>
                    <h3 className="font-serif-display text-2xl font-medium text-[#2C201B]">
                      {selectedService.name}
                    </h3>
                  </div>
                  <span className="text-base font-semibold text-[#2C201B] tabular-nums">
                    {formatNgn(selectedService.priceNgn)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#6B584E] tabular-nums">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#9D6B67]" />
                    <span>{selectedDate}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#9D6B67]" />
                    <span>
                      {formatTimeDisplay(selectedStartTime)} (
                      {formatDuration(selectedService.durationMinutes)})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#9D6B67]" />
                    <span>
                      {selectedStaffId
                        ? staff.find((s) => s.id === selectedStaffId)?.fullName
                        : 'Any Available Specialist'}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="booking-notes"
                  className="block text-xs font-medium text-[#2C201B] mb-1.5"
                >
                  Booking Notes & Preferences (Optional)
                </label>
                <textarea
                  id="booking-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share hair texture notes, nail shape preference, skin sensitivities, or occasion details..."
                  className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm text-[#2C201B] focus:outline-none focus:border-[#2C201B]"
                />
              </div>

              {settings && (
                <div className="p-4 bg-[#F2ECE3] border border-[#E2D6C8] text-xs text-[#6B584E] space-y-1">
                  <p className="font-medium text-[#2C201B]">
                    Sanctuary Reservation Policy
                  </p>
                  <p>{settings.cancellationPolicy}</p>
                </div>
              )}

              {!currentUser && (
                <div className="p-4 bg-[#F9F3EC] border border-[#C9B39B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#2C201B]">
                      Sign in required to confirm your reservation
                    </p>
                    <p className="text-xs text-[#6B584E]">
                      Your selected ritual, date, and time will be preserved.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onRequireAuth}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27] whitespace-nowrap shrink-0"
                  >
                    Sign In / Register
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: BOOKING CONFIRMATION RECEIPT */}
          {step === 4 && selectedService && selectedStartTime && (
            <div className="py-4 text-center space-y-5">
              <div className="w-12 h-12 mx-auto flex items-center justify-center bg-[#F2ECE3] border border-[#C9B39B] text-[#2C201B]">
                <CheckCircle2 className="w-6 h-6 text-[#9D6B67]" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs tracking-widest uppercase text-[#9D6B67]">
                  Reference #{confirmedApptId}
                </p>
                <h3 className="font-serif-display text-3xl font-medium text-[#2C201B]">
                  Appointment Request Received
                </h3>
                <p className="text-sm text-[#6B584E] max-w-md mx-auto">
                  Your request for <strong>{selectedService.name}</strong> on{' '}
                  <span className="tabular-nums">{selectedDate}</span> at{' '}
                  <span className="tabular-nums">
                    {formatTimeDisplay(selectedStartTime)}
                  </span>{' '}
                  is awaiting concierge confirmation.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToPortal();
                  }}
                  className="min-h-[44px] px-5 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27]"
                >
                  View in My Portal
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-5 py-2.5 bg-white border border-[#D8CBB8] text-xs font-medium text-[#2C201B] hover:bg-[#F2ECE3]"
                >
                  Return to Website
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        {step < 4 && (
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 pb-safe border-t border-[#E2D6C8] bg-[#F2ECE3]/60">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="min-h-[44px] px-2 -ml-2 flex items-center gap-1.5 text-xs font-medium text-[#6B584E] hover:text-[#2C201B]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <span className="text-xs text-[#6B584E]">
                Tap any ritual to view times
              </span>
            )}

            {step === 2 && (
              <button
                type="button"
                disabled={!selectedStartTime}
                onClick={() => setStep(3)}
                className="min-h-[44px] px-5 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27] disabled:opacity-40 transition-colors"
              >
                Continue to Review
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmBooking}
                className="min-h-[44px] px-6 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27] disabled:opacity-50 transition-colors"
              >
                {submitting
                  ? 'Confirming...'
                  : currentUser
                    ? 'Confirm Booking'
                    : 'Sign In & Confirm'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
