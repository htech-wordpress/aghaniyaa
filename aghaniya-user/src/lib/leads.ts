import type { Lead, LeadCategory } from './storage';
import { sendWebhookSubmission } from './webhooks';

export async function saveLeadAsync(
  category: LeadCategory,
  data: Record<string, unknown>
): Promise<Lead> {
  const result = await sendWebhookSubmission(category, data);

  return {
    id: result.id,
    category,
    timestamp: result.timestamp,
    data,
  };
}
