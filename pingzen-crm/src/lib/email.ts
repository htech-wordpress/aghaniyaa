import { child, get, push, ref, set } from 'firebase/database';
import { getDatabaseInstance } from './firebase';
import type { LeadEmailEntry } from './storage';

export type SmtpSecurityMode = 'tls' | 'ssl' | 'none';

export interface EmailSmtpSettings {
  enabled: boolean;
  smtpHost: string;
  smtpPort: string;
  security: SmtpSecurityMode;
  smtpUser: string;
  smtpPassword: string;
  fromEmail: string;
  fromName: string;
  replyToEmail?: string;
  relayEndpointUrl?: string;
  relaySecret?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface EmailDeliveryLog {
  id: string;
  brandId?: string;
  to: string;
  subject: string;
  leadId?: string;
  leadName?: string;
  sentBy?: string;
  status: 'sent' | 'queued' | 'failed';
  statusCode?: number;
  message: string;
  timestamp: string;
}

export const DEFAULT_EMAIL_SMTP_SETTINGS: EmailSmtpSettings = {
  enabled: false,
  smtpHost: '',
  smtpPort: '587',
  security: 'tls',
  smtpUser: '',
  smtpPassword: '',
  fromEmail: '',
  fromName: '',
  replyToEmail: '',
  relayEndpointUrl: '',
  relaySecret: '',
};

export type EmailTemplateKey = 'welcome' | 'follow_up' | 'kyc_request' | 'status_update' | 'custom';

export const EMAIL_TEMPLATES: Array<{ key: EmailTemplateKey; label: string }> = [
  { key: 'welcome', label: 'Welcome / Introduction' },
  { key: 'follow_up', label: 'Follow-Up Reminder' },
  { key: 'kyc_request', label: 'Document & Details Request' },
  { key: 'status_update', label: 'Application / Proposal Update' },
  { key: 'custom', label: 'Custom Email' },
];

export function renderLeadEmailTemplate(
  templateKey: EmailTemplateKey,
  ctx: {
    leadName: string;
    brandName: string;
    offeringLabel?: string;
    senderName: string;
    status?: string;
  }
): { subject: string; body: string } {
  const customer = ctx.leadName && ctx.leadName !== 'N/A' ? ctx.leadName : 'Customer';
  const brand = ctx.brandName || 'Our Team';
  const offering =
    ctx.offeringLabel && ctx.offeringLabel !== '-' ? ctx.offeringLabel : 'your inquiry';

  switch (templateKey) {
    case 'welcome':
      return {
        subject: `Thank you for contacting ${brand} regarding ${offering}`,
        body: `Dear ${customer},\n\nThank you for reaching out to ${brand} regarding ${offering}.\n\nI have been assigned to assist you with your requirement and will be glad to answer any questions or walk you through the next steps.\n\nPlease reply with a convenient time for a quick call.\n\nBest regards,\n${ctx.senderName}\n${brand}`,
      };
    case 'follow_up':
      return {
        subject: `Follow-up on ${offering} — ${brand}`,
        body: `Dear ${customer},\n\nI am following up regarding your ${offering} inquiry with ${brand}.\n\nPlease let us know if you need any clarification or would like to proceed further. You can reply directly to this email.\n\nBest regards,\n${ctx.senderName}\n${brand}`,
      };
    case 'kyc_request':
      return {
        subject: `Required details/documents for ${offering} — ${brand}`,
        body: `Dear ${customer},\n\nTo move forward with ${offering} at ${brand}, please share the pending verification details or supporting documents at your earliest convenience.\n\nFeel free to reply to this email if you need any assistance.\n\nWarm regards,\n${ctx.senderName}\n${brand}`,
      };
    case 'status_update':
      return {
        subject: `Status Update: ${offering} (${ctx.status || 'In Progress'}) — ${brand}`,
        body: `Dear ${customer},\n\nThis is a quick update on your ${offering} request with ${brand}. Your current status is "${ctx.status || 'In Progress'}".\n\nWe will keep you updated on further progress.\n\nBest regards,\n${ctx.senderName}\n${brand}`,
      };
    default:
      return {
        subject: `Update regarding ${offering} — ${brand}`,
        body: `Dear ${customer},\n\n\n\nBest regards,\n${ctx.senderName}\n${brand}`,
      };
  }
}

function getScopeKey(brandId?: string): string {
  return brandId && brandId !== 'all' ? brandId : 'global';
}

function ensureDatabase() {
  const db = getDatabaseInstance();
  if (!db) throw new Error('Database not initialized');
  return db;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function getEmailSmtpSettingsAsync(brandId?: string): Promise<EmailSmtpSettings> {
  const db = getDatabaseInstance();
  if (!db) return { ...DEFAULT_EMAIL_SMTP_SETTINGS };

  const scopeKey = getScopeKey(brandId);
  const path = scopeKey === 'global' ? 'settings/email' : `brands/${scopeKey}/emailSettings`;

  try {
    const snap = await get(child(ref(db), path));
    if (snap.exists()) {
      return {
        ...DEFAULT_EMAIL_SMTP_SETTINGS,
        ...(snap.val() as Partial<EmailSmtpSettings>),
      };
    }
  } catch (err) {
    console.error('Error loading SMTP settings:', err);
  }

  return { ...DEFAULT_EMAIL_SMTP_SETTINGS };
}

export async function getResolvedEmailSmtpSettingsAsync(
  brandId?: string,
  agentId?: string
): Promise<{ settings: EmailSmtpSettings; source: 'agent' | 'brand' | 'global' | 'none' }> {
  const db = getDatabaseInstance();
  if (!db) return { settings: { ...DEFAULT_EMAIL_SMTP_SETTINGS }, source: 'none' };

  if (agentId) {
    try {
      const agentSnap = await get(child(ref(db), `agents/${agentId}/emailSettings`));
      if (agentSnap.exists()) {
        const agentSettings: EmailSmtpSettings = {
          ...DEFAULT_EMAIL_SMTP_SETTINGS,
          ...(agentSnap.val() as Partial<EmailSmtpSettings>),
        };
        if (agentSettings.enabled && agentSettings.smtpHost.trim()) {
          return { settings: agentSettings, source: 'agent' };
        }
      }
    } catch (err) {
      console.error('Error loading agent SMTP settings:', err);
    }
  }

  if (brandId && brandId !== 'all') {
    const brandSettings = await getEmailSmtpSettingsAsync(brandId);
    if (brandSettings.smtpHost.trim() || brandSettings.enabled) {
      return { settings: brandSettings, source: 'brand' };
    }
  }

  const globalSettings = await getEmailSmtpSettingsAsync('global');
  if (globalSettings.smtpHost.trim() || globalSettings.enabled) {
    return { settings: globalSettings, source: 'global' };
  }

  return { settings: { ...DEFAULT_EMAIL_SMTP_SETTINGS }, source: 'none' };
}

export async function saveEmailSmtpSettingsAsync(
  settings: EmailSmtpSettings,
  brandId?: string,
  updatedBy?: string
): Promise<EmailSmtpSettings> {
  const db = ensureDatabase();
  const scopeKey = getScopeKey(brandId);
  const path = scopeKey === 'global' ? 'settings/email' : `brands/${scopeKey}/emailSettings`;

  const payload: EmailSmtpSettings = {
    ...DEFAULT_EMAIL_SMTP_SETTINGS,
    ...settings,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || settings.updatedBy || 'Admin',
  };

  await set(child(ref(db), path), stripUndefined(payload as unknown as Record<string, unknown>));
  return payload;
}

export async function getEmailDeliveryLogsAsync(
  brandId?: string,
  limit = 20
): Promise<EmailDeliveryLog[]> {
  const db = getDatabaseInstance();
  if (!db) return [];

  const scopeKey = getScopeKey(brandId);
  try {
    const snap = await get(child(ref(db), `emailLogs/${scopeKey}`));
    if (!snap.exists()) return [];
    const list: EmailDeliveryLog[] = [];
    snap.forEach((childSnap) => {
      list.push({
        id: childSnap.key!,
        ...(childSnap.val() as Omit<EmailDeliveryLog, 'id'>),
      });
    });
    return list
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);
  } catch (err) {
    console.error('Error loading email delivery logs:', err);
    return [];
  }
}

async function appendEmailDeliveryLogAsync(
  brandId: string | undefined,
  log: Omit<EmailDeliveryLog, 'id'>
): Promise<EmailDeliveryLog> {
  const db = getDatabaseInstance();
  if (!db) return { id: `${Date.now()}`, ...log };
  const scopeKey = getScopeKey(brandId);
  const logRef = push(ref(db, `emailLogs/${scopeKey}`));
  await set(logRef, stripUndefined(log as unknown as Record<string, unknown>));
  return { id: logRef.key || `${Date.now()}`, ...log };
}

export async function sendLeadEmailAsync(params: {
  leadId: string;
  leadName: string;
  to: string;
  cc?: string;
  subject: string;
  body: string;
  brandId?: string;
  brandName?: string;
  senderAgentId?: string;
  senderName: string;
  senderEmail?: string;
  senderRole?: string;
}): Promise<{
  status: 'sent' | 'queued' | 'failed';
  message: string;
  entry: LeadEmailEntry;
}> {
  const { settings } = await getResolvedEmailSmtpSettingsAsync(params.brandId, params.senderAgentId);
  const now = new Date().toISOString();

  if (!settings.enabled) {
    throw new Error('Email SMTP is currently disabled. Enable it in Email SMTP Configuration first.');
  }
  if (!settings.smtpHost.trim() || !settings.fromEmail.trim()) {
    throw new Error('SMTP Host and From Email must be configured before sending emails.');
  }

  let status: 'sent' | 'queued' | 'failed' = 'queued';
  let deliveryMessage = '';
  let statusCode: number | undefined;

  const relayUrl = settings.relayEndpointUrl?.trim();
  if (relayUrl) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Aghaniya-SMTP-Host': settings.smtpHost,
      };
      if (settings.relaySecret?.trim()) {
        headers['X-Aghaniya-SMTP-Secret'] = settings.relaySecret.trim();
      }
      const res = await fetch(relayUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          smtpConfig: {
            host: settings.smtpHost,
            port: Number(settings.smtpPort) || 587,
            security: settings.security,
            user: settings.smtpUser,
            password: settings.smtpPassword,
            fromEmail: settings.fromEmail,
            fromName: settings.fromName,
            replyToEmail: settings.replyToEmail || settings.fromEmail,
          },
          email: {
            to: params.to,
            cc: params.cc || undefined,
            subject: params.subject,
            text: params.body,
            leadId: params.leadId,
            leadName: params.leadName,
            brandId: params.brandId || null,
            brandName: params.brandName || null,
            senderName: params.senderName,
            senderEmail: params.senderEmail || null,
          },
        }),
      });
      statusCode = res.status;
      if (res.ok) {
        status = 'sent';
        deliveryMessage = `Sent via SMTP relay (${settings.smtpHost}:${settings.smtpPort})`;
      } else {
        const text = await res.text().catch(() => '');
        status = 'failed';
        deliveryMessage = text
          ? `Relay error (${res.status}): ${text.slice(0, 140)}`
          : `Relay responded with HTTP ${res.status}`;
      }
    } catch (err) {
      status = 'failed';
      deliveryMessage =
        err instanceof Error ? `Relay request failed: ${err.message}` : 'Relay request failed';
    }
  } else {
    // Queue outbound email payload in RTDB outbox for SMTP worker pickup when no HTTPS relay URL is configured
    const db = ensureDatabase();
    const scopeKey = getScopeKey(params.brandId);
    const outboxRef = push(ref(db, `emailOutbox/${scopeKey}`));
    await set(
      outboxRef,
      stripUndefined({
        leadId: params.leadId,
        leadName: params.leadName,
        brandId: params.brandId || null,
        to: params.to,
        cc: params.cc || null,
        subject: params.subject,
        body: params.body,
        fromEmail: settings.fromEmail,
        fromName: settings.fromName,
        smtpHost: settings.smtpHost,
        smtpPort: settings.smtpPort,
        senderName: params.senderName,
        senderEmail: params.senderEmail || null,
        status: 'queued',
        createdAt: now,
      })
    );
    status = 'queued';
    deliveryMessage = `Queued for SMTP (${settings.smtpHost}:${settings.smtpPort}) & logged to lead`;
  }

  await appendEmailDeliveryLogAsync(params.brandId, {
    brandId: params.brandId,
    to: params.to,
    subject: params.subject,
    leadId: params.leadId,
    leadName: params.leadName,
    sentBy: params.senderEmail || params.senderName,
    status,
    statusCode,
    message: deliveryMessage,
    timestamp: now,
  });

  const entry: LeadEmailEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    to: params.to,
    ...(params.cc?.trim() ? { cc: params.cc.trim() } : {}),
    subject: params.subject,
    body: params.body,
    status,
    sentAt: now,
    sentByName: params.senderName,
    sentByEmail: params.senderEmail,
    sentByRole: params.senderRole,
    deliveryMessage,
  };

  return { status, message: deliveryMessage, entry };
}

