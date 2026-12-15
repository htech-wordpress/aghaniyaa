import {
  child,
  get,
  off,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  remove,
  set,
  update,
} from 'firebase/database';
import { getDatabaseInstance } from './firebase';

export interface BrandSystemSettings {
  enableAdminLimit: boolean;
  maxAdmins: number;
  enableAgentLimit: boolean;
  maxAgents: number;
  updatedAt?: string;
}

export const DEFAULT_BRAND_SYSTEM_SETTINGS: BrandSystemSettings = {
  enableAdminLimit: true,
  maxAdmins: 3,
  enableAgentLimit: true,
  maxAgents: 100,
};

export const BRAND_CATEGORIES = [
  { value: 'banking-finance', label: 'Banking & Finance' },
  { value: 'manufacturing', label: 'Manufacturing' },
  { value: 'education-training', label: 'Education & Training' },
  { value: 'real-estate-construction', label: 'Real Estate & Construction' },
  { value: 'professional-services', label: 'Professional Services' },
  { value: 'marketing-advertising', label: 'Marketing & Advertising' },
  { value: 'hr-recruitment', label: 'HR & Recruitment' },
  { value: 'it-software', label: 'IT & Software' },
  { value: 'travel-tourism', label: 'Travel & Tourism' },
  { value: 'import-export', label: 'Import & Export' },
  { value: 'architecture-interior-design', label: 'Architecture & Interior Design' },
  { value: 'other-unclassified', label: 'Other / Unclassified' },
] as const;

export type BrandCategoryValue = (typeof BRAND_CATEGORIES)[number]['value'];

export function getBrandCategoryLabel(category?: string): string {
  if (!category) return '';
  const match = BRAND_CATEGORIES.find(
    (item) => item.value === category || item.label.toLowerCase() === category.toLowerCase()
  );
  return match ? match.label : category;
}

export interface BrandRecord {
  id: string;
  name: string;
  code: string;
  category?: string;
  logoUrl?: string;
  websiteUrl?: string;
  supportEmail?: string;
  supportPhone?: string;
  description?: string;
  status: 'active' | 'inactive';
  metaFormSteps?: 2 | 3;
  systemSettings?: Partial<BrandSystemSettings>;
  createdAt: string;
  updatedAt?: string;
}

function ensureDatabase() {
  const db = getDatabaseInstance();
  if (!db) throw new Error('Database not initialized');
  return db;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) cleaned[key] = val;
  }
  return cleaned;
}

export function generateBrandCode(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
}

/**
 * Derive a short, readable uppercase prefix from a Brand for scoped Admin/Agent IDs.
 * - Uses short explicit codes (<= 6 chars without separators, e.g. AEL, HTD, HTECH) as-is.
 * - Falls back to word initials for multi-word brand names/codes (e.g. "H-Tech Digital" -> "HTD").
 */
export function getBrandIdPrefix(brand?: Pick<BrandRecord, 'name' | 'code'> | null): string {
  if (!brand) return 'BR';

  const trimmedCode = (brand.code || '').trim().toUpperCase();
  const cleanCode = trimmedCode.replace(/[^A-Z0-9]+/g, '');
  const hasSeparators = /[_\-\s]/.test(trimmedCode);

  if (cleanCode && !hasSeparators && cleanCode.length <= 6) {
    return cleanCode;
  }

  const words = (brand.name || brand.code || '')
    .trim()
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);

  if (words.length >= 2) {
    const initials = words.map((w) => w[0]).join('').slice(0, 5);
    if (initials.length >= 2) return initials;
  }

  if (cleanCode) return cleanCode.slice(0, 4);
  return 'BR';
}

export async function getAllBrandsAsync(): Promise<BrandRecord[]> {
  const db = ensureDatabase();
  const snap = await get(ref(db, 'brands'));
  const list: BrandRecord[] = [];
  if (snap.exists()) {
    snap.forEach((childSnap) => {
      const val = childSnap.val() as Omit<BrandRecord, 'id'>;
      list.push({ id: childSnap.key!, ...val });
    });
  }
  return list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
}

export function subscribeToBrands(callback: (brands: BrandRecord[]) => void) {
  const db = getDatabaseInstance();
  if (!db) {
    callback([]);
    return () => {};
  }

  const q = query(ref(db, 'brands'), orderByChild('createdAt'));
  const listener = onValue(
    q,
    (snapshot) => {
      const list: BrandRecord[] = [];
      snapshot.forEach((childSnap) => {
        const val = childSnap.val() as Omit<BrandRecord, 'id'>;
        list.push({ id: childSnap.key!, ...val });
      });
      callback(list.reverse());
    },
    (error) => {
      console.error('subscribeToBrands error:', error);
      callback([]);
    }
  );

  return () => off(q, 'value', listener);
}

