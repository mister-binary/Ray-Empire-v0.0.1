import { db } from '../db/index.ts';
import { notifications } from '../db/schema.ts';

export type NotificationEventType =
  | 'booking_received'
  | 'booking_confirmed'
  | 'status_updated'
  | 'reminder'
  | 'booking_cancelled';

export interface NotificationPayload {
  recipientEmail: string;
  recipientPhone?: string | null;
  appointmentId?: number | null;
  eventType: NotificationEventType;
  subject: string;
  message: string;
  channel?: 'in_app' | 'email' | 'whatsapp';
}

export interface NotificationTransport {
  name: string;
  send(payload: NotificationPayload): Promise<'queued' | 'sent'>;
}

class DatabaseNotificationTransport implements NotificationTransport {
  name = 'in_app_ledger';

  async send(_payload: NotificationPayload): Promise<'queued' | 'sent'> {
    // Provider-independent hook: external SMTP / WhatsApp Business API adapters
    // can be registered here without altering booking workflows.
    return 'queued';
  }
}

const activeTransport: NotificationTransport = new DatabaseNotificationTransport();

export async function dispatchNotification(payload: NotificationPayload) {
  try {
    const status = await activeTransport.send(payload);
    await db.insert(notifications).values({
      recipientEmail: payload.recipientEmail,
      recipientPhone: payload.recipientPhone || null,
      appointmentId: payload.appointmentId || null,
      eventType: payload.eventType,
      channel: payload.channel || 'in_app',
      subject: payload.subject,
      message: payload.message,
      status,
    });
  } catch (err) {
    console.error('Failed to record notification:', err);
  }
}
