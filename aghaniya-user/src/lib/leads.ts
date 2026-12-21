import type { Lead, LeadCategory } from './storage';
import {
  recordStandaloneSubmission,
  resolveLeadFormConfig,
  resolveWebhookFlow,
  WEBHOOK_SECRET,
} from './brandLinks';

export async function saveLeadAsync(
  category: LeadCategory,
  data: Record<string, unknown>
): Promise<Lead> {
  const flow = resolveWebhookFlow(category);
  const config = resolveLeadFormConfig(flow);

  if (config.mode === 'webhook' && config.webhookUrl) {
    const fallbackMeta = recordStandaloneSubmission(category, data);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Webhook-Flow': flow,
      'X-Webhook-Event': `${flow}.submitted`,
    };
    if (WEBHOOK_SECRET) {
      headers['X-Webhook-Secret'] = WEBHOOK_SECRET;
    }

    const payload = {
      id: fallbackMeta.id,
      event: `${flow}.submitted`,
      flow,
      category,
      timestamp: fallbackMeta.timestamp,
      source: 'aghaniya-corporate-site',
      data,
    };

    const response = await fetch(config.webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Webhook submission failed (${response.status} ${response.statusText})`);
    }

    let remoteId = fallbackMeta.id;
    try {
      const json = (await response.json()) as { id?: string; referenceId?: string };
      if (json && typeof json === 'object') {
        remoteId = json.referenceId || json.id || remoteId;
      }
    } catch {
      // Many webhooks (Zapier/Make/204) return empty or non-JSON bodies
    }

    return {
      id: remoteId,
      category,
      timestamp: fallbackMeta.timestamp,
      data,
    };
  }

  const result = recordStandaloneSubmission(category, data);

  return {
    id: result.id,
    category,
    timestamp: result.timestamp,
    data,
  };
}
