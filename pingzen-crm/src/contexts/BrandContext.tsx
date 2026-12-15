import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getAllBrandsAsync, subscribeToBrands, type BrandRecord } from '@/lib/brands';
import { useAgent } from '@/hooks/useAgent';
import { BrandContext } from './brand-context';

const ACTIVE_BRAND_STORAGE_KEY = 'aghaniya_admin_active_brand_id';

export function BrandProvider({ children }: { children: ReactNode }) {
  const { currentAgent, isSuperAdmin } = useAgent();
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBrandId, setSelectedBrandId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'all';
    return localStorage.getItem(ACTIVE_BRAND_STORAGE_KEY) || 'all';
  });

  useEffect(() => {
    const unsubscribe = subscribeToBrands((next) => {
      setBrands(next);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const refreshBrands = useCallback(async () => {
    try {
      const next = await getAllBrandsAsync();
      setBrands(next);
    } catch (error) {
      console.error('Failed to refresh brands:', error);
    }
  }, []);

  const lockedBrandId = !isSuperAdmin ? currentAgent?.brandId || '' : '';
  const isBrandLocked = Boolean(lockedBrandId);

  const activeBrandId = useMemo(() => {
    if (lockedBrandId) return lockedBrandId;
    if (selectedBrandId === 'all') return 'all';
    const exists = brands.some((b) => b.id === selectedBrandId);
    return exists ? selectedBrandId : 'all';
  }, [lockedBrandId, selectedBrandId, brands]);

  const activeBrand = useMemo(() => {
    if (!activeBrandId || activeBrandId === 'all') return null;
    return brands.find((b) => b.id === activeBrandId) || null;
  }, [brands, activeBrandId]);

  const setActiveBrandId = useCallback(
    (brandId: string) => {
      if (isBrandLocked) return;
      setSelectedBrandId(brandId);
      try {
        localStorage.setItem(ACTIVE_BRAND_STORAGE_KEY, brandId);
      } catch {
        // ignore storage errors
      }
    },
    [isBrandLocked]
  );

  return (
    <BrandContext.Provider
      value={{
        brands,
        activeBrandId,
        activeBrand,
        isBrandLocked,
        loading,
        setActiveBrandId,
        refreshBrands,
      }}
    >
      {children}
    </BrandContext.Provider>
  );
}
