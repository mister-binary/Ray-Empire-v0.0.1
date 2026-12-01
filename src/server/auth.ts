import crypto from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

const IN_MEMORY_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : IN_MEMORY_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export interface SessionPayload {
  profileId: number;
  uid: string;
  email: string;
  role: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `be_${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('be_')) return null;
  const raw = token.slice(3);
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getInitialAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || 'emmanuelcelestine14@gmail.com').toLowerCase();
}

export async function getOrCreateGoogleProfile(params: {
  uid: string;
  email: string;
  fullName?: string;
}) {
  const normalizedEmail = params.email.trim().toLowerCase();
  const isInitialAdmin = normalizedEmail === getInitialAdminEmail();
  const displayName =
    params.fullName?.trim() || normalizedEmail.split('@')[0] || 'Guest';

  const existing = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, normalizedEmail))
    .limit(1);

  if (existing.length > 0) {
    const current = existing[0];
    const nextRole = isInitialAdmin ? 'admin' : current.role;
    const [updated] = await db
      .update(profiles)
      .set({
        uid: params.uid,
        role: nextRole,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, current.id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(profiles)
    .values({
      uid: params.uid,
      email: normalizedEmail,
      fullName: displayName,
      role: isInitialAdmin ? 'admin' : 'customer',
    })
    .onConflictDoUpdate({
      target: profiles.uid,
      set: {
        email: normalizedEmail,
        updatedAt: new Date(),
      },
    })
    .returning();

  return created;
}

export type PublicProfile = {
  id: number;
  uid: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  createdAt: Date;
};

export function sanitizeProfile(p: typeof profiles.$inferSelect): PublicProfile {
  return {
    id: p.id,
    uid: p.uid,
    fullName: p.fullName,
    email: p.email,
    phone: p.phone,
    role: p.role,
    createdAt: p.createdAt,
  };
}

export interface AuthRequest extends Request {
  profile?: PublicProfile;
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  // 1. Check Ray Empire server-signed session token
  if (token.startsWith('be_')) {
    const session = verifySessionToken(token);
    if (!session) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
    try {
      const [found] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, session.profileId))
        .limit(1);
      if (!found) {
        return res.status(401).json({ error: 'Account not found.' });
      }
      req.profile = sanitizeProfile(found);
      return next();
    } catch (err) {
      console.error('Session profile lookup failed:', err);
      return res.status(500).json({ error: 'Authentication service error.' });
    }
  }

  // 2. Verify Firebase ID Token (Google Sign-In)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email) {
      return res.status(401).json({ error: 'Account email is required.' });
    }
    const profile = await getOrCreateGoogleProfile({
      uid: decoded.uid,
      email: decoded.email,
      fullName: decoded.name,
    });
    req.profile = sanitizeProfile(profile);
    return next();
  } catch (err) {
    console.error('Token verification failed:', err);
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  if (!req.profile) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.profile.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator privileges required.' });
  }
  return next();
}
