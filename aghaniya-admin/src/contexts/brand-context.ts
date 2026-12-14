import { createContext } from 'react';
import type { BrandRecord } from '@/lib/brands';

export interface BrandContextType {
  brands: BrandRecord[];
  activeBrandId: string; // 'all' or specific brand.id
  activeBrand: BrandRecord | null;
  isBrandLocked: boolean;
  loading: boolean;
  setActiveBrandId: (brandId: string) => void;
  refreshBrands: () => Promise<void>;
}

export const BrandContext = createContext<BrandContextType | undefined>(undefined);
