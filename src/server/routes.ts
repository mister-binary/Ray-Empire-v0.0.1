import crypto from 'node:crypto';
import express, { Router } from 'express';
import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  appointments,
  blockedDates,
  businessHours,
  businessSettings,
  galleryImages,
  notifications,
  profiles,
  reviews,
  serviceCategories,
  services,
  staffMembers,
} from '../db/schema.ts';
import {
  canCustomerModifyAppointment,
  computeAvailableSlots,
  formatTimeDisplay,
  parseTimeToMinutes,
  minutesToTime,
} from '../lib/scheduling.ts';
import {
  AuthRequest,
  getInitialAdminEmail,
  hashPassword,
  requireAdmin,
  requireAuth,
  sanitizeProfile,
  signSessionToken,
  verifyPassword,
} from './auth.ts';
import { dispatchNotification } from './notifications.ts';
import { ensureSeedData } from './seed.ts';

const SAFE_IMAGE_DATA_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

function isValidImageUrl(url?: string | null): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/') || url.startsWith('/assets/')) return true;
  if (SAFE_IMAGE_DATA_RE.test(url) && url.length <= 2_800_000) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidDateStr(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

function isValidTimeStr(timeStr: string): boolean {
  return /^\d{2}:\d{2}$/.test(timeStr);
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') +
    '-' +
    crypto.randomBytes(2).toString('hex')
  );
}

