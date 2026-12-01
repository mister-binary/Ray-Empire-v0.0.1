import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable(
  'profiles',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    fullName: text('full_name').notNull(),
    email: text('email').notNull().unique(),
    phone: text('phone'),
    passwordHash: text('password_hash'),
    role: text('role').notNull().default('customer'), // 'customer' | 'admin'
    resetTokenHash: text('reset_token_hash'),
    resetTokenExpiresAt: timestamp('reset_token_expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('profiles_email_idx').on(table.email)],
);

export const serviceCategories = pgTable('service_categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const services = pgTable(
  'services',
  {
    id: serial('id').primaryKey(),
    categoryId: integer('category_id')
      .references(() => serviceCategories.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull(),
    priceNgn: integer('price_ngn').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    imageUrl: text('image_url'),
    isActive: boolean('is_active').notNull().default(true),
    isFeatured: boolean('is_featured').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('services_category_idx').on(table.categoryId),
    index('services_active_idx').on(table.isActive),
  ],
);

export const staffMembers = pgTable('staff_members', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  specialty: text('specialty').notNull(),
  bio: text('bio'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appointments = pgTable(
  'appointments',
  {
    id: serial('id').primaryKey(),
    customerId: integer('customer_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    serviceId: integer('service_id')
      .references(() => services.id, { onDelete: 'restrict' })
      .notNull(),
    staffId: integer('staff_id').references(() => staffMembers.id, {
      onDelete: 'set null',
    }),
    appointmentDate: text('appointment_date').notNull(), // YYYY-MM-DD
    startTime: text('start_time').notNull(), // HH:mm
    endTime: text('end_time').notNull(), // HH:mm
    priceNgn: integer('price_ngn').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    status: text('status').notNull().default('pending'), // 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected'
    notes: text('notes'),
    adminNotes: text('admin_notes'),
    cancellationReason: text('cancellation_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('appointments_date_idx').on(table.appointmentDate),
    index('appointments_customer_idx').on(table.customerId),
    index('appointments_status_idx').on(table.status),
  ],
);

export const reviews = pgTable(
  'reviews',
  {
    id: serial('id').primaryKey(),
    appointmentId: integer('appointment_id')
      .references(() => appointments.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    customerId: integer('customer_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    serviceId: integer('service_id')
      .references(() => services.id, { onDelete: 'cascade' })
      .notNull(),
    rating: integer('rating').notNull(),
    comment: text('comment').notNull(),
    serviceFeedback: text('service_feedback'),
    status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('reviews_status_idx').on(table.status),
    index('reviews_service_idx').on(table.serviceId),
  ],
);

export const galleryImages = pgTable('gallery_images', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(), // 'Hair' | 'Nails' | 'Makeup' | 'Sanctuary'
  caption: text('caption'),
  imageUrl: text('image_url').notNull(),
  isFeatured: boolean('is_featured').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businessSettings = pgTable('business_settings', {
  id: serial('id').primaryKey(),
  businessName: text('business_name').notNull().default('Ray Empire'),
  tagline: text('tagline').notNull(),
  address: text('address').notNull(),
  phone: text('phone').notNull(),
  whatsapp: text('whatsapp').notNull(),
  email: text('email').notNull(),
  instagramUrl: text('instagram_url'),
  tiktokUrl: text('tiktok_url'),
  bookingNoticeHours: integer('booking_notice_hours').notNull().default(2),
  cancellationNoticeHours: integer('cancellation_notice_hours').notNull().default(12),
  slotIntervalMinutes: integer('slot_interval_minutes').notNull().default(30),
  concurrentCapacity: integer('concurrent_capacity').notNull().default(2),
  cancellationPolicy: text('cancellation_policy').notNull(),
  reschedulingPolicy: text('rescheduling_policy').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const businessHours = pgTable('business_hours', {
  id: serial('id').primaryKey(),
  dayOfWeek: integer('day_of_week').notNull().unique(), // 0 = Sun ... 6 = Sat
  dayName: text('day_name').notNull(),
  isOpen: boolean('is_open').notNull().default(true),
  openTime: text('open_time').notNull().default('09:00'),
  closeTime: text('close_time').notNull().default('19:00'),
  breakStart: text('break_start'),
  breakEnd: text('break_end'),
});

export const blockedDates = pgTable('blocked_dates', {
  id: serial('id').primaryKey(),
  blockedDate: text('blocked_date').notNull(), // YYYY-MM-DD
  startTime: text('start_time'), // null = full day
  endTime: text('end_time'),
  reason: text('reason').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    recipientEmail: text('recipient_email').notNull(),
    recipientPhone: text('recipient_phone'),
    appointmentId: integer('appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    eventType: text('event_type').notNull(),
    channel: text('channel').notNull().default('in_app'),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    status: text('status').notNull().default('queued'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('notifications_recipient_idx').on(table.recipientEmail)],
);

// Relations
export const profilesRelations = relations(profiles, ({ many }) => ({
  appointments: many(appointments),
  reviews: many(reviews),
}));

export const serviceCategoriesRelations = relations(serviceCategories, ({ many }) => ({
  services: many(services),
}));

export const servicesRelations = relations(services, ({ one, many }) => ({
  category: one(serviceCategories, {
    fields: [services.categoryId],
    references: [serviceCategories.id],
  }),
  appointments: many(appointments),
  reviews: many(reviews),
}));

export const staffMembersRelations = relations(staffMembers, ({ many }) => ({
  appointments: many(appointments),
}));

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  customer: one(profiles, {
    fields: [appointments.customerId],
    references: [profiles.id],
  }),
  service: one(services, {
    fields: [appointments.serviceId],
    references: [services.id],
  }),
  staff: one(staffMembers, {
    fields: [appointments.staffId],
    references: [staffMembers.id],
  }),
  review: one(reviews),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  appointment: one(appointments, {
    fields: [reviews.appointmentId],
    references: [appointments.id],
  }),
  customer: one(profiles, {
    fields: [reviews.customerId],
    references: [profiles.id],
  }),
  service: one(services, {
    fields: [reviews.serviceId],
    references: [services.id],
  }),
}));
