export interface Profile {
  id: number;
  uid: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'admin' | string;
  createdAt: string;
}

export interface ServiceCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
}

export interface ServiceItem {
  id: number;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  slug: string;
  description: string;
  priceNgn: number;
  durationMinutes: number;
  imageUrl: string | null;
  isActive: boolean;
  isFeatured: boolean;
}

export interface StaffMember {
  id: number;
  fullName: string;
  specialty: string;
  bio: string | null;
  isActive: boolean;
}

export interface GalleryItem {
  id: number;
  title: string;
  category: string;
  caption: string | null;
  imageUrl: string;
  isFeatured: boolean;
  sortOrder: number;
}

export interface PublicReview {
  id: number;
  rating: number;
  comment: string;
  serviceFeedback: string | null;
  createdAt: string;
  customerName: string;
  serviceName: string;
}

export interface BusinessSettings {
  id: number;
  businessName: string;
  tagline: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  bookingNoticeHours: number;
  cancellationNoticeHours: number;
  slotIntervalMinutes: number;
  concurrentCapacity: number;
  cancellationPolicy: string;
  reschedulingPolicy: string;
}

export interface BusinessHour {
  id: number;
  dayOfWeek: number;
  dayName: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  breakStart: string | null;
  breakEnd: string | null;
}

export interface BlockedDate {
  id: number;
  blockedDate: string;
  startTime: string | null;
  endTime: string | null;
  reason: string;
}

export interface PublicOverview {
  settings: BusinessSettings | null;
  businessHours: BusinessHour[];
  categories: ServiceCategory[];
  services: ServiceItem[];
  staff: StaffMember[];
  gallery: GalleryItem[];
  reviews: PublicReview[];
}

export interface AvailableSlot {
  startTime: string;
  endTime: string;
  displayTime: string;
  remainingCapacity: number;
}

export interface AvailabilityResponse {
  date: string;
  serviceId: number;
  durationMinutes: number;
  isOpen: boolean;
  closedReason: string | null;
  slots: AvailableSlot[];
}

export interface CustomerAppointment {
  id: number;
  serviceId: number;
  serviceName: string;
  categoryName: string;
  staffId: number | null;
  staffName: string | null;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  priceNgn: number;
  durationMinutes: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected';
  notes: string | null;
  cancellationReason: string | null;
  createdAt: string;
  reviewId: number | null;
  reviewRating: number | null;
  reviewStatus: string | null;
}

export interface NotificationItem {
  id: number;
  recipientEmail: string;
  eventType: string;
  channel: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

export interface AdminAppointment extends CustomerAppointment {
  customerId: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  adminNotes: string | null;
}

export interface AdminDashboardData {
  kpis: {
    totalAppointments: number;
    todayAppointments: number;
    pendingBookings: number;
    confirmedBookings: number;
    completedAppointments: number;
    totalCustomers: number;
    completedRevenueNgn: number;
    pendingReviews: number;
  };
  trends: Array<{
    date: string;
    bookings: number;
    revenueNgn: number;
  }>;
  notifications: NotificationItem[];
}

export interface AdminReviewItem {
  id: number;
  rating: number;
  comment: string;
  serviceFeedback: string | null;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  customerName: string;
  customerEmail: string;
  serviceName: string;
}

export interface AdminCustomerItem {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  createdAt: string;
  totalBookings: number;
  totalSpendNgn: number;
  history: Array<{
    id: number;
    appointmentDate: string;
    startTime: string;
    status: string;
    priceNgn: number;
    serviceName: string;
  }>;
}