export function createApiRouter(): Router {
  const router = Router();
  router.use(express.json({ limit: '4mb' }));

  // Health endpoint
  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // AUTHENTICATION & PROFILES
  // ───────────────────────────────────────────────────────────────────────────
  router.post('/auth/register', async (req, res) => {
    try {
      await ensureSeedData();
      const { fullName, email, phone, password } = req.body ?? {};
      if (
        typeof fullName !== 'string' ||
        fullName.trim().length < 2 ||
        typeof email !== 'string' ||
        !email.includes('@') ||
        typeof password !== 'string' ||
        password.length < 8
      ) {
        return res.status(400).json({
          error:
            'Please provide a valid full name, email address, and a password of at least 8 characters.',
        });
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (normalizedEmail === getInitialAdminEmail()) {
        return res.status(403).json({
          error: 'This email is reserved for the sanctuary administrator.',
        });
      }

      const existing = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.email, normalizedEmail))
        .limit(1);

      if (existing.length > 0) {
        return res.status(409).json({
          error: 'An account with this email already exists. Please sign in.',
        });
      }

      const [created] = await db
        .insert(profiles)
        .values({
          uid: `local_${crypto.randomUUID()}`,
          fullName: fullName.trim(),
          email: normalizedEmail,
          phone: typeof phone === 'string' && phone.trim() ? phone.trim() : null,
          passwordHash: hashPassword(password),
          role: 'customer', // Strict server-enforced default
        })
        .returning();

      const sanitized = sanitizeProfile(created);
      const token = signSessionToken({
        profileId: created.id,
        uid: created.uid,
        email: created.email,
        role: created.role,
      });

      return res.status(201).json({ token, profile: sanitized });
    } catch (err) {
      console.error('Register error:', err);
      return res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      await ensureSeedData();
      const { email, password } = req.body ?? {};
      if (typeof email !== 'string' || typeof password !== 'string' || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const [found] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, normalizedEmail))
        .limit(1);

      if (!found) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      // Optional env passcode override for initial admin
      const envAdminPasscode = process.env.ADMIN_PASSCODE;
      if (
        found.role === 'admin' &&
        envAdminPasscode &&
        envAdminPasscode.length > 0
      ) {
        const passBuf = Buffer.from(password);
        const envBuf = Buffer.from(envAdminPasscode);
        if (
          passBuf.length === envBuf.length &&
          crypto.timingSafeEqual(passBuf, envBuf)
        ) {
          const token = signSessionToken({
            profileId: found.id,
            uid: found.uid,
            email: found.email,
            role: found.role,
          });
          return res.json({ token, profile: sanitizeProfile(found) });
        }
      }

      if (!found.passwordHash || !verifyPassword(password, found.passwordHash)) {
        return res.status(401).json({
          error:
            found.role === 'admin' && !found.passwordHash
              ? 'Please use Google Sign-In or claim administrator access first.'
              : 'Invalid email or password.',
        });
      }

      const token = signSessionToken({
        profileId: found.id,
        uid: found.uid,
        email: found.email,
        role: found.role,
      });

      return res.json({ token, profile: sanitizeProfile(found) });
    } catch (err) {
      console.error('Login error:', err);
      return res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  router.post('/auth/forgot-password', async (req, res) => {
    try {
      await ensureSeedData();
      const { email } = req.body ?? {};
      if (typeof email !== 'string' || !email.includes('@')) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const [found] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, normalizedEmail))
        .limit(1);

      if (found) {
        const rawCode = String(crypto.randomInt(100000, 999999));
        const tokenHash = crypto.createHash('sha256').update(rawCode).digest('hex');
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

        await db
          .update(profiles)
          .set({
            resetTokenHash: tokenHash,
            resetTokenExpiresAt: expiresAt,
            updatedAt: new Date(),
          })
          .where(eq(profiles.id, found.id));

        await dispatchNotification({
          recipientEmail: found.email,
          recipientPhone: found.phone,
          eventType: 'status_updated',
          channel: 'email',
          subject: 'Ray Empire Password Recovery Code',
          message: `A password reset was requested for your Ray Empire account. Your 6-digit recovery code expires in 15 minutes.`,
        });
      }

      return res.json({
        message:
          'If an account exists for that email, recovery instructions have been dispatched.',
      });
    } catch (err) {
      console.error('Forgot password error:', err);
      return res.status(500).json({ error: 'Unable to process recovery request.' });
    }
  });

  router.post('/auth/reset-password', async (req, res) => {
    try {
      const { email, code, newPassword } = req.body ?? {};
      if (
        typeof email !== 'string' ||
        typeof code !== 'string' ||
        typeof newPassword !== 'string' ||
        newPassword.length < 8
      ) {
        return res.status(400).json({
          error: 'Email, recovery code, and a new password (8+ chars) are required.',
        });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const [found] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, normalizedEmail))
        .limit(1);

      if (
        !found ||
        !found.resetTokenHash ||
        !found.resetTokenExpiresAt ||
        found.resetTokenExpiresAt.getTime() < Date.now()
      ) {
        return res.status(400).json({ error: 'Invalid or expired recovery code.' });
      }

      const providedHash = crypto.createHash('sha256').update(code.trim()).digest('hex');
      if (
        !crypto.timingSafeEqual(
          Buffer.from(providedHash),
          Buffer.from(found.resetTokenHash),
        )
      ) {
        return res.status(400).json({ error: 'Invalid or expired recovery code.' });
      }

      await db
        .update(profiles)
        .set({
          passwordHash: hashPassword(newPassword),
          resetTokenHash: null,
          resetTokenExpiresAt: null,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, found.id));

      return res.json({ message: 'Password updated successfully. You may now sign in.' });
    } catch (err) {
      console.error('Reset password error:', err);
      return res.status(500).json({ error: 'Unable to reset password.' });
    }
  });

  router.get('/auth/admin-status', async (_req, res) => {
    try {
      await ensureSeedData();
      const envConfigured = Boolean(
        process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length > 0,
      );
      const [adminProfile] = await db
        .select({
          passwordHash: profiles.passwordHash,
        })
        .from(profiles)
        .where(eq(profiles.role, 'admin'))
        .limit(1);

      return res.json({
        envConfigured,
        claimed: Boolean(adminProfile?.passwordHash),
      });
    } catch (err) {
      console.error('Admin status check error:', err);
      return res.status(500).json({ error: 'Unable to check administrator status.' });
    }
  });

  router.post('/auth/admin-claim', async (req, res) => {
    try {
      await ensureSeedData();
      if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length > 0) {
        return res.status(409).json({
          error: 'Administrator passcode is already configured via environment secrets.',
        });
      }

      const { password } = req.body ?? {};
      if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({
          error: 'Choose an administrator password with at least 8 characters.',
        });
      }

      const [adminProfile] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.role, 'admin'))
        .limit(1);

      if (!adminProfile) {
        return res.status(404).json({ error: 'Administrator profile not initialized.' });
      }

      if (adminProfile.passwordHash) {
        return res.status(409).json({
          error: 'Administrator access has already been claimed. Please sign in.',
        });
      }

      const [updated] = await db
        .update(profiles)
        .set({
          passwordHash: hashPassword(password),
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, adminProfile.id))
        .returning();

      const token = signSessionToken({
        profileId: updated.id,
        uid: updated.uid,
        email: updated.email,
        role: updated.role,
      });

      return res.json({ token, profile: sanitizeProfile(updated) });
    } catch (err) {
      console.error('Admin claim error:', err);
      return res.status(500).json({ error: 'Unable to complete administrator setup.' });
    }
  });

  router.get('/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ profile: req.profile });
  });

  router.patch('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { fullName, phone } = req.body ?? {};
      if (typeof fullName !== 'string' || fullName.trim().length < 2) {
        return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      }
      const [updated] = await db
        .update(profiles)
        .set({
          fullName: fullName.trim(),
          phone: typeof phone === 'string' && phone.trim() ? phone.trim() : null,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, req.profile!.id))
        .returning();

      return res.json({ profile: sanitizeProfile(updated) });
    } catch (err) {
      console.error('Profile update error:', err);
      return res.status(500).json({ error: 'Unable to update profile.' });
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // PUBLIC CATALOGUE, GALLERY, REVIEWS & AVAILABILITY
  // ───────────────────────────────────────────────────────────────────────────
  router.get('/public/overview', async (_req, res) => {
    try {
      await ensureSeedData();
      const [settingsRows, hoursRows, categoriesRows, servicesRows, staffRows, galleryRows, reviewRows] =
        await Promise.all([
          db.select().from(businessSettings).limit(1),
          db.select().from(businessHours).orderBy(businessHours.dayOfWeek),
          db.select().from(serviceCategories).orderBy(serviceCategories.sortOrder),
          db
            .select({
              id: services.id,
              categoryId: services.categoryId,
              categoryName: serviceCategories.name,
              categorySlug: serviceCategories.slug,
              name: services.name,
              slug: services.slug,
              description: services.description,
              priceNgn: services.priceNgn,
              durationMinutes: services.durationMinutes,
              imageUrl: services.imageUrl,
              isActive: services.isActive,
              isFeatured: services.isFeatured,
            })
            .from(services)
            .innerJoin(serviceCategories, eq(services.categoryId, serviceCategories.id))
            .where(eq(services.isActive, true))
            .orderBy(serviceCategories.sortOrder, services.id),
          db.select().from(staffMembers).where(eq(staffMembers.isActive, true)),
          db.select().from(galleryImages).orderBy(galleryImages.sortOrder, galleryImages.id),
          db
            .select({
              id: reviews.id,
              rating: reviews.rating,
              comment: reviews.comment,
              serviceFeedback: reviews.serviceFeedback,
              createdAt: reviews.createdAt,
              customerName: profiles.fullName,
              serviceName: services.name,
            })
            .from(reviews)
            .innerJoin(profiles, eq(reviews.customerId, profiles.id))
            .innerJoin(services, eq(reviews.serviceId, services.id))
            .where(eq(reviews.status, 'approved'))
            .orderBy(desc(reviews.createdAt)),
        ]);

      return res.json({
        settings: settingsRows[0] || null,
        businessHours: hoursRows,
        categories: categoriesRows,
        services: servicesRows,
        staff: staffRows,
        gallery: galleryRows,
        reviews: reviewRows,
      });
    } catch (err) {
      console.error('Public overview error:', err);
      return res.status(500).json({ error: 'Unable to load Ray Empire catalogue.' });
    }
  });

  router.get('/availability', async (req, res) => {
    try {
      await ensureSeedData();
      const serviceId = Number(req.query.serviceId);
      const dateStr = String(req.query.date || '');
      const staffId = req.query.staffId ? Number(req.query.staffId) : null;
      const excludeAppointmentId = req.query.excludeAppointmentId
        ? Number(req.query.excludeAppointmentId)
        : null;

      if (!serviceId || !isValidDateStr(dateStr)) {
        return res.status(400).json({ error: 'Valid serviceId and date (YYYY-MM-DD) required.' });
      }

      const [service] = await db
        .select()
        .from(services)
        .where(and(eq(services.id, serviceId), eq(services.isActive, true)))
        .limit(1);

      if (!service) {
        return res.status(404).json({ error: 'Selected service is unavailable.' });
      }

      const [year, month, day] = dateStr.split('-').map(Number);
      const dayOfWeek = new Date(year, month - 1, day).getDay();

      const [[settings], [dayHours], dayBlocks, dayBookings] = await Promise.all([
        db.select().from(businessSettings).limit(1),
        db.select().from(businessHours).where(eq(businessHours.dayOfWeek, dayOfWeek)).limit(1),
        db.select().from(blockedDates).where(eq(blockedDates.blockedDate, dateStr)),
        db
          .select({
            id: appointments.id,
            startTime: appointments.startTime,
            endTime: appointments.endTime,
            status: appointments.status,
            staffId: appointments.staffId,
          })
          .from(appointments)
          .where(eq(appointments.appointmentDate, dateStr)),
      ]);

      const filteredBookings = excludeAppointmentId
        ? dayBookings.filter((b) => b.id !== excludeAppointmentId)
        : dayBookings;

      const slots = computeAvailableSlots({
        dateStr,
        serviceDurationMinutes: service.durationMinutes,
        dayHours: dayHours || null,
        blockedWindows: dayBlocks,
        existingAppointments: filteredBookings,
        slotIntervalMinutes: settings?.slotIntervalMinutes ?? 30,
        concurrentCapacity: settings?.concurrentCapacity ?? 2,
        bookingNoticeHours: settings?.bookingNoticeHours ?? 2,
        staffId,
      });

      let closedReason: string | null = null;
      if (!dayHours?.isOpen) {
        closedReason = 'The sanctuary is closed on this day.';
      } else if (dayBlocks.some((b) => !b.startTime)) {
        closedReason = dayBlocks.find((b) => !b.startTime)?.reason || 'Date unavailable.';
      }

      return res.json({
        date: dateStr,
        serviceId: service.id,
        durationMinutes: service.durationMinutes,
        isOpen: Boolean(dayHours?.isOpen) && !dayBlocks.some((b) => !b.startTime),
        closedReason,
        slots,
      });
    } catch (err) {
      console.error('Availability error:', err);
      return res.status(500).json({ error: 'Unable to check available time slots.' });
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // CUSTOMER PORTAL ROUTES (PROTECTED)
  // ───────────────────────────────────────────────────────────────────────────
  router.get('/appointments/mine', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select({
          id: appointments.id,
          serviceId: appointments.serviceId,
          serviceName: services.name,
          categoryName: serviceCategories.name,
          staffId: appointments.staffId,
          staffName: staffMembers.fullName,
          appointmentDate: appointments.appointmentDate,
          startTime: appointments.startTime,
          endTime: appointments.endTime,
          priceNgn: appointments.priceNgn,
          durationMinutes: appointments.durationMinutes,
          status: appointments.status,
          notes: appointments.notes,
          cancellationReason: appointments.cancellationReason,
          createdAt: appointments.createdAt,
          reviewId: reviews.id,
          reviewRating: reviews.rating,
          reviewStatus: reviews.status,
        })
        .from(appointments)
        .innerJoin(services, eq(appointments.serviceId, services.id))
        .innerJoin(serviceCategories, eq(services.categoryId, serviceCategories.id))
        .leftJoin(staffMembers, eq(appointments.staffId, staffMembers.id))
        .leftJoin(reviews, eq(reviews.appointmentId, appointments.id))
        .where(eq(appointments.customerId, req.profile!.id))
        .orderBy(desc(appointments.appointmentDate), desc(appointments.startTime));

      return res.json({ appointments: rows });
    } catch (err) {
      console.error('Fetch customer appointments error:', err);
      return res.status(500).json({ error: 'Unable to load your appointments.' });
    }
  });

  router.post('/appointments', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { serviceId, appointmentDate, startTime, staffId, notes } = req.body ?? {};
      const parsedServiceId = Number(serviceId);
      const parsedStaffId = staffId ? Number(staffId) : null;

      if (
        !parsedServiceId ||
        typeof appointmentDate !== 'string' ||
        !isValidDateStr(appointmentDate) ||
        typeof startTime !== 'string' ||
        !isValidTimeStr(startTime)
      ) {
        return res.status(400).json({
          error: 'Please select a valid service, preferred date, and appointment time.',
        });
      }

      const [service] = await db
        .select()
        .from(services)
        .where(and(eq(services.id, parsedServiceId), eq(services.isActive, true)))
        .limit(1);

      if (!service) {
        return res.status(404).json({ error: 'Selected service is not currently available.' });
      }

      const [year, month, day] = appointmentDate.split('-').map(Number);
      const dayOfWeek = new Date(year, month - 1, day).getDay();

      // Server-side transactional availability validation to prevent race-condition double bookings
      const created = await db.transaction(async (tx) => {
        const [[settings], [dayHours], dayBlocks, dayBookings] = await Promise.all([
          tx.select().from(businessSettings).limit(1),
          tx
            .select()
            .from(businessHours)
            .where(eq(businessHours.dayOfWeek, dayOfWeek))
            .limit(1),
          tx.select().from(blockedDates).where(eq(blockedDates.blockedDate, appointmentDate)),
          tx
            .select({
              startTime: appointments.startTime,
              endTime: appointments.endTime,
              status: appointments.status,
              staffId: appointments.staffId,
            })
            .from(appointments)
            .where(eq(appointments.appointmentDate, appointmentDate)),
        ]);

        const available = computeAvailableSlots({
          dateStr: appointmentDate,
          serviceDurationMinutes: service.durationMinutes,
          dayHours: dayHours || null,
          blockedWindows: dayBlocks,
          existingAppointments: dayBookings,
          slotIntervalMinutes: settings?.slotIntervalMinutes ?? 30,
          concurrentCapacity: settings?.concurrentCapacity ?? 2,
          bookingNoticeHours: settings?.bookingNoticeHours ?? 2,
          staffId: parsedStaffId,
        });

        const matchingSlot = available.find((s) => s.startTime === startTime);
        if (!matchingSlot) {
          throw new Error('SLOT_UNAVAILABLE');
        }

        const endTime = minutesToTime(
          parseTimeToMinutes(startTime) + service.durationMinutes,
        );

        const [inserted] = await tx
          .insert(appointments)
          .values({
            customerId: req.profile!.id,
            serviceId: service.id,
            staffId: parsedStaffId,
            appointmentDate,
            startTime,
            endTime,
            priceNgn: service.priceNgn,
            durationMinutes: service.durationMinutes,
            status: 'pending',
            notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
          })
          .returning();

        return inserted;
      });

      await dispatchNotification({
        recipientEmail: req.profile!.email,
        recipientPhone: req.profile!.phone,
        appointmentId: created.id,
        eventType: 'booking_received',
        subject: `Appointment Request Received — ${service.name}`,
        message: `Your request for ${service.name} on ${appointmentDate} at ${formatTimeDisplay(startTime)} is pending confirmation from our concierge.`,
      });

      return res.status(201).json({ appointment: created });
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'SLOT_UNAVAILABLE') {
        return res.status(409).json({
          error: 'That appointment slot is no longer available. Please choose another time.',
        });
      }
      console.error('Create appointment error:', err);
      return res.status(500).json({ error: 'Unable to complete your booking.' });
    }
  });

  router.patch('/appointments/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const { reason } = req.body ?? {};
      const [existing] = await db
        .select()
        .from(appointments)
        .where(eq(appointments.id, id))
        .limit(1);

      if (!existing || existing.customerId !== req.profile!.id) {
        return res.status(404).json({ error: 'Appointment not found.' });
      }

      const [settings] = await db.select().from(businessSettings).limit(1);
      const policyCheck = canCustomerModifyAppointment({
        appointmentDate: existing.appointmentDate,
        startTime: existing.startTime,
        status: existing.status,
        cancellationNoticeHours: settings?.cancellationNoticeHours ?? 12,
      });

      if (!policyCheck.allowed) {
        return res.status(400).json({ error: policyCheck.reason });
      }

      const [updated] = await db
        .update(appointments)
        .set({
          status: 'cancelled',
          cancellationReason:
            typeof reason === 'string' && reason.trim()
              ? reason.trim()
              : 'Cancelled by guest',
          updatedAt: new Date(),
        })
        .where(eq(appointments.id, id))
        .returning();

      await dispatchNotification({
        recipientEmail: req.profile!.email,
        recipientPhone: req.profile!.phone,
        appointmentId: id,
        eventType: 'booking_cancelled',
        subject: 'Appointment Cancelled — Ray Empire',
        message: `Your appointment on ${existing.appointmentDate} at ${formatTimeDisplay(existing.startTime)} has been cancelled.`,
      });

      return res.json({ appointment: updated });
    } catch (err) {
      console.error('Cancel appointment error:', err);
      return res.status(500).json({ error: 'Unable to cancel appointment.' });
    }
  });

  router.patch('/appointments/:id/reschedule', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const { appointmentDate, startTime } = req.body ?? {};

      if (
        typeof appointmentDate !== 'string' ||
        !isValidDateStr(appointmentDate) ||
        typeof startTime !== 'string' ||
        !isValidTimeStr(startTime)
      ) {
        return res.status(400).json({ error: 'Valid new date and start time are required.' });
      }

      const [existing] = await db
        .select()
        .from(appointments)
        .where(eq(appointments.id, id))
        .limit(1);

      if (!existing || existing.customerId !== req.profile!.id) {
        return res.status(404).json({ error: 'Appointment not found.' });
      }

      const [settings] = await db.select().from(businessSettings).limit(1);
      const policyCheck = canCustomerModifyAppointment({
        appointmentDate: existing.appointmentDate,
        startTime: existing.startTime,
        status: existing.status,
        cancellationNoticeHours: settings?.cancellationNoticeHours ?? 12,
      });

      if (!policyCheck.allowed) {
        return res.status(400).json({ error: policyCheck.reason });
      }

      const [year, month, day] = appointmentDate.split('-').map(Number);
      const dayOfWeek = new Date(year, month - 1, day).getDay();

      const updated = await db.transaction(async (tx) => {
        const [[dayHours], dayBlocks, dayBookings] = await Promise.all([
          tx
            .select()
            .from(businessHours)
            .where(eq(businessHours.dayOfWeek, dayOfWeek))
            .limit(1),
          tx.select().from(blockedDates).where(eq(blockedDates.blockedDate, appointmentDate)),
          tx
            .select({
              id: appointments.id,
              startTime: appointments.startTime,
              endTime: appointments.endTime,
              status: appointments.status,
              staffId: appointments.staffId,
            })
            .from(appointments)
            .where(
              and(
                eq(appointments.appointmentDate, appointmentDate),
                ne(appointments.id, id),
              ),
            ),
        ]);

        const available = computeAvailableSlots({
          dateStr: appointmentDate,
          serviceDurationMinutes: existing.durationMinutes,
          dayHours: dayHours || null,
          blockedWindows: dayBlocks,
          existingAppointments: dayBookings,
          slotIntervalMinutes: settings?.slotIntervalMinutes ?? 30,
          concurrentCapacity: settings?.concurrentCapacity ?? 2,
          bookingNoticeHours: settings?.bookingNoticeHours ?? 2,
          staffId: existing.staffId,
        });

        if (!available.some((s) => s.startTime === startTime)) {
          throw new Error('SLOT_UNAVAILABLE');
        }

        const endTime = minutesToTime(
          parseTimeToMinutes(startTime) + existing.durationMinutes,
        );

        const [row] = await tx
          .update(appointments)
          .set({
            appointmentDate,
            startTime,
            endTime,
            status: 'pending',
            updatedAt: new Date(),
          })
          .where(eq(appointments.id, id))
          .returning();

        return row;
      });

      await dispatchNotification({
        recipientEmail: req.profile!.email,
        recipientPhone: req.profile!.phone,
        appointmentId: id,
        eventType: 'status_updated',
        subject: 'Appointment Rescheduled — Ray Empire',
        message: `Your appointment has been rescheduled to ${appointmentDate} at ${formatTimeDisplay(startTime)} and awaits confirmation.`,
      });

      return res.json({ appointment: updated });
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'SLOT_UNAVAILABLE') {
        return res.status(409).json({
          error: 'The requested new time slot is unavailable.',
        });
      }
      console.error('Reschedule error:', err);
      return res.status(500).json({ error: 'Unable to reschedule appointment.' });
    }
  });

  router.post('/reviews', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { appointmentId, rating, comment, serviceFeedback } = req.body ?? {};
      const parsedApptId = Number(appointmentId);
      const parsedRating = Number(rating);

      if (
        !parsedApptId ||
        !Number.isInteger(parsedRating) ||
        parsedRating < 1 ||
        parsedRating > 5 ||
        typeof comment !== 'string' ||
        comment.trim().length < 5
      ) {
        return res.status(400).json({
          error: 'Please select a 1–5 star rating and write a brief review (5+ characters).',
        });
      }

      const [appt] = await db
        .select()
        .from(appointments)
        .where(eq(appointments.id, parsedApptId))
        .limit(1);

      if (!appt || appt.customerId !== req.profile!.id) {
        return res.status(404).json({ error: 'Completed appointment not found.' });
      }

      if (appt.status !== 'completed') {
        return res.status(400).json({
          error: 'Reviews may only be submitted after an appointment is completed.',
        });
      }

      const existing = await db
        .select({ id: reviews.id })
        .from(reviews)
        .where(eq(reviews.appointmentId, parsedApptId))
        .limit(1);

      if (existing.length > 0) {
        return res.status(409).json({
          error: 'You have already submitted a review for this appointment.',
        });
      }

      const [created] = await db
        .insert(reviews)
        .values({
          appointmentId: parsedApptId,
          customerId: req.profile!.id,
          serviceId: appt.serviceId,
          rating: parsedRating,
          comment: comment.trim(),
          serviceFeedback:
            typeof serviceFeedback === 'string' && serviceFeedback.trim()
              ? serviceFeedback.trim()
              : null,
          status: 'pending', // Requires admin approval before public display
        })
        .returning();

      return res.status(201).json({ review: created });
    } catch (err) {
      console.error('Submit review error:', err);
      return res.status(500).json({ error: 'Unable to submit review.' });
    }
  });

  router.get('/notifications/mine', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await db
        .select()
        .from(notifications)
        .where(eq(notifications.recipientEmail, req.profile!.email))
        .orderBy(desc(notifications.createdAt))
        .limit(20);
      return res.json({ notifications: rows });
    } catch (err) {
      console.error('Fetch notifications error:', err);
      return res.status(500).json({ error: 'Unable to load notifications.' });
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ADMIN DASHBOARD ROUTES (STRICTLY PROTECTED)
  // ───────────────────────────────────────────────────────────────────────────
  router.use('/admin', requireAuth, requireAdmin);

  router.get('/admin/dashboard', async (_req, res) => {
    try {
      await ensureSeedData();
      const todayStr = new Date().toISOString().slice(0, 10);

      const [allAppointments, allCustomers, allReviews, recentNotifications] =
        await Promise.all([
          db
            .select({
              id: appointments.id,
              appointmentDate: appointments.appointmentDate,
              status: appointments.status,
              priceNgn: appointments.priceNgn,
              serviceName: services.name,
            })
            .from(appointments)
            .innerJoin(services, eq(appointments.serviceId, services.id)),
          db
            .select({ id: profiles.id })
            .from(profiles)
            .where(eq(profiles.role, 'customer')),
          db.select({ id: reviews.id, status: reviews.status }).from(reviews),
          db
            .select()
            .from(notifications)
            .orderBy(desc(notifications.createdAt))
            .limit(12),
        ]);

      const kpis = {
        totalAppointments: allAppointments.length,
        todayAppointments: allAppointments.filter((a) => a.appointmentDate === todayStr)
          .length,
        pendingBookings: allAppointments.filter((a) => a.status === 'pending').length,
        confirmedBookings: allAppointments.filter((a) => a.status === 'confirmed').length,
        completedAppointments: allAppointments.filter((a) => a.status === 'completed')
          .length,
        totalCustomers: allCustomers.length,
        completedRevenueNgn: allAppointments
          .filter((a) => a.status === 'completed')
          .reduce((sum, a) => sum + a.priceNgn, 0),
        pendingReviews: allReviews.filter((r) => r.status === 'pending').length,
      };

      // Build 7-day trend window centered around recent & upcoming dates
      const trendMap = new Map<
        string,
        { date: string; bookings: number; revenueNgn: number }
      >();
      for (let offset = -6; offset <= 3; offset++) {
        const d = new Date();
        d.setDate(d.getDate() + offset);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        trendMap.set(key, { date: key, bookings: 0, revenueNgn: 0 });
      }
      for (const a of allAppointments) {
        const entry = trendMap.get(a.appointmentDate);
        if (entry && a.status !== 'cancelled' && a.status !== 'rejected') {
          entry.bookings += 1;
          if (a.status === 'completed' || a.status === 'confirmed') {
            entry.revenueNgn += a.priceNgn;
          }
        }
      }

      return res.json({
        kpis,
        trends: Array.from(trendMap.values()),
        notifications: recentNotifications,
      });
    } catch (err) {
      console.error('Admin dashboard error:', err);
      return res.status(500).json({ error: 'Unable to load dashboard analytics.' });
    }
  });

  router.get('/admin/appointments', async (req, res) => {
    try {
      const statusFilter = req.query.status ? String(req.query.status) : null;
      const dateFilter = req.query.date ? String(req.query.date) : null;
      const serviceFilter = req.query.serviceId ? Number(req.query.serviceId) : null;

      const rows = await db
        .select({
          id: appointments.id,
          appointmentDate: appointments.appointmentDate,
          startTime: appointments.startTime,
          endTime: appointments.endTime,
          priceNgn: appointments.priceNgn,
          durationMinutes: appointments.durationMinutes,
          status: appointments.status,
          notes: appointments.notes,
          adminNotes: appointments.adminNotes,
          cancellationReason: appointments.cancellationReason,
          createdAt: appointments.createdAt,
          customerId: profiles.id,
          customerName: profiles.fullName,
          customerEmail: profiles.email,
          customerPhone: profiles.phone,
          serviceId: services.id,
          serviceName: services.name,
          categoryName: serviceCategories.name,
          staffName: staffMembers.fullName,
        })
        .from(appointments)
        .innerJoin(profiles, eq(appointments.customerId, profiles.id))
        .innerJoin(services, eq(appointments.serviceId, services.id))
        .innerJoin(serviceCategories, eq(services.categoryId, serviceCategories.id))
        .leftJoin(staffMembers, eq(appointments.staffId, staffMembers.id))
        .orderBy(desc(appointments.appointmentDate), desc(appointments.startTime));

      const filtered = rows.filter((r) => {
        if (statusFilter && statusFilter !== 'all' && r.status !== statusFilter) {
          return false;
        }
        if (dateFilter && r.appointmentDate !== dateFilter) {
          return false;
        }
        if (serviceFilter && r.serviceId !== serviceFilter) {
          return false;
        }
        return true;
      });

      return res.json({ appointments: filtered });
    } catch (err) {
      console.error('Admin appointments error:', err);
      return res.status(500).json({ error: 'Unable to load appointments.' });
    }
  });

  router.patch('/admin/appointments/:id/status', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { status, adminNotes } = req.body ?? {};
      const allowedStatuses = new Set([
        'pending',
        'confirmed',
        'completed',
        'cancelled',
        'rejected',
      ]);
      if (typeof status !== 'string' || !allowedStatuses.has(status)) {
        return res.status(400).json({ error: 'Invalid appointment status.' });
      }

      const [existing] = await db
        .select({
          id: appointments.id,
          appointmentDate: appointments.appointmentDate,
          startTime: appointments.startTime,
          customerEmail: profiles.email,
          customerPhone: profiles.phone,
          serviceName: services.name,
        })
        .from(appointments)
        .innerJoin(profiles, eq(appointments.customerId, profiles.id))
        .innerJoin(services, eq(appointments.serviceId, services.id))
        .where(eq(appointments.id, id))
        .limit(1);

      if (!existing) {
        return res.status(404).json({ error: 'Appointment not found.' });
      }

      const [updated] = await db
        .update(appointments)
        .set({
          status,
          adminNotes: typeof adminNotes === 'string' ? adminNotes.trim() : undefined,
          updatedAt: new Date(),
        })
        .where(eq(appointments.id, id))
        .returning();

      const eventType =
        status === 'confirmed'
          ? 'booking_confirmed'
          : status === 'cancelled' || status === 'rejected'
            ? 'booking_cancelled'
            : 'status_updated';

      await dispatchNotification({
        recipientEmail: existing.customerEmail,
        recipientPhone: existing.customerPhone,
        appointmentId: id,
        eventType,
        subject: `Appointment ${status.charAt(0).toUpperCase() + status.slice(1)} — ${existing.serviceName}`,
        message: `Your ${existing.serviceName} appointment on ${existing.appointmentDate} at ${formatTimeDisplay(existing.startTime)} is now ${status}.`,
      });

      return res.json({ appointment: updated });
    } catch (err) {
      console.error('Admin status update error:', err);
      return res.status(500).json({ error: 'Unable to update appointment status.' });
    }
  });

  router.delete('/admin/notifications', async (_req, res) => {
    try {
      await db.delete(notifications);
      return res.json({ ok: true });
    } catch (err) {
      console.error('Clear notifications error:', err);
      return res.status(500).json({ error: 'Unable to clear notifications.' });
    }
  });

  router.delete('/admin/appointments', async (_req, res) => {
    try {
      await db.delete(appointments);
      return res.json({ ok: true });
    } catch (err) {
      console.error('Clear appointments error:', err);
      return res.status(500).json({ error: 'Unable to clear appointments.' });
    }
  });

  router.delete('/admin/appointments/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid appointment ID.' });
      }
      const deleted = await db
        .delete(appointments)
        .where(eq(appointments.id, id))
        .returning({ id: appointments.id });
      if (deleted.length === 0) {
        return res.status(404).json({ error: 'Appointment not found.' });
      }
      return res.json({ ok: true });
    } catch (err) {
      console.error('Delete appointment error:', err);
      return res.status(500).json({ error: 'Unable to delete appointment.' });
    }
  });

  // Admin Services CRUD
  router.get('/admin/services', async (_req, res) => {
    try {
      const [cats, svcs] = await Promise.all([
        db.select().from(serviceCategories).orderBy(serviceCategories.sortOrder),
        db
          .select({
            id: services.id,
            categoryId: services.categoryId,
            categoryName: serviceCategories.name,
            name: services.name,
            slug: services.slug,
            description: services.description,
            priceNgn: services.priceNgn,
            durationMinutes: services.durationMinutes,
            imageUrl: services.imageUrl,
            isActive: services.isActive,
            isFeatured: services.isFeatured,
          })
          .from(services)
          .innerJoin(serviceCategories, eq(services.categoryId, serviceCategories.id))
          .orderBy(serviceCategories.sortOrder, services.id),
      ]);
      return res.json({ categories: cats, services: svcs });
    } catch (err) {
      console.error('Admin services error:', err);
      return res.status(500).json({ error: 'Unable to load services.' });
    }
  });

  router.post('/admin/services', async (req, res) => {
    try {
      const {
        categoryId,
        name,
        description,
        priceNgn,
        durationMinutes,
        imageUrl,
        isActive,
        isFeatured,
      } = req.body ?? {};

      if (
        !Number(categoryId) ||
        typeof name !== 'string' ||
        name.trim().length < 2 ||
        typeof description !== 'string' ||
        description.trim().length < 5 ||
        Number(priceNgn) <= 0 ||
        Number(durationMinutes) < 15 ||
        !isValidImageUrl(imageUrl)
      ) {
        return res.status(400).json({
          error: 'Valid category, name, description, price (₦), duration (mins), and image are required.',
        });
      }

      const [created] = await db
        .insert(services)
        .values({
          categoryId: Number(categoryId),
          name: name.trim(),
          slug: slugify(name.trim()),
          description: description.trim(),
          priceNgn: Math.round(Number(priceNgn)),
          durationMinutes: Math.round(Number(durationMinutes)),
          imageUrl:
            typeof imageUrl === 'string' && imageUrl.trim()
              ? imageUrl.trim()
              : '/src/assets/images/service_hair_atelier_1795956354186.jpg',
          isActive: isActive !== false,
          isFeatured: Boolean(isFeatured),
        })
        .returning();

      return res.status(201).json({ service: created });
    } catch (err) {
      console.error('Create service error:', err);
      return res.status(500).json({ error: 'Unable to create service.' });
    }
  });

  router.patch('/admin/services/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const {
        categoryId,
        name,
        description,
        priceNgn,
        durationMinutes,
        imageUrl,
        isActive,
        isFeatured,
      } = req.body ?? {};

      if (imageUrl !== undefined && !isValidImageUrl(imageUrl)) {
        return res.status(400).json({ error: 'Invalid image URL or unsupported file format.' });
      }

      const [updated] = await db
        .update(services)
        .set({
          ...(categoryId ? { categoryId: Number(categoryId) } : {}),
          ...(typeof name === 'string' && name.trim() ? { name: name.trim() } : {}),
          ...(typeof description === 'string' && description.trim()
            ? { description: description.trim() }
            : {}),
          ...(priceNgn !== undefined ? { priceNgn: Math.round(Number(priceNgn)) } : {}),
          ...(durationMinutes !== undefined
            ? { durationMinutes: Math.round(Number(durationMinutes)) }
            : {}),
          ...(imageUrl !== undefined ? { imageUrl: imageUrl || null } : {}),
          ...(typeof isActive === 'boolean' ? { isActive } : {}),
          ...(typeof isFeatured === 'boolean' ? { isFeatured } : {}),
          updatedAt: new Date(),
        })
        .where(eq(services.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: 'Service not found.' });
      }
      return res.json({ service: updated });
    } catch (err) {
      console.error('Update service error:', err);
      return res.status(500).json({ error: 'Unable to update service.' });
    }
  });

  // Admin Gallery CRUD
  router.get('/admin/gallery', async (_req, res) => {
    try {
      const items = await db
        .select()
        .from(galleryImages)
        .orderBy(galleryImages.sortOrder, galleryImages.id);
      return res.json({ gallery: items });
    } catch (err) {
      console.error('Admin gallery error:', err);
      return res.status(500).json({ error: 'Unable to load gallery items.' });
    }
  });

  router.post('/admin/gallery', async (req, res) => {
    try {
      const { title, category, caption, imageUrl, isFeatured } = req.body ?? {};
      if (
        typeof title !== 'string' ||
        title.trim().length < 2 ||
        typeof category !== 'string' ||
        typeof imageUrl !== 'string' ||
        !imageUrl.trim() ||
        !isValidImageUrl(imageUrl.trim())
      ) {
        return res.status(400).json({
          error: 'Valid title, category, and image URL or uploaded image file are required.',
        });
      }

      const [created] = await db
        .insert(galleryImages)
        .values({
          title: title.trim(),
          category: category.trim(),
          caption: typeof caption === 'string' ? caption.trim() : null,
          imageUrl: imageUrl.trim(),
          isFeatured: Boolean(isFeatured),
        })
        .returning();

      return res.status(201).json({ item: created });
    } catch (err) {
      console.error('Create gallery item error:', err);
      return res.status(500).json({ error: 'Unable to add gallery image.' });
    }
  });

  router.patch('/admin/gallery/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { title, category, caption, imageUrl, isFeatured } = req.body ?? {};
      if (imageUrl !== undefined && !isValidImageUrl(imageUrl)) {
        return res.status(400).json({ error: 'Invalid image format.' });
      }

      const [updated] = await db
        .update(galleryImages)
        .set({
          ...(typeof title === 'string' && title.trim() ? { title: title.trim() } : {}),
          ...(typeof category === 'string' && category.trim()
            ? { category: category.trim() }
            : {}),
          ...(caption !== undefined ? { caption: caption || null } : {}),
          ...(typeof imageUrl === 'string' && imageUrl.trim()
            ? { imageUrl: imageUrl.trim() }
            : {}),
          ...(typeof isFeatured === 'boolean' ? { isFeatured } : {}),
        })
        .where(eq(galleryImages.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: 'Gallery item not found.' });
      }
      return res.json({ item: updated });
    } catch (err) {
      console.error('Update gallery item error:', err);
      return res.status(500).json({ error: 'Unable to update gallery item.' });
    }
  });

  router.delete('/admin/gallery/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(galleryImages).where(eq(galleryImages.id, id));
      return res.json({ deleted: true });
    } catch (err) {
      console.error('Delete gallery item error:', err);
      return res.status(500).json({ error: 'Unable to delete gallery item.' });
    }
  });

  // Admin Reviews Moderation
  router.get('/admin/reviews', async (_req, res) => {
    try {
      const rows = await db
        .select({
          id: reviews.id,
          rating: reviews.rating,
          comment: reviews.comment,
          serviceFeedback: reviews.serviceFeedback,
          status: reviews.status,
          createdAt: reviews.createdAt,
          customerName: profiles.fullName,
          customerEmail: profiles.email,
          serviceName: services.name,
        })
        .from(reviews)
        .innerJoin(profiles, eq(reviews.customerId, profiles.id))
        .innerJoin(services, eq(reviews.serviceId, services.id))
        .orderBy(desc(reviews.createdAt));

      return res.json({ reviews: rows });
    } catch (err) {
      console.error('Admin reviews error:', err);
      return res.status(500).json({ error: 'Unable to load reviews.' });
    }
  });

  router.patch('/admin/reviews/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { status } = req.body ?? {};
      if (status !== 'approved' && status !== 'rejected' && status !== 'pending') {
        return res.status(400).json({ error: 'Invalid moderation status.' });
      }
      const [updated] = await db
        .update(reviews)
        .set({ status })
        .where(eq(reviews.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: 'Review not found.' });
      }
      return res.json({ review: updated });
    } catch (err) {
      console.error('Moderate review error:', err);
      return res.status(500).json({ error: 'Unable to moderate review.' });
    }
  });

  router.delete('/admin/reviews/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(reviews).where(eq(reviews.id, id));
      return res.json({ deleted: true });
    } catch (err) {
      console.error('Delete review error:', err);
      return res.status(500).json({ error: 'Unable to remove review.' });
    }
  });

  // Admin Customers
  router.get('/admin/customers', async (_req, res) => {
    try {
      const [customerRows, apptRows] = await Promise.all([
        db
          .select({
            id: profiles.id,
            fullName: profiles.fullName,
            email: profiles.email,
            phone: profiles.phone,
            createdAt: profiles.createdAt,
          })
          .from(profiles)
          .where(eq(profiles.role, 'customer'))
          .orderBy(desc(profiles.createdAt)),
        db
          .select({
            id: appointments.id,
            customerId: appointments.customerId,
            appointmentDate: appointments.appointmentDate,
            startTime: appointments.startTime,
            status: appointments.status,
            priceNgn: appointments.priceNgn,
            serviceName: services.name,
          })
          .from(appointments)
          .innerJoin(services, eq(appointments.serviceId, services.id))
          .orderBy(desc(appointments.appointmentDate)),
      ]);

      const customers = customerRows.map((c) => {
        const history = apptRows.filter((a) => a.customerId === c.id);
        const totalSpend = history
          .filter((a) => a.status === 'completed')
          .reduce((sum, a) => sum + a.priceNgn, 0);
        return {
          ...c,
          totalBookings: history.length,
          totalSpendNgn: totalSpend,
          history,
        };
      });

      return res.json({ customers });
    } catch (err) {
      console.error('Admin customers error:', err);
      return res.status(500).json({ error: 'Unable to load customer directory.' });
    }
  });

  // Admin Settings, Hours & Blocked Dates
  router.get('/admin/settings', async (_req, res) => {
    try {
      const [[settings], hours, blocks] = await Promise.all([
        db.select().from(businessSettings).limit(1),
        db.select().from(businessHours).orderBy(businessHours.dayOfWeek),
        db.select().from(blockedDates).orderBy(blockedDates.blockedDate),
      ]);
      return res.json({ settings, businessHours: hours, blockedDates: blocks });
    } catch (err) {
      console.error('Admin settings error:', err);
      return res.status(500).json({ error: 'Unable to load settings.' });
    }
  });

  router.put('/admin/settings', async (req, res) => {
    try {
      const { settings, hours } = req.body ?? {};
      if (settings) {
        const [existing] = await db.select().from(businessSettings).limit(1);
        if (existing) {
          await db
            .update(businessSettings)
            .set({
              businessName: String(settings.businessName || existing.businessName).trim(),
              tagline: String(settings.tagline || existing.tagline).trim(),
              address: String(settings.address || existing.address).trim(),
              phone: String(settings.phone || existing.phone).trim(),
              whatsapp: String(settings.whatsapp || existing.whatsapp).trim(),
              email: String(settings.email || existing.email).trim(),
              bookingNoticeHours: Math.max(
                0,
                Number(settings.bookingNoticeHours ?? existing.bookingNoticeHours),
              ),
              cancellationNoticeHours: Math.max(
                0,
                Number(
                  settings.cancellationNoticeHours ?? existing.cancellationNoticeHours,
                ),
              ),
              slotIntervalMinutes: Math.max(
                15,
                Number(settings.slotIntervalMinutes ?? existing.slotIntervalMinutes),
              ),
              concurrentCapacity: Math.max(
                1,
                Number(settings.concurrentCapacity ?? existing.concurrentCapacity),
              ),
              cancellationPolicy: String(
                settings.cancellationPolicy || existing.cancellationPolicy,
              ).trim(),
              reschedulingPolicy: String(
                settings.reschedulingPolicy || existing.reschedulingPolicy,
              ).trim(),
              updatedAt: new Date(),
            })
            .where(eq(businessSettings.id, existing.id));
        }
      }

      if (Array.isArray(hours)) {
        for (const h of hours) {
          await db
            .update(businessHours)
            .set({
              isOpen: Boolean(h.isOpen),
              openTime: String(h.openTime || '09:00'),
              closeTime: String(h.closeTime || '19:00'),
              breakStart: h.breakStart ? String(h.breakStart) : null,
              breakEnd: h.breakEnd ? String(h.breakEnd) : null,
            })
            .where(eq(businessHours.dayOfWeek, Number(h.dayOfWeek)));
        }
      }

      const [[updatedSettings], updatedHours] = await Promise.all([
        db.select().from(businessSettings).limit(1),
        db.select().from(businessHours).orderBy(businessHours.dayOfWeek),
      ]);
      return res.json({ settings: updatedSettings, businessHours: updatedHours });
    } catch (err) {
      console.error('Update settings error:', err);
      return res.status(500).json({ error: 'Unable to update business settings.' });
    }
  });

  router.post('/admin/blocked-dates', async (req, res) => {
    try {
      const { blockedDate, startTime, endTime, reason } = req.body ?? {};
      if (
        typeof blockedDate !== 'string' ||
        !isValidDateStr(blockedDate) ||
        typeof reason !== 'string' ||
        reason.trim().length < 2
      ) {
        return res.status(400).json({
          error: 'Valid date (YYYY-MM-DD) and reason are required.',
        });
      }

      if ((startTime && !endTime) || (!startTime && endTime)) {
        return res.status(400).json({
          error: 'Provide both start and end times, or leave both empty for full day.',
        });
      }

      const [created] = await db
        .insert(blockedDates)
        .values({
          blockedDate,
          startTime: startTime ? String(startTime) : null,
          endTime: endTime ? String(endTime) : null,
          reason: reason.trim(),
        })
        .returning();

      return res.status(201).json({ blockedDate: created });
    } catch (err) {
      console.error('Create blocked date error:', err);
      return res.status(500).json({ error: 'Unable to add blocked date.' });
    }
  });

  router.delete('/admin/blocked-dates/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      await db.delete(blockedDates).where(eq(blockedDates.id, id));
      return res.json({ deleted: true });
    } catch (err) {
      console.error('Delete blocked date error:', err);
      return res.status(500).json({ error: 'Unable to remove blocked date.' });
    }
  });

  return router;
}
