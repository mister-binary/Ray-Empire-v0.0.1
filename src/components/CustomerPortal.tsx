import React, { useEffect, useState } from 'react';
import { Bell, Calendar, Check, Clock, LogOut, Star, User } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatDuration, formatNgn, formatTimeDisplay } from '../lib/scheduling';
import {
  AvailabilityResponse,
  BusinessSettings,
  CustomerAppointment,
  NotificationItem,
  Profile,
} from '../types';

interface CustomerPortalProps {
  profile: Profile;
  settings: BusinessSettings | null;
  refreshSignal: number;
  onProfileUpdated: (p: Profile) => void;
  onBookNew: () => void;
  onSignOut: () => void;
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'text-[#8B6220] bg-[#FAF1E0] border-[#DFC798]',
  confirmed: 'text-[#2D5A3C] bg-[#EBF3ED] border-[#B6D3BE]',
  completed: 'text-[#2C201B] bg-[#F2ECE3] border-[#D8CBB8]',
  cancelled: 'text-[#6B584E] bg-[#F5F2EE] border-[#E2D6C8]',
  rejected: 'text-[#7D3632] bg-[#F9EAE8] border-[#D8B4B0]',
};

export function CustomerPortal({
  profile,
  settings,
  refreshSignal,
  onProfileUpdated,
  onBookNew,
  onSignOut,
}: CustomerPortalProps) {
  const [tab, setTab] = useState<'appointments' | 'notifications' | 'profile'>(
    'appointments',
  );
  const [appointments, setAppointments] = useState<CustomerAppointment[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Reschedule modal/inline state
  const [rescheduleTarget, setRescheduleTarget] =
    useState<CustomerAppointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState<string | null>(null);
  const [rescheduleSlots, setRescheduleSlots] =
    useState<AvailabilityResponse | null>(null);
  const [loadingRescheduleSlots, setLoadingRescheduleSlots] = useState(false);

  // Review inline state
  const [reviewTarget, setReviewTarget] = useState<CustomerAppointment | null>(
    null,
  );
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [serviceFeedback, setServiceFeedback] = useState('');

  // Profile edit state
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  async function loadPortalData() {
    setLoading(true);
    setError(null);
    try {
      const [apptRes, notifRes] = await Promise.all([
        apiRequest<{ appointments: CustomerAppointment[] }>('/api/appointments/mine'),
        apiRequest<{ notifications: NotificationItem[] }>('/api/notifications/mine'),
      ]);
      setAppointments(apptRes.appointments);
      setNotifications(notifRes.notifications);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to load your portal data.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPortalData();
  }, [refreshSignal]);

  useEffect(() => {
    setFullName(profile.fullName);
    setPhone(profile.phone || '');
  }, [profile]);

  useEffect(() => {
    if (!rescheduleTarget || !newDate) return;
    setLoadingRescheduleSlots(true);
    setNewTime(null);
    const params = new URLSearchParams({
      serviceId: String(rescheduleTarget.serviceId),
      date: newDate,
      excludeAppointmentId: String(rescheduleTarget.id),
    });
    apiRequest<AvailabilityResponse>(`/api/availability?${params.toString()}`)
      .then(setRescheduleSlots)
      .catch(() => setRescheduleSlots(null))
      .finally(() => setLoadingRescheduleSlots(false));
  }, [rescheduleTarget, newDate]);

  async function handleCancelAppointment(id: number) {
    setError(null);
    setBanner(null);
    try {
      await apiRequest(`/api/appointments/${id}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: 'Cancelled via guest portal' }),
      });
      setBanner('Appointment cancelled successfully.');
      await loadPortalData();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to cancel appointment.',
      );
    }
  }

  async function handleRescheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleTarget || !newDate || !newTime) return;
    setError(null);
    setBanner(null);
    try {
      await apiRequest(`/api/appointments/${rescheduleTarget.id}/reschedule`, {
        method: 'PATCH',
        body: JSON.stringify({
          appointmentDate: newDate,
          startTime: newTime,
        }),
      });
      setRescheduleTarget(null);
      setBanner(
        'Your appointment has been rescheduled and awaits concierge confirmation.',
      );
      await loadPortalData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reschedule.');
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    setError(null);
    setBanner(null);
    try {
      await apiRequest('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          appointmentId: reviewTarget.id,
          rating,
          comment,
          serviceFeedback,
        }),
      });
      setReviewTarget(null);
      setComment('');
      setServiceFeedback('');
      setBanner(
        'Thank you for sharing your experience. Your review has been submitted for approval.',
      );
      await loadPortalData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit review.');
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setBanner(null);
    try {
      const res = await apiRequest<{ profile: Profile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone }),
      });
      onProfileUpdated(res.profile);
      setBanner('Your profile details have been updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  const upcoming = appointments.filter(
    (a) => a.status === 'pending' || a.status === 'confirmed',
  );
  const history = appointments.filter(
    (a) =>
      a.status === 'completed' ||
      a.status === 'cancelled' ||
      a.status === 'rejected',
  );

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6 pb-6 sm:pb-8 border-b border-[#E2D6C8]">
        <div>
          <p className="text-xs tracking-widest uppercase text-[#9D6B67] mb-2">
            Guest Sanctuary Portal
          </p>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-medium text-[#2C201B]">
            Welcome, {profile.fullName}
          </h1>
          <p className="text-sm text-[#6B584E] mt-1 break-all">{profile.email}</p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onBookNew}
            className="min-h-[44px] px-4 sm:px-5 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27] transition-colors whitespace-nowrap"
          >
            Book New
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[44px] px-4 py-2.5 bg-white border border-[#D8CBB8] text-xs font-medium text-[#2C201B] hover:bg-[#F2ECE3] flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-nowrap sm:flex-wrap gap-2 border-b border-[#E2D6C8] pb-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        <button
          type="button"
          onClick={() => setTab('appointments')}
          className={`min-h-[44px] px-4 py-2 text-xs font-medium flex items-center gap-2 border transition-colors whitespace-nowrap shrink-0 ${
            tab === 'appointments'
              ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
              : 'bg-white text-[#6B584E] border-[#E2D6C8] hover:text-[#2C201B]'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Appointments ({appointments.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('notifications')}
          className={`min-h-[44px] px-4 py-2 text-xs font-medium flex items-center gap-2 border transition-colors whitespace-nowrap shrink-0 ${
            tab === 'notifications'
              ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
              : 'bg-white text-[#6B584E] border-[#E2D6C8] hover:text-[#2C201B]'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Updates ({notifications.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`min-h-[44px] px-4 py-2 text-xs font-medium flex items-center gap-2 border transition-colors whitespace-nowrap shrink-0 ${
            tab === 'profile'
              ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
              : 'bg-white text-[#6B584E] border-[#E2D6C8] hover:text-[#2C201B]'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Profile Details</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 bg-[#F9EAE8] border border-[#D8B4B0] text-xs text-[#7D3632]"
        >
          {error}
        </div>
      )}

      {banner && (
        <div className="p-4 bg-[#EBF3ED] border border-[#B6D3BE] text-xs text-[#2D5A3C] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {/* APPOINTMENTS TAB */}
      {tab === 'appointments' && (
        <div className="space-y-10">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 bg-[#F2ECE3] animate-pulse border border-[#E2D6C8]"
                />
              ))}
            </div>
          ) : appointments.length === 0 ? (
            <div className="p-10 bg-white border border-[#E2D6C8] text-center space-y-4">
              <h2 className="font-serif-display text-3xl text-[#2C201B]">
                No Appointments Yet
              </h2>
              <p className="text-sm text-[#6B584E] max-w-md mx-auto">
                Reserve your first bespoke hair, nail, or beauty ritual at our
                Ray Empire sanctuary at Shandam Close Gate, Abacha Road, Maraba.
              </p>
              <button
                type="button"
                onClick={onBookNew}
                className="px-6 py-3 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27]"
              >
                Explore Services &amp; Book
              </button>
            </div>
          ) : (
            <>
              {/* Upcoming */}
              <div className="space-y-4">
                <h2 className="font-serif-display text-2xl text-[#2C201B]">
                  Upcoming Appointments
                </h2>
                {upcoming.length === 0 ? (
                  <p className="text-sm text-[#6B584E] p-6 bg-white border border-[#E2D6C8]">
                    You have no upcoming reservations scheduled.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {upcoming.map((appt) => (
                      <div
                        key={appt.id}
                        className="p-5 bg-white border border-[#E2D6C8] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-3">
                            <span
                              className={`px-2.5 py-0.5 text-xs font-medium border capitalize ${
                                STATUS_STYLES[appt.status] || ''
                              }`}
                            >
                              {appt.status}
                            </span>
                            <span className="text-xs text-[#6B584E]">
                              {appt.categoryName} · Ref #{appt.id}
                            </span>
                          </div>
                          <h3 className="font-serif-display text-2xl text-[#2C201B]">
                            {appt.serviceName}
                          </h3>
                          <div className="flex flex-wrap items-center gap-4 text-xs text-[#6B584E] tabular-nums">
                            <span className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-[#9D6B67]" />
                              {appt.appointmentDate}
                            </span>
                            <span className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-[#9D6B67]" />
                              {formatTimeDisplay(appt.startTime)} (
                              {formatDuration(appt.durationMinutes)})
                            </span>
                            <span className="font-semibold text-[#2C201B]">
                              {formatNgn(appt.priceNgn)}
                            </span>
                          </div>
                          {appt.notes && (
                            <p className="text-xs text-[#6B584E] italic pt-1">
                              Note: {appt.notes}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleTarget(appt);
                              setNewDate(appt.appointmentDate);
                            }}
                            className="min-h-[44px] px-4 py-2 bg-[#F2ECE3] border border-[#D8CBB8] text-xs font-medium text-[#2C201B] hover:bg-[#EAE0D5]"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelAppointment(appt.id)}
                            className="min-h-[44px] px-4 py-2 bg-white border border-[#D8B4B0] text-xs font-medium text-[#7D3632] hover:bg-[#F9EAE8]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Reschedule Panel */}
              {rescheduleTarget && (
                <form
                  onSubmit={handleRescheduleSubmit}
                  className="p-5 sm:p-6 bg-[#F2ECE3] border border-[#2C201B] space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif-display text-2xl text-[#2C201B]">
                      Reschedule: {rescheduleTarget.serviceName}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setRescheduleTarget(null)}
                      className="min-h-[40px] px-2 text-xs text-[#6B584E] underline"
                    >
                      Close
                    </button>
                  </div>
                  <p className="text-xs text-[#6B584E]">
                    {settings?.reschedulingPolicy}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="resched-date"
                        className="block text-xs font-medium text-[#2C201B] mb-1.5"
                      >
                        New Preferred Date
                      </label>
                      <input
                        id="resched-date"
                        type="date"
                        required
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#D8CBB8] text-base sm:text-sm"
                      />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[#2C201B] mb-1.5">
                        Available Times
                      </p>
                      {loadingRescheduleSlots ? (
                        <p className="text-xs text-[#6B584E]">Checking times...</p>
                      ) : !rescheduleSlots || rescheduleSlots.slots.length === 0 ? (
                        <p className="text-xs text-[#7D3632]">
                          No openings available on this date.
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                          {rescheduleSlots.slots.map((s) => (
                            <button
                              key={s.startTime}
                              type="button"
                              onClick={() => setNewTime(s.startTime)}
                              className={`min-h-[44px] px-3 py-1.5 text-xs border tabular-nums ${
                                newTime === s.startTime
                                  ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
                                  : 'bg-white text-[#2C201B] border-[#D8CBB8]'
                              }`}
                            >
                              {s.displayTime}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={!newTime}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium disabled:opacity-40"
                  >
                    Confirm New Time
                  </button>
                </form>
              )}

              {/* History & Reviews */}
              <div className="space-y-4">
                <h2 className="font-serif-display text-2xl text-[#2C201B]">
                  Booking History
                </h2>
                {history.length === 0 ? (
                  <p className="text-sm text-[#6B584E] p-6 bg-white border border-[#E2D6C8]">
                    Your completed and past appointments will appear here.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {history.map((appt) => (
                      <div
                        key={appt.id}
                        className="p-5 bg-white border border-[#E2D6C8] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-3">
                            <span
                              className={`px-2.5 py-0.5 text-xs font-medium border capitalize ${
                                STATUS_STYLES[appt.status] || ''
                              }`}
                            >
                              {appt.status}
                            </span>
                            <span className="text-xs text-[#6B584E] tabular-nums">
                              {appt.appointmentDate} ·{' '}
                              {formatTimeDisplay(appt.startTime)}
                            </span>
                          </div>
                          <h3 className="font-serif-display text-xl text-[#2C201B]">
                            {appt.serviceName}
                          </h3>
                          <p className="text-xs text-[#6B584E] tabular-nums">
                            {formatNgn(appt.priceNgn)} ·{' '}
                            {formatDuration(appt.durationMinutes)}
                          </p>
                        </div>

                        {appt.status === 'completed' && (
                          <div>
                            {appt.reviewId ? (
                              <span className="text-xs text-[#6B584E]">
                                Reviewed ({appt.reviewRating}/5 ·{' '}
                                {appt.reviewStatus === 'approved'
                                  ? 'Published'
                                  : 'Awaiting moderation'}
                                )
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewTarget(appt);
                                  setRating(5);
                                }}
                                className="px-4 py-2 bg-[#F2ECE3] border border-[#D8CBB8] text-xs font-medium text-[#2C201B] hover:bg-[#EAE0D5]"
                              >
                                Leave a Review
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Review Form */}
              {reviewTarget && (
                <form
                  onSubmit={handleReviewSubmit}
                  className="p-6 bg-[#F2ECE3] border border-[#2C201B] space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif-display text-2xl text-[#2C201B]">
                      Share Your Experience: {reviewTarget.serviceName}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setReviewTarget(null)}
                      className="text-xs text-[#6B584E] underline"
                    >
                      Cancel
                    </button>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#2C201B] mb-2">
                      Overall Rating
                    </p>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#D8CBB8] bg-white"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              star <= rating
                                ? 'fill-[#B08D57] text-[#B08D57]'
                                : 'text-[#D8CBB8]'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="review-comment"
                      className="block text-xs font-medium text-[#2C201B] mb-1.5"
                    >
                      Your Review
                    </label>
                    <textarea
                      id="review-comment"
                      required
                      minLength={5}
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Describe the atmosphere, craftsmanship, and how your service felt..."
                      className="w-full px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="review-service-feedback"
                      className="block text-xs font-medium text-[#2C201B] mb-1.5"
                    >
                      Optional Service-Specific Feedback
                    </label>
                    <input
                      id="review-service-feedback"
                      type="text"
                      value={serviceFeedback}
                      onChange={(e) => setServiceFeedback(e.target.value)}
                      placeholder="e.g., Longevity of manicure, colour tone, or hospitality"
                      className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#D8CBB8] text-base sm:text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27]"
                  >
                    Submit Review for Approval
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      )}

      {/* NOTIFICATIONS TAB */}
      {tab === 'notifications' && (
        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="p-8 bg-white border border-[#E2D6C8] text-sm text-[#6B584E]">
              No booking notifications yet. Confirmation and reminder updates will
              appear here.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className="p-5 bg-white border border-[#E2D6C8] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-medium text-[#2C201B]">{n.subject}</p>
                  <p className="text-xs text-[#6B584E] mt-1">{n.message}</p>
                </div>
                <span className="text-xs text-[#6B584E] tabular-nums shrink-0">
                  {new Date(n.createdAt).toLocaleDateString('en-NG')}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* PROFILE TAB */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-lg p-5 sm:p-6 bg-white border border-[#E2D6C8] space-y-4"
        >
          <h2 className="font-serif-display text-2xl text-[#2C201B]">
            Personal Profile
          </h2>
          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-medium text-[#2C201B] mb-1.5"
            >
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="profile-email"
              className="block text-xs font-medium text-[#2C201B] mb-1.5"
            >
              Email Address
            </label>
            <input
              id="profile-email"
              type="email"
              disabled
              value={profile.email}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F2ECE3] border border-[#E2D6C8] text-base sm:text-sm text-[#6B584E]"
            />
          </div>
          <div>
            <label
              htmlFor="profile-phone"
              className="block text-xs font-medium text-[#2C201B] mb-1.5"
            >
              Phone / WhatsApp
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+234 800 000 0000"
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27] disabled:opacity-50"
          >
            {savingProfile ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      )}
    </section>
  );
}