export async function testEmailSmtpConnectionAsync(params: {
  settings: EmailSmtpSettings;
  testRecipient: string;
  brandId?: string;
}): Promise<{ ok: boolean; message: string }> {
  const { settings, testRecipient, brandId } = params;
  if (!settings.smtpHost.trim() || !settings.fromEmail.trim()) {
    return { ok: false, message: 'SMTP Host and From Email are required.' };
  }
  if (!testRecipient.trim()) {
    return { ok: false, message: 'Enter a test recipient email address.' };
  }

  const relayUrl = settings.relayEndpointUrl?.trim();
  const now = new Date().toISOString();

  if (relayUrl) {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.relaySecret?.trim()) {
        headers['X-Aghaniya-SMTP-Secret'] = settings.relaySecret.trim();
      }
      const res = await fetch(relayUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          test: true,
          smtpConfig: {
            host: settings.smtpHost,
            port: Number(settings.smtpPort) || 587,
            security: settings.security,
            user: settings.smtpUser,
            password: settings.smtpPassword,
            fromEmail: settings.fromEmail,
            fromName: settings.fromName,
          },
          email: {
            to: testRecipient.trim(),
            subject: 'Aghaniya CRM SMTP Test Email',
            text: `SMTP test triggered at ${now} via ${settings.smtpHost}:${settings.smtpPort}`,
          },
        }),
      });
      const ok = res.ok;
      const msg = ok
        ? `Test email delivered via SMTP relay (${res.status})`
        : `SMTP relay returned HTTP ${res.status}`;
      await appendEmailDeliveryLogAsync(brandId, {
        brandId,
        to: testRecipient.trim(),
        subject: 'Aghaniya CRM SMTP Test Email',
        sentBy: 'SMTP Test',
        status: ok ? 'sent' : 'failed',
        statusCode: res.status,
        message: msg,
        timestamp: now,
      });
      return { ok, message: msg };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'SMTP relay connection failed',
      };
    }
  }

  await appendEmailDeliveryLogAsync(brandId, {
    brandId,
    to: testRecipient.trim(),
    subject: 'SMTP Configuration Verification',
    sentBy: 'SMTP Test',
    status: 'queued',
    message: `SMTP settings validated (${settings.smtpHost}:${settings.smtpPort}). Add an HTTPS SMTP Relay URL for live browser dispatch.`,
    timestamp: now,
  });

  return {
    ok: true,
    message: `SMTP config validated (${settings.smtpHost}:${settings.smtpPort}). Configure an SMTP Relay Endpoint URL for live API sending from browser.`,
  };
}
