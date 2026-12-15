import type { Lead, LeadCategory } from './storage';
import { recordStandaloneSubmission } from './brandLinks';

export async function saveLeadAsync(
  category: LeadCategory,
  data: Record<string, unknown>
): Promise<Lead> {
  const result = recordStandaloneSubmission(category, data);

  return {
    id: result.id,
    category,
    timestamp: result.timestamp,
    data,
  };
}