export async function getBrandAsync(brandId: string): Promise<BrandRecord | null> {
  const db = ensureDatabase();
  const snap = await get(child(ref(db), `brands/${brandId}`));
  if (!snap.exists()) return null;
  return { id: snap.key!, ...(snap.val() as Omit<BrandRecord, 'id'>) };
}

export interface PublicBrandProfile {
  id: string;
  name: string;
  code: string;
  category?: string;
  logoUrl?: string;
  websiteUrl?: string;
  supportEmail?: string;
  supportPhone?: string;
  description?: string;
  status: 'active' | 'inactive';
  metaFormSteps?: 2 | 3;
}

export async function syncPublicBrandProfileAsync(brand: BrandRecord): Promise<void> {
  const db = getDatabaseInstance();
  if (!db) return;
  const publicPayload = stripUndefined({
    id: brand.id,
    name: brand.name,
    code: brand.code.trim().toUpperCase() || generateBrandCode(brand.name),
    category: brand.category,
    logoUrl: brand.logoUrl,
    websiteUrl: brand.websiteUrl,
    supportEmail: brand.supportEmail,
    supportPhone: brand.supportPhone,
    description: brand.description,
    status: brand.status,
    metaFormSteps: brand.metaFormSteps,
  });
  await set(child(ref(db), `publicBrands/${brand.id}`), publicPayload);
}

export async function syncAllPublicBrandsAsync(brands: BrandRecord[]): Promise<void> {
  await Promise.all(brands.map((b) => syncPublicBrandProfileAsync(b)));
}

export async function resolvePublicBrandAsync(
  brandKey: string
): Promise<PublicBrandProfile | null> {
  const db = getDatabaseInstance();
  if (!db || !brandKey.trim()) return null;

  const trimmed = brandKey.trim();
  try {
    const directSnap = await get(child(ref(db), `publicBrands/${trimmed}`));
    if (directSnap.exists()) {
      return {
        id: directSnap.key!,
        ...(directSnap.val() as Omit<PublicBrandProfile, 'id'>),
      };
    }

    const allSnap = await get(ref(db, 'publicBrands'));
    if (!allSnap.exists()) return null;
    const upper = trimmed.toUpperCase();
    let matched: PublicBrandProfile | null = null;
    allSnap.forEach((childSnap) => {
      const val = childSnap.val() as Omit<PublicBrandProfile, 'id'>;
      if ((val.code || '').toUpperCase() === upper) {
        matched = { id: childSnap.key!, ...val };
        return true;
      }
    });
    return matched;
  } catch (err) {
    console.error('Error resolving public brand:', err);
    return null;
  }
}

export async function saveBrandAsync(
  data: Omit<BrandRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<BrandRecord> {
  const db = ensureDatabase();
  const now = new Date().toISOString();
  const payload = stripUndefined({
    ...data,
    code: data.code.trim().toUpperCase() || generateBrandCode(data.name),
    createdAt: now,
    updatedAt: now,
  });

  const newRef = push(ref(db, 'brands'));
  await set(newRef, payload);

  const created: BrandRecord = {
    id: newRef.key as string,
    ...(payload as Omit<BrandRecord, 'id'>),
  };
  await syncPublicBrandProfileAsync(created);
  return created;
}

export async function updateBrandAsync(brand: BrandRecord): Promise<boolean> {
  const db = ensureDatabase();
  const brandRef = ref(db, `brands/${brand.id}`);
  const snap = await get(brandRef);
  if (!snap.exists()) return false;

  const { id: _id, ...rest } = brand;
  void _id;

  const normalizedCode = rest.code.trim().toUpperCase() || generateBrandCode(rest.name);
  await update(
    brandRef,
    stripUndefined({
      ...rest,
      code: normalizedCode,
      updatedAt: new Date().toISOString(),
    })
  );
  await syncPublicBrandProfileAsync({ ...brand, code: normalizedCode });
  return true;
}

export async function deleteBrandAsync(brandId: string): Promise<boolean> {
  const db = ensureDatabase();
  const brandRef = ref(db, `brands/${brandId}`);
  const snap = await get(brandRef);
  if (!snap.exists()) return false;
  await Promise.all([
    remove(brandRef),
    remove(child(ref(db), `publicBrands/${brandId}`)),
    remove(child(ref(db), `publicBrandConfigs/${brandId}`)),
  ]);
  return true;
}
