import { get, off, onValue, push, ref, set, update } from 'firebase/database';
import { getDatabaseInstance } from './firebase';
import type { Lead, LeadCommentType } from './storage';

export type AppNotificationType = 'lead_comment' | 'follow_up' | 'update_request' | 'lead_assigned';

export interface AppNotification {
  id: string;
  recipientId: string;
  brandId?: string;
  type: AppNotificationType;
  commentType?: LeadCommentType;
  title: string;
  message: string;
  leadId: string;
  leadName: string;
  senderId?: string;
  senderName: string;
  senderRole: string;
  senderEmail?: string;
  read: boolean;
  createdAt: string;
}

export type CreateNotificationInput = Omit<AppNotification, 'id' | 'read' | 'createdAt'>;

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function createNotificationAsync(
  input: CreateNotificationInput
): Promise<AppNotification | null> {
  const db = getDatabaseInstance();
  if (!db || !input.recipientId) return null;

  const createdAt = new Date().toISOString();
  const payload = stripUndefined({
    ...input,
    read: false,
    createdAt,
  });

  const listRef = ref(db, `notifications/${input.recipientId}`);
  const itemRef = push(listRef);
  await set(itemRef, payload);

  return {
    id: itemRef.key as string,
    ...(payload as Omit<AppNotification, 'id'>),
  };
}

export function subscribeToNotifications(
  recipientId: string,
  callback: (notifications: AppNotification[]) => void
) {
  const db = getDatabaseInstance();
  if (!db || !recipientId) {
    callback([]);
    return () => {};
  }

  const notifRef = ref(db, `notifications/${recipientId}`);
  const listener = onValue(
    notifRef,
    (snapshot) => {
      const list: AppNotification[] = [];
      if (snapshot.exists()) {
        snapshot.forEach((childSnap) => {
          const val = childSnap.val() as Omit<AppNotification, 'id'>;
          list.push({ id: childSnap.key!, ...val });
        });
      }
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(list);
    },
    (error) => {
      console.error('subscribeToNotifications error:', error);
      callback([]);
    }
  );

  return () => off(notifRef, 'value', listener);
}

export async function markNotificationReadAsync(
  recipientId: string,
  notificationId: string
): Promise<void> {
  const db = getDatabaseInstance();
  if (!db || !recipientId || !notificationId) return;
  await update(ref(db, `notifications/${recipientId}/${notificationId}`), { read: true });
}

export async function markAllNotificationsReadAsync(
  recipientId: string,
  notificationIds: string[]
): Promise<void> {
  const db = getDatabaseInstance();
  if (!db || !recipientId || notificationIds.length === 0) return;

  const updates: Record<string, boolean> = {};
  notificationIds.forEach((id) => {
    updates[`notifications/${recipientId}/${id}/read`] = true;
  });
  await update(ref(db), updates);
}

/**
 * Resolve the RTDB key under `agents/` for a lead's assigned agent so
 * manager/admin follow-up comments always reach the right recipient inbox.
 */
export async function resolveLeadRecipientAgent(lead: Lead): Promise<{
  id: string;
  name: string;
  agentId?: string;
} | null> {
  const directId = lead.assignedTo || lead.data?.assignedTo;
  const directName = lead.data?.assignedToName || lead.data?.assignedToEmail || 'Assigned Agent';
  const agentCode = lead.assignedToAgentId || lead.data?.assignedToAgentId;

  if (directId) {
    return {
      id: directId,
      name: String(directName),
      agentId: agentCode ? String(agentCode) : undefined,
    };
  }

  if (!agentCode) return null;

  const db = getDatabaseInstance();
  if (!db) return null;

  try {
    const snap = await get(ref(db, 'agents'));
    if (!snap.exists()) return null;

    let resolved: { id: string; name: string; agentId?: string } | null = null;
    const targetBrandId = lead.brandId || lead.data?.brandId;
    snap.forEach((childSnap) => {
      const val = childSnap.val() as {
        agentId?: string;
        name?: string;
        email?: string;
        brandId?: string;
      };
      if (targetBrandId && val.brandId && val.brandId !== targetBrandId) return;
      if (val.agentId === agentCode) {
        resolved = {
          id: childSnap.key!,
          name: val.name || val.email || String(agentCode),
          agentId: val.agentId,
        };
        return true;
      }
    });
    return resolved;
  } catch (err) {
    console.error('Failed to resolve assigned agent for notification:', err);
    return null;
  }
}
