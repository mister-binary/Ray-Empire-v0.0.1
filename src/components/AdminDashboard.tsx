import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Check,
  Image as ImageIcon,
  LogOut,
  Plus,
  Scissors,
  Settings,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, fileToResizedDataUrl } from '../lib/api';
import { formatDuration, formatNgn, formatTimeDisplay } from '../lib/scheduling';
import {
  AdminAppointment,
  AdminCustomerItem,
  AdminDashboardData,
  AdminReviewItem,
  BlockedDate,
  BusinessHour,
  BusinessSettings,
  GalleryItem,
  Profile,
  ServiceCategory,
  ServiceItem,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface AdminDashboardProps {
  profile: Profile;
  onDataChanged: () => void;
  onSignOut: () => void;
}

type AdminTab =
  | 'overview'
  | 'appointments'
  | 'services'
  | 'gallery'
  | 'reviews'
  | 'customers'
  | 'settings';

const PRESET_IMAGES = [
  {
    label: 'Hair Atelier Portrait',
    url: '/src/assets/images/service_hair_atelier_1795956354186.jpg',
  },
  {
    label: 'Manicure & Nails',
    url: '/src/assets/images/service_nails_manicure_1795956355260.jpg',
  },
  {
    label: 'Makeup Studio Glow',
    url: '/src/assets/images/service_makeup_glow_1795956356813.jpg',
  },
  {
    label: 'Bridal Braided Updo',
    url: '/src/assets/images/gallery_bridal_glam_1795956355795.jpg',
  },
  {
    label: 'Sanctuary Interior',
    url: '/src/assets/images/hero_beauty_sanctuary_1795956355176.jpg',
  },
  {
    label: 'Relaxation Lounge',
    url: '/src/assets/images/about_complex_lounge_1795956356167.jpg',
  },
];

export function AdminDashboard({
  profile,
  onDataChanged,
  onSignOut,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Overview state
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);

  // Appointments state
  const [appointments, setAppointments] = useState<AdminAppointment[]>([]);
  const [apptStatusFilter, setApptStatusFilter] = useState('all');
  const [apptDateFilter, setApptDateFilter] = useState('');
  const [apptServiceFilter, setApptServiceFilter] = useState('');
  const [confirmClearAppts, setConfirmClearAppts] = useState(false);
  const [confirmClearNotifications, setConfirmClearNotifications] = useState(false);
  const [confirmDeleteApptId, setConfirmDeleteApptId] = useState<number | null>(null);

  // Services state
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [editingService, setEditingService] = useState<Partial<ServiceItem> | null>(
    null,
  );

  // Gallery state
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [galleryForm, setGalleryForm] = useState<{
    id?: number;
    title: string;
    category: string;
    caption: string;
    imageUrl: string;
  } | null>(null);

  // Reviews state
  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);

  // Customers state
  const [customers, setCustomers] = useState<AdminCustomerItem[]>([]);
  const [expandedCustomerId, setExpandedCustomerId] = useState<number | null>(null);

  // Settings state
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [hours, setHours] = useState<BusinessHour[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [newBlock, setNewBlock] = useState({
    blockedDate: '',
    startTime: '',
    endTime: '',
    reason: '',
  });

  async function loadDashboard() {
    const res = await apiRequest<AdminDashboardData>('/api/admin/dashboard');
    setDashboard(res);
  }

  async function loadAppointments() {
    const params = new URLSearchParams();
    if (apptStatusFilter !== 'all') params.set('status', apptStatusFilter);
    if (apptDateFilter) params.set('date', apptDateFilter);
    if (apptServiceFilter) params.set('serviceId', apptServiceFilter);
    const res = await apiRequest<{ appointments: AdminAppointment[] }>(
      `/api/admin/appointments?${params.toString()}`,
    );
    setAppointments(res.appointments);
  }

  async function loadServices() {
    const res = await apiRequest<{
      categories: ServiceCategory[];
      services: ServiceItem[];
    }>('/api/admin/services');
    setCategories(res.categories);
    setServices(res.services);
  }

  async function loadGallery() {
    const res = await apiRequest<{ gallery: GalleryItem[] }>('/api/admin/gallery');
    setGallery(res.gallery);
  }

  async function loadReviews() {
    const res = await apiRequest<{ reviews: AdminReviewItem[] }>(
      '/api/admin/reviews',
    );
    setReviews(res.reviews);
  }

  async function loadCustomers() {
    const res = await apiRequest<{ customers: AdminCustomerItem[] }>(
      '/api/admin/customers',
    );
    setCustomers(res.customers);
  }

  async function loadSettings() {
    const res = await apiRequest<{
      settings: BusinessSettings;
      businessHours: BusinessHour[];
      blockedDates: BlockedDate[];
    }>('/api/admin/settings');
    setSettings(res.settings);
    setHours(res.businessHours);
    setBlockedDates(res.blockedDates);
  }

  useEffect(() => {
    setError(null);
    Promise.all([loadDashboard(), loadServices()]).catch((err) => {
      setError(err instanceof Error ? err.message : 'Unable to load admin data.');
    });
  }, []);

  useEffect(() => {
    setError(null);
    if (tab === 'overview') loadDashboard().catch((e) => setError(e.message));
    if (tab === 'appointments') loadAppointments().catch((e) => setError(e.message));
    if (tab === 'services') loadServices().catch((e) => setError(e.message));
    if (tab === 'gallery') loadGallery().catch((e) => setError(e.message));
    if (tab === 'reviews') loadReviews().catch((e) => setError(e.message));
    if (tab === 'customers') loadCustomers().catch((e) => setError(e.message));
    if (tab === 'settings') loadSettings().catch((e) => setError(e.message));
  }, [tab, apptStatusFilter, apptDateFilter, apptServiceFilter]);

  async function handleApptStatus(id: number, status: string) {
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNotice(`Appointment #${id} marked as ${status}.`);
      await Promise.all([loadAppointments(), loadDashboard()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  }

  async function handleDeleteAppointment(id: number) {
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/appointments/${id}`, { method: 'DELETE' });
      setConfirmDeleteApptId(null);
      setNotice(`Appointment #${id} removed.`);
      await Promise.all([loadAppointments(), loadDashboard()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete appointment.');
    }
  }

  async function handleClearAllAppointments() {
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/admin/appointments', { method: 'DELETE' });
      setConfirmClearAppts(false);
      setNotice('All appointments cleared.');
      await Promise.all([loadAppointments(), loadDashboard()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to clear appointments.');
    }
  }

  async function handleClearNotifications() {
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/admin/notifications', { method: 'DELETE' });
      setConfirmClearNotifications(false);
      setNotice('Notification dispatch log cleared.');
      await loadDashboard();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to clear notifications.');
    }
  }

  async function handleSaveService(e: React.FormEvent) {
    e.preventDefault();
    if (!editingService) return;
    setError(null);
    setNotice(null);
    try {
      if (editingService.id) {
        await apiRequest(`/api/admin/services/${editingService.id}`, {
          method: 'PATCH',
          body: JSON.stringify(editingService),
        });
        setNotice('Service updated.');
      } else {
        await apiRequest('/api/admin/services', {
          method: 'POST',
          body: JSON.stringify(editingService),
        });
        setNotice('New service added to catalogue.');
      }
      setEditingService(null);
      await loadServices();
      onDataChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save service.');
    }
  }

  async function handleToggleServiceActive(svc: ServiceItem) {
    setError(null);
    try {
      await apiRequest(`/api/admin/services/${svc.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !svc.isActive }),
      });
      await loadServices();
      onDataChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to toggle service.');
    }
  }

  async function handleSaveGallery(e: React.FormEvent) {
    e.preventDefault();
    if (!galleryForm) return;
    setError(null);
    setNotice(null);
    try {
      if (galleryForm.id) {
        await apiRequest(`/api/admin/gallery/${galleryForm.id}`, {
          method: 'PATCH',
          body: JSON.stringify(galleryForm),
        });
        setNotice('Gallery image updated.');
      } else {
        await apiRequest('/api/admin/gallery', {
          method: 'POST',
          body: JSON.stringify(galleryForm),
        });
        setNotice('Gallery image added.');
      }
      setGalleryForm(null);
      await loadGallery();
      onDataChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save gallery image.');
    }
  }

  async function handleDeleteGallery(id: number) {
    setError(null);
    try {
      await apiRequest(`/api/admin/gallery/${id}`, { method: 'DELETE' });
      await loadGallery();
      onDataChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to remove gallery image.');
    }
  }

  async function handleModerateReview(id: number, status: 'approved' | 'rejected') {
    setError(null);
    try {
      await apiRequest(`/api/admin/reviews/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNotice(`Review #${id} ${status}.`);
      await loadReviews();
      onDataChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update review.');
    }
  }

  async function handleDeleteReview(id: number) {
    setError(null);
    try {
      await apiRequest(`/api/admin/reviews/${id}`, { method: 'DELETE' });
      await loadReviews();
      onDataChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete review.');
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ settings, hours }),
      });
      setNotice('Sanctuary settings and operating hours saved.');
      onDataChanged();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  }

  async function handleAddBlockedDate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/admin/blocked-dates', {
        method: 'POST',
        body: JSON.stringify({
          blockedDate: newBlock.blockedDate,
          startTime: newBlock.startTime || null,
          endTime: newBlock.endTime || null,
          reason: newBlock.reason,
        }),
      });
      setNewBlock({ blockedDate: '', startTime: '', endTime: '', reason: '' });
      await loadSettings();
      setNotice('Blocked date saved.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to block date.');
    }
  }

  async function handleDeleteBlockedDate(id: number) {
    try {
      await apiRequest(`/api/admin/blocked-dates/${id}`, { method: 'DELETE' });
      await loadSettings();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to remove blocked date.');
    }
  }

  const maxBookings = Math.max(
    1,
    ...(dashboard?.trends.map((t) => t.bookings) || [1]),
  );
  const maxRev = Math.max(
    1,
    ...(dashboard?.trends.map((t) => t.revenueNgn) || [1]),
  );

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 className="w-4 h-4" /> },
    {
      id: 'appointments',
      label: 'Appointments',
      icon: <Calendar className="w-4 h-4" />,
    },
    { id: 'services', label: 'Services', icon: <Scissors className="w-4 h-4" /> },
    { id: 'gallery', label: 'Gallery', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'reviews', label: 'Reviews', icon: <Star className="w-4 h-4" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" /> },
    {
      id: 'settings',
      label: 'Settings & Hours',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E2D6C8]">
        <div className="flex items-center gap-4 min-w-0">
          <img
            src="/assets/aistudio/Ray_Empire_Beauty_Salon_Logo_fe196b1b.png"
            alt="Ray Empire Beauty Salon"
            className="h-14 w-auto object-contain shrink-0 hidden sm:block"
          />
          <div className="min-w-0">
            <p className="text-xs tracking-widest uppercase text-[#9D6B67]">
              Executive Sanctuary Console
            </p>
            <h1 className="font-serif-display text-3xl sm:text-4xl font-medium text-[#2C201B]">
              Ray Empire Administration
            </h1>
            <p className="text-xs text-[#6B584E] mt-1 break-words">
              Signed in as {profile.fullName} ({profile.email})
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="self-start sm:self-auto px-4 py-2.5 min-h-[44px] bg-white border border-[#D8CBB8] text-xs font-medium text-[#2C201B] hover:bg-[#F2ECE3] flex items-center gap-2 whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-nowrap sm:flex-wrap gap-1.5 py-3 sm:py-4 border-b border-[#E2D6C8] overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 min-h-[44px] text-xs font-medium flex items-center gap-2 border transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'bg-[#2C201B] text-[#FAF7F2] border-[#2C201B]'
                : 'bg-white text-[#6B584E] border-[#E2D6C8] hover:text-[#2C201B]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 p-3.5 bg-[#F9EAE8] border border-[#D8B4B0] text-xs text-[#7D3632]"
        >
          {error}
        </div>
      )}

      {notice && (
        <div className="mt-5 p-3.5 bg-[#EBF3ED] border border-[#B6D3BE] text-xs text-[#2D5A3C] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 1. OVERVIEW */}
      {tab === 'overview' && dashboard && (
        <div className="pt-6 space-y-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: 'Total Bookings', val: dashboard.kpis.totalAppointments },
              { label: "Today's", val: dashboard.kpis.todayAppointments },
              { label: 'Pending', val: dashboard.kpis.pendingBookings },
              { label: 'Confirmed', val: dashboard.kpis.confirmedBookings },
              { label: 'Completed', val: dashboard.kpis.completedAppointments },
              { label: 'Customers', val: dashboard.kpis.totalCustomers },
              {
                label: 'Completed Revenue',
                val: formatNgn(dashboard.kpis.completedRevenueNgn),
                wideOnMobile: true,
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className={`p-4 bg-white border border-[#E2D6C8] flex flex-col justify-between ${
                  kpi.wideOnMobile ? 'col-span-2 sm:col-span-1' : ''
                }`}
              >
                <span className="text-xs text-[#6B584E]">{kpi.label}</span>
                <span className="text-xl sm:text-2xl font-semibold text-[#2C201B] tabular-nums mt-2">
                  {kpi.val}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Booking Volume Chart */}
            <div className="p-4 sm:p-6 bg-white border border-[#E2D6C8] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif-display text-2xl text-[#2C201B]">
                  10-Day Booking Activity
                </h2>
                <span className="text-xs text-[#6B584E]">Daily appointments</span>
              </div>
              <div className="h-48 flex items-end gap-1 sm:gap-2 pt-4">
                {dashboard.trends.map((t) => {
                  const pct =
                    t.bookings === 0
                      ? 0
                      : Math.max(8, Math.round((t.bookings / maxBookings) * 100));
                  return (
                    <div
                      key={t.date}
                      className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full min-w-0"
                    >
                      <span className="text-[11px] font-medium text-[#2C201B] tabular-nums">
                        {t.bookings}
                      </span>
                      <div className="w-full bg-[#F2ECE3] flex items-end h-32">
                        <div
                          style={{ height: `${pct}%` }}
                          className="w-full bg-[#9D6B67] transition-all"
                        />
                      </div>
                      <span className="text-[9px] sm:text-[10px] text-[#6B584E] tabular-nums">
                        {t.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Revenue Trend Chart */}
            <div className="p-4 sm:p-6 bg-white border border-[#E2D6C8] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif-display text-2xl text-[#2C201B]">
                  Projected &amp; Completed Revenue
                </h2>
                <span className="text-xs text-[#6B584E]">NGN (₦)</span>
              </div>
              <div className="h-48 flex items-end gap-1 sm:gap-2 pt-4">
                {dashboard.trends.map((t) => {
                  const pct =
                    t.revenueNgn === 0
                      ? 0
                      : Math.max(8, Math.round((t.revenueNgn / maxRev) * 100));
                  return (
                    <div
                      key={t.date}
                      className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full min-w-0"
                    >
                      <span className="text-[9px] sm:text-[10px] font-medium text-[#2C201B] tabular-nums">
                        {t.revenueNgn > 0 ? `${Math.round(t.revenueNgn / 1000)}k` : '0'}
                      </span>
                      <div className="w-full bg-[#F2ECE3] flex items-end h-32">
                        <div
                          style={{ height: `${pct}%` }}
                          className="w-full bg-[#2C201B] transition-all"
                        />
                      </div>
                      <span className="text-[9px] sm:text-[10px] text-[#6B584E] tabular-nums">
                        {t.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Notification Ledger */}
          <div className="p-4 sm:p-6 bg-white border border-[#E2D6C8] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif-display text-2xl text-[#2C201B]">
                Recent Guest Notifications Dispatch
              </h2>
              {dashboard.notifications.length > 0 && (
                <div className="flex items-center gap-2">
                  {confirmClearNotifications ? (
                    <>
                      <button
                        type="button"
                        onClick={handleClearNotifications}
                        className="px-3 py-2 min-h-[40px] bg-[#7D3632] text-white text-xs font-medium"
                      >
                        Confirm Clear Log
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearNotifications(false)}
                        className="px-3 py-2 min-h-[40px] bg-white border border-[#D8CBB8] text-xs text-[#6B584E]"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearNotifications(true)}
                      className="px-3 py-2 min-h-[40px] bg-white border border-[#D8CBB8] text-xs text-[#6B584E] hover:text-[#2C201B]"
                    >
                      Clear Log
                    </button>
                  )}
                </div>
              )}
            </div>
            {dashboard.notifications.length === 0 ? (
              <p className="text-xs text-[#6B584E]">No notifications dispatched yet.</p>
            ) : (
              <div className="divide-y divide-[#E2D6C8]">
                {dashboard.notifications.slice(0, 6).map((n) => (
                  <div
                    key={n.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-medium text-[#2C201B]">
                        {n.subject}
                      </span>{' '}
                      <span className="text-[#6B584E]">· {n.recipientEmail}</span>
                    </div>
                    <span className="text-[#6B584E] tabular-nums">
                      {n.eventType} · {n.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. APPOINTMENTS */}
      {tab === 'appointments' && (
        <div className="pt-6 space-y-5">
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-end gap-3 p-4 bg-white border border-[#E2D6C8]">
            <div>
              <label
                htmlFor="filter-status"
                className="block text-xs text-[#6B584E] mb-1"
              >
                Status
              </label>
              <select
                id="filter-status"
                value={apptStatusFilter}
                onChange={(e) => setApptStatusFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="filter-date"
                className="block text-xs text-[#6B584E] mb-1"
              >
                Date
              </label>
              <input
                id="filter-date"
                type="date"
                value={apptDateFilter}
                onChange={(e) => setApptDateFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
              />
            </div>
            <div>
              <label
                htmlFor="filter-service"
                className="block text-xs text-[#6B584E] mb-1"
              >
                Service
              </label>
              <select
                id="filter-service"
                value={apptServiceFilter}
                onChange={(e) => setApptServiceFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
              >
                <option value="">All Services</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            {(apptStatusFilter !== 'all' || apptDateFilter || apptServiceFilter) && (
              <button
                type="button"
                onClick={() => {
                  setApptStatusFilter('all');
                  setApptDateFilter('');
                  setApptServiceFilter('');
                }}
                className="px-3 py-2.5 sm:py-2 min-h-[44px] text-xs text-[#9D6B67] underline text-left sm:text-center"
              >
                Reset filters
              </button>
            )}
            {appointments.length > 0 && (
              <div className="sm:ml-auto flex items-center gap-2">
                {confirmClearAppts ? (
                  <>
                    <button
                      type="button"
                      onClick={handleClearAllAppointments}
                      className="px-3 py-2 min-h-[44px] bg-[#7D3632] text-white text-xs font-medium"
                    >
                      Confirm Clear All
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAppts(false)}
                      className="px-3 py-2 min-h-[44px] bg-white border border-[#D8CBB8] text-xs text-[#6B584E]"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAppts(true)}
                    className="px-3 py-2 min-h-[44px] bg-white border border-[#D8B4B0] text-xs font-medium text-[#7D3632] hover:bg-[#F9EAE8]"
                  >
                    Clear All
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3">
            {appointments.length === 0 ? (
              <div className="p-6 sm:p-8 bg-white border border-[#E2D6C8] text-sm text-[#6B584E]">
                {apptStatusFilter !== 'all' || apptDateFilter || apptServiceFilter
                  ? 'No appointments match the selected filters.'
                  : 'No appointments booked yet.'}
              </div>
            ) : (
              appointments.map((a) => (
                <div
                  key={a.id}
                  className="p-4 sm:p-5 bg-white border border-[#E2D6C8] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-semibold uppercase tracking-wider text-[#2C201B]">
                        {a.status}
                      </span>
                      <span className="text-[#6B584E] tabular-nums">
                        #{a.id} · {a.appointmentDate} ·{' '}
                        {formatTimeDisplay(a.startTime)}–{formatTimeDisplay(a.endTime)}
                      </span>
                    </div>
                    <h3 className="font-serif-display text-2xl text-[#2C201B]">
                      {a.serviceName}{' '}
                      <span className="text-base font-sans text-[#6B584E] tabular-nums">
                        ({formatNgn(a.priceNgn)})
                      </span>
                    </h3>
                    <p className="text-xs text-[#6B584E] break-words">
                      Guest: <strong className="text-[#2C201B]">{a.customerName}</strong>{' '}
                      · {a.customerEmail}
                      {a.customerPhone ? ` · ${a.customerPhone}` : ''}
                    </p>
                    {a.notes && (
                      <p className="text-xs text-[#6B584E] italic">
                        Guest note: {a.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    {a.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApptStatus(a.id, 'confirmed')}
                          className="px-3.5 py-2.5 min-h-[44px] sm:min-h-[36px] bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27]"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApptStatus(a.id, 'rejected')}
                          className="px-3.5 py-2.5 min-h-[44px] sm:min-h-[36px] bg-white border border-[#D8B4B0] text-xs font-medium text-[#7D3632]"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {a.status === 'confirmed' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApptStatus(a.id, 'completed')}
                          className="px-3.5 py-2.5 min-h-[44px] sm:min-h-[36px] bg-[#2C201B] text-[#FAF7F2] text-xs font-medium"
                        >
                          Mark Completed
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApptStatus(a.id, 'cancelled')}
                          className="px-3.5 py-2.5 min-h-[44px] sm:min-h-[36px] bg-white border border-[#D8CBB8] text-xs font-medium text-[#6B584E]"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {confirmDeleteApptId === a.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDeleteAppointment(a.id)}
                          className="px-3 py-2.5 min-h-[44px] sm:min-h-[36px] bg-[#7D3632] text-white text-xs font-medium"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteApptId(null)}
                          className="px-3 py-2.5 min-h-[44px] sm:min-h-[36px] bg-white border border-[#D8CBB8] text-xs text-[#6B584E]"
                        >
                          Keep
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteApptId(a.id)}
                        aria-label={`Delete appointment #${a.id}`}
                        className="px-3 py-2.5 min-h-[44px] sm:min-h-[36px] bg-white border border-[#D8B4B0] text-xs font-medium text-[#7D3632] hover:bg-[#F9EAE8] flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. SERVICES */}
      {tab === 'services' && (
        <div className="pt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif-display text-2xl text-[#2C201B]">
              Service Catalogue ({services.length})
            </h2>
            <button
              type="button"
              onClick={() =>
                setEditingService({
                  categoryId: categories[0]?.id,
                  name: '',
                  description: '',
                  priceNgn: 25000,
                  durationMinutes: 60,
                  imageUrl: PRESET_IMAGES[0].url,
                  isActive: true,
                  isFeatured: false,
                })
              }
              className="px-4 py-2.5 min-h-[44px] bg-[#2C201B] text-[#FAF7F2] text-xs font-medium flex items-center gap-2"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Service</span>
            </button>
          </div>

          {editingService && (
            <form
              onSubmit={handleSaveService}
              className="p-4 sm:p-6 bg-[#F2ECE3] border border-[#2C201B] space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-serif-display text-2xl text-[#2C201B]">
                  {editingService.id ? 'Edit Service' : 'New Sanctuary Service'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingService(null)}
                  aria-label="Close service editor"
                  className="w-11 h-11 flex items-center justify-center -mr-2"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select
                    value={editingService.categoryId ?? ''}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        categoryId: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Service Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editingService.name ?? ''}
                    onChange={(e) =>
                      setEditingService({ ...editingService, name: e.target.value })
                    }
                    className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Price (NGN ₦)
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={editingService.priceNgn ?? 0}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        priceNgn: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    required
                    min={15}
                    step={15}
                    value={editingService.durationMinutes ?? 60}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        durationMinutes: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Description</label>
                <textarea
                  required
                  rows={2}
                  value={editingService.description ?? ''}
                  onChange={(e) =>
                    setEditingService({
                      ...editingService,
                      description: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Image (Preset or Upload)
                  </label>
                  <select
                    value={editingService.imageUrl ?? ''}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        imageUrl: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs min-h-[44px] mb-2"
                  >
                    {PRESET_IMAGES.map((img) => (
                      <option key={img.url} value={img.url}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const dataUrl = await fileToResizedDataUrl(file);
                      setEditingService({ ...editingService, imageUrl: dataUrl });
                    }}
                    className="text-xs text-[#6B584E] w-full"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                  <label className="flex items-center gap-2 text-xs min-h-[40px]">
                    <input
                      type="checkbox"
                      checked={editingService.isActive !== false}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          isActive: e.target.checked,
                        })
                      }
                    />
                    <span>Active in booking catalogue</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs min-h-[40px]">
                    <input
                      type="checkbox"
                      checked={Boolean(editingService.isFeatured)}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          isFeatured: e.target.checked,
                        })
                      }
                    />
                    <span>Feature on homepage</span>
                  </label>
                </div>
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-3 sm:py-2.5 min-h-[48px] sm:min-h-0 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium"
              >
                Save Service
              </button>
            </form>
          )}

          <div className="overflow-x-auto bg-white border border-[#E2D6C8]">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-[#F2ECE3] border-b border-[#E2D6C8] text-[#6B584E]">
                <tr>
                  <th className="py-3 px-4 font-medium">Service</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium text-right">Duration</th>
                  <th className="py-3 px-4 font-medium text-right">Price</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2D6C8]">
                {services.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAF7F2]">
                    <td className="py-3 px-4 font-medium text-[#2C201B]">
                      {s.name}
                    </td>
                    <td className="py-3 px-4 text-[#6B584E]">{s.categoryName}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#6B584E]">
                      {formatDuration(s.durationMinutes)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#2C201B]">
                      {formatNgn(s.priceNgn)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={
                          s.isActive ? 'text-[#2D5A3C]' : 'text-[#7D3632]'
                        }
                      >
                        {s.isActive ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditingService(s)}
                        className="text-[#2C201B] underline py-1.5 px-1"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleServiceActive(s)}
                        className="text-[#9D6B67] underline py-1.5 px-1"
                      >
                        {s.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. GALLERY */}
      {tab === 'gallery' && (
        <div className="pt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif-display text-2xl text-[#2C201B]">
              Portfolio Gallery ({gallery.length})
            </h2>
            <button
              type="button"
              onClick={() =>
                setGalleryForm({
                  title: '',
                  category: services[0]?.name || 'Stitch Braiding of All Kind',
                  caption: '',
                  imageUrl: PRESET_IMAGES[0].url,
                })
              }
              className="px-4 py-2.5 min-h-[44px] bg-[#2C201B] text-[#FAF7F2] text-xs font-medium flex items-center gap-2"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Gallery Image</span>
            </button>
          </div>

          {galleryForm && (
            <form
              onSubmit={handleSaveGallery}
              className="p-4 sm:p-6 bg-[#F2ECE3] border border-[#2C201B] space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-serif-display text-2xl text-[#2C201B]">
                  {galleryForm.id ? 'Edit Portfolio Piece' : 'Add Portfolio Piece'}
                </h3>
                <button
                  type="button"
                  onClick={() => setGalleryForm(null)}
                  aria-label="Close gallery form"
                  className="w-11 h-11 flex items-center justify-center -mr-2"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={galleryForm.title}
                    onChange={(e) =>
                      setGalleryForm({ ...galleryForm, title: e.target.value })
                    }
                    className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Service</label>
                  <select
                    value={galleryForm.category}
                    onChange={(e) =>
                      setGalleryForm({ ...galleryForm, category: e.target.value })
                    }
                    className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                  >
                    {services.map((svc) => (
                      <option key={svc.id} value={svc.name}>
                        {svc.name}
                      </option>
                    ))}
                    {galleryForm.category &&
                      !services.some((svc) => svc.name === galleryForm.category) && (
                        <option value={galleryForm.category}>
                          {galleryForm.category}
                        </option>
                      )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Upload Image File
                  </label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const dataUrl = await fileToResizedDataUrl(file);
                      setGalleryForm({ ...galleryForm, imageUrl: dataUrl });
                    }}
                    className="text-xs text-[#6B584E] w-full py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Or Image URL / Path
                  </label>
                  <input
                    type="text"
                    required
                    value={galleryForm.imageUrl}
                    onChange={(e) =>
                      setGalleryForm({ ...galleryForm, imageUrl: e.target.value })
                    }
                    className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Caption</label>
                  <input
                    type="text"
                    value={galleryForm.caption}
                    onChange={(e) =>
                      setGalleryForm({ ...galleryForm, caption: e.target.value })
                    }
                    className="w-full px-3 py-2.5 sm:py-2 bg-white border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-3 sm:py-2.5 min-h-[48px] sm:min-h-0 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium"
              >
                Save Portfolio Item
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {gallery.map((g) => (
              <div
                key={g.id}
                className="bg-white border border-[#E2D6C8] flex flex-col"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#F2ECE3]">
                  <ResilientImage src={g.imageUrl} alt={g.title} />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#9D6B67]">{g.category}</p>
                    <h3 className="font-serif-display text-xl text-[#2C201B]">
                      {g.title}
                    </h3>
                    {g.caption && (
                      <p className="text-xs text-[#6B584E] mt-1">{g.caption}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#E2D6C8]">
                    <button
                      type="button"
                      onClick={() =>
                        setGalleryForm({
                          id: g.id,
                          title: g.title,
                          category: g.category,
                          caption: g.caption || '',
                          imageUrl: g.imageUrl,
                        })
                      }
                      className="text-xs text-[#2C201B] underline min-h-[40px] px-1"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGallery(g.id)}
                      className="text-xs text-[#7D3632] flex items-center gap-1 min-h-[40px] px-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. REVIEWS */}
      {tab === 'reviews' && (
        <div className="pt-6 space-y-4">
          <h2 className="font-serif-display text-2xl text-[#2C201B]">
            Guest Reviews &amp; Moderation ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <p className="p-6 bg-white border border-[#E2D6C8] text-sm text-[#6B584E]">
              No reviews submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div
                  key={r.id}
                  className="p-4 sm:p-5 bg-white border border-[#E2D6C8] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-semibold uppercase text-[#2C201B]">
                        {r.status}
                      </span>
                      <span className="text-[#B08D57] font-medium tabular-nums">
                        {r.rating} / 5 Stars
                      </span>
                      <span className="text-[#6B584E]">{r.serviceName}</span>
                    </div>
                    <p className="text-sm text-[#2C201B]">{r.comment}</p>
                    {r.serviceFeedback && (
                      <p className="text-xs text-[#6B584E] italic">
                        Feedback: {r.serviceFeedback}
                      </p>
                    )}
                    <p className="text-xs text-[#6B584E] break-words">
                      By {r.customerName} ({r.customerEmail})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {r.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleModerateReview(r.id, 'approved')}
                        className="px-3.5 py-2.5 min-h-[44px] sm:min-h-[36px] bg-[#2C201B] text-[#FAF7F2] text-xs font-medium"
                      >
                        Approve
                      </button>
                    )}
                    {r.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleModerateReview(r.id, 'rejected')}
                        className="px-3.5 py-2.5 min-h-[44px] sm:min-h-[36px] bg-white border border-[#D8CBB8] text-xs font-medium"
                      >
                        Reject
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteReview(r.id)}
                      aria-label={`Delete review by ${r.customerName}`}
                      className="p-2.5 min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center text-[#7D3632] border border-[#D8B4B0]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. CUSTOMERS */}
      {tab === 'customers' && (
        <div className="pt-6 space-y-4">
          <h2 className="font-serif-display text-2xl text-[#2C201B]">
            Registered Guests ({customers.length})
          </h2>
          <div className="space-y-3">
            {customers.map((c) => {
              const expanded = expandedCustomerId === c.id;
              return (
                <div key={c.id} className="bg-white border border-[#E2D6C8]">
                  <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="font-serif-display text-xl text-[#2C201B]">
                        {c.fullName}
                      </h3>
                      <p className="text-xs text-[#6B584E] break-words">
                        {c.email}
                        {c.phone ? ` · ${c.phone}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs tabular-nums">
                      <div>
                        <span className="text-[#6B584E]">Bookings: </span>
                        <strong className="text-[#2C201B]">{c.totalBookings}</strong>
                      </div>
                      <div>
                        <span className="text-[#6B584E]">Completed Spend: </span>
                        <strong className="text-[#2C201B]">
                          {formatNgn(c.totalSpendNgn)}
                        </strong>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCustomerId(expanded ? null : c.id)
                        }
                        className="underline text-[#2C201B] min-h-[40px] py-1"
                      >
                        {expanded ? 'Hide History' : 'View History'}
                      </button>
                    </div>
                  </div>
                  {expanded && (
                    <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-[#E2D6C8] bg-[#FAF7F2] space-y-2">
                      {c.history.length === 0 ? (
                        <p className="text-xs text-[#6B584E]">No bookings yet.</p>
                      ) : (
                        c.history.map((h) => (
                          <div
                            key={h.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs tabular-nums"
                          >
                            <span>
                              {h.appointmentDate} {formatTimeDisplay(h.startTime)} ·{' '}
                              {h.serviceName}
                            </span>
                            <span className="capitalize text-[#6B584E]">
                              {h.status} · {formatNgn(h.priceNgn)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 7. SETTINGS, HOURS & BLOCKED DATES */}
      {tab === 'settings' && settings && (
        <div className="pt-6 space-y-8">
          <form
            onSubmit={handleSaveSettings}
            className="p-4 sm:p-6 bg-white border border-[#E2D6C8] space-y-6"
          >
            <h2 className="font-serif-display text-2xl text-[#2C201B]">
              Sanctuary Contact, Scheduling &amp; Policy Configuration
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Business Name
                </label>
                <input
                  type="text"
                  value={settings.businessName}
                  onChange={(e) =>
                    setSettings({ ...settings, businessName: e.target.value })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Address</label>
                <input
                  type="text"
                  value={settings.address}
                  onChange={(e) =>
                    setSettings({ ...settings, address: e.target.value })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Phone</label>
                <input
                  type="text"
                  value={settings.phone}
                  onChange={(e) =>
                    setSettings({ ...settings, phone: e.target.value })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">WhatsApp</label>
                <input
                  type="text"
                  value={settings.whatsapp}
                  onChange={(e) =>
                    setSettings({ ...settings, whatsapp: e.target.value })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Concierge Email
                </label>
                <input
                  type="email"
                  value={settings.email}
                  onChange={(e) =>
                    setSettings({ ...settings, email: e.target.value })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Concurrent Capacity (Appointments per slot)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={settings.concurrentCapacity}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      concurrentCapacity: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Booking Notice Period (Hours)
                </label>
                <input
                  type="number"
                  min={0}
                  value={settings.bookingNoticeHours}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      bookingNoticeHours: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Cancellation Notice Period (Hours)
                </label>
                <input
                  type="number"
                  min={0}
                  value={settings.cancellationNoticeHours}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      cancellationNoticeHours: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Slot Interval (Minutes)
                </label>
                <select
                  value={settings.slotIntervalMinutes}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      slotIntervalMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                >
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Cancellation Policy
                </label>
                <textarea
                  rows={2}
                  value={settings.cancellationPolicy}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      cancellationPolicy: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Rescheduling Policy
                </label>
                <textarea
                  rows={2}
                  value={settings.reschedulingPolicy}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      reschedulingPolicy: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs"
                />
              </div>
            </div>

            {/* Weekly Hours & Breaks */}
            <div className="space-y-3">
              <h3 className="font-serif-display text-xl text-[#2C201B]">
                Weekly Operating Hours &amp; Midday Breaks
              </h3>
              <div className="divide-y divide-[#E2D6C8] border border-[#E2D6C8]">
                {hours.map((h) => (
                  <div
                    key={h.dayOfWeek}
                    className="p-3.5 sm:p-3 grid grid-cols-2 sm:grid-cols-6 gap-2.5 sm:gap-3 items-center text-xs"
                  >
                    <span className="font-medium text-[#2C201B] text-sm sm:text-xs">
                      {h.dayName}
                    </span>
                    <label className="flex items-center justify-end sm:justify-start gap-2 min-h-[36px]">
                      <input
                        type="checkbox"
                        checked={h.isOpen}
                        onChange={(e) =>
                          setHours((prev) =>
                            prev.map((row) =>
                              row.dayOfWeek === h.dayOfWeek
                                ? { ...row, isOpen: e.target.checked }
                                : row,
                            ),
                          )
                        }
                      />
                      <span>{h.isOpen ? 'Open' : 'Closed'}</span>
                    </label>
                    <div>
                      <span className="block text-[11px] text-[#6B584E] mb-1 sm:hidden">
                        Opens
                      </span>
                      <input
                        type="time"
                        disabled={!h.isOpen}
                        aria-label={`${h.dayName} opening time`}
                        value={h.openTime}
                        onChange={(e) =>
                          setHours((prev) =>
                            prev.map((row) =>
                              row.dayOfWeek === h.dayOfWeek
                                ? { ...row, openTime: e.target.value }
                                : row,
                            ),
                          )
                        }
                        className="w-full px-2.5 py-2 sm:py-1 border border-[#D8CBB8] bg-[#FAF7F2] text-base sm:text-xs min-h-[44px] sm:min-h-0"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#6B584E] mb-1 sm:hidden">
                        Closes
                      </span>
                      <input
                        type="time"
                        disabled={!h.isOpen}
                        aria-label={`${h.dayName} closing time`}
                        value={h.closeTime}
                        onChange={(e) =>
                          setHours((prev) =>
                            prev.map((row) =>
                              row.dayOfWeek === h.dayOfWeek
                                ? { ...row, closeTime: e.target.value }
                                : row,
                            ),
                          )
                        }
                        className="w-full px-2.5 py-2 sm:py-1 border border-[#D8CBB8] bg-[#FAF7F2] text-base sm:text-xs min-h-[44px] sm:min-h-0"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#6B584E] mb-1 sm:hidden">
                        Break Start
                      </span>
                      <input
                        type="time"
                        disabled={!h.isOpen}
                        aria-label={`${h.dayName} break start`}
                        value={h.breakStart || ''}
                        placeholder="Break Start"
                        onChange={(e) =>
                          setHours((prev) =>
                            prev.map((row) =>
                              row.dayOfWeek === h.dayOfWeek
                                ? { ...row, breakStart: e.target.value || null }
                                : row,
                            ),
                          )
                        }
                        className="w-full px-2.5 py-2 sm:py-1 border border-[#D8CBB8] bg-[#FAF7F2] text-base sm:text-xs min-h-[44px] sm:min-h-0"
                      />
                    </div>
                    <div>
                      <span className="block text-[11px] text-[#6B584E] mb-1 sm:hidden">
                        Break End
                      </span>
                      <input
                        type="time"
                        disabled={!h.isOpen}
                        aria-label={`${h.dayName} break end`}
                        value={h.breakEnd || ''}
                        placeholder="Break End"
                        onChange={(e) =>
                          setHours((prev) =>
                            prev.map((row) =>
                              row.dayOfWeek === h.dayOfWeek
                                ? { ...row, breakEnd: e.target.value || null }
                                : row,
                            ),
                          )
                        }
                        className="w-full px-2.5 py-2 sm:py-1 border border-[#D8CBB8] bg-[#FAF7F2] text-base sm:text-xs min-h-[44px] sm:min-h-0"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 sm:py-2.5 min-h-[48px] sm:min-h-0 bg-[#2C201B] text-[#FAF7F2] text-xs font-medium hover:bg-[#3F2E27]"
            >
              Save Business Settings &amp; Hours
            </button>
          </form>

          {/* Blocked Dates */}
          <div className="p-4 sm:p-6 bg-white border border-[#E2D6C8] space-y-4">
            <h2 className="font-serif-display text-2xl text-[#2C201B]">
              Blocked Dates &amp; Private Events
            </h2>
            <form
              onSubmit={handleAddBlockedDate}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={newBlock.blockedDate}
                  onChange={(e) =>
                    setNewBlock({ ...newBlock, blockedDate: e.target.value })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">
                  Start Time (Optional)
                </label>
                <input
                  type="time"
                  value={newBlock.startTime}
                  onChange={(e) =>
                    setNewBlock({ ...newBlock, startTime: e.target.value })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">End Time (Optional)</label>
                <input
                  type="time"
                  value={newBlock.endTime}
                  onChange={(e) =>
                    setNewBlock({ ...newBlock, endTime: e.target.value })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">Reason</label>
                <input
                  type="text"
                  required
                  placeholder="Public holiday / VIP event"
                  value={newBlock.reason}
                  onChange={(e) =>
                    setNewBlock({ ...newBlock, reason: e.target.value })
                  }
                  className="w-full px-3 py-2.5 sm:py-2 bg-[#FAF7F2] border border-[#D8CBB8] text-base sm:text-xs min-h-[44px]"
                />
              </div>
              <button
                type="submit"
                className="w-full px-4 py-2.5 sm:py-2 min-h-[44px] bg-[#2C201B] text-[#FAF7F2] text-xs font-medium"
              >
                Block Window
              </button>
            </form>

            {blockedDates.length === 0 ? (
              <p className="text-xs text-[#6B584E]">
                No blocked dates currently scheduled.
              </p>
            ) : (
              <div className="divide-y divide-[#E2D6C8]">
                {blockedDates.map((b) => (
                  <div
                    key={b.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <span className="tabular-nums">
                      <strong>{b.blockedDate}</strong>{' '}
                      {b.startTime && b.endTime
                        ? `(${formatTimeDisplay(b.startTime)}–${formatTimeDisplay(b.endTime)})`
                        : '(Full Day)'}{' '}
                      — {b.reason}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteBlockedDate(b.id)}
                      className="self-start sm:self-auto text-[#7D3632] underline min-h-[40px] py-1"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
