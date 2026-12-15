import { useEffect, useMemo, useState } from 'react';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { getBrandCategoryLabel } from '@/lib/brands';
import {
  mergeIndustryConfig,
  subscribeToBrandIndustryOverride,
  subscribeToSystemIndustryConfigs,
  type BrandIndustryOverride,
  type IndustryCategoryConfig,
} from '@/lib/industryConfig';

export function useBrandIndustryConfig(options?: {
  brandId?: string;
  fallbackCategoryId?: string;
}) {
  const { currentAgent } = useAgent();
  const { brands, activeBrand } = useBrand();

  const optionBrandId = options?.brandId;
  const fallbackCategoryId = options?.fallbackCategoryId || '';
  const agentBrandId = currentAgent?.brandId;

  const resolvedBrand = useMemo(() => {
    if (optionBrandId) {
      return brands.find((b) => b.id === optionBrandId) || activeBrand;
    }
    if (activeBrand) return activeBrand;
    if (agentBrandId) {
      return brands.find((b) => b.id === agentBrandId) || null;
    }
    return null;
  }, [activeBrand, brands, agentBrandId, optionBrandId]);

  const brandId = resolvedBrand?.id || optionBrandId || agentBrandId || '';
  const brandCategory = resolvedBrand?.category || '';
  const effectiveCategoryId = brandCategory || fallbackCategoryId;

  const [systemConfigs, setSystemConfigs] = useState<Record<string, IndustryCategoryConfig>>({});
  const [overrideEntry, setOverrideEntry] = useState<{
    brandId: string;
    data: BrandIndustryOverride | null;
  } | null>(null);
  const [loadingSystem, setLoadingSystem] = useState(true);

  useEffect(() => {
    const unsub = subscribeToSystemIndustryConfigs((next) => {
      setSystemConfigs(next);
      setLoadingSystem(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!brandId) return;
    const unsub = subscribeToBrandIndustryOverride(brandId, (ov) => {
      setOverrideEntry({ brandId, data: ov });
    });
    return () => unsub();
  }, [brandId]);

  const brandOverride = overrideEntry?.brandId === brandId ? overrideEntry.data : null;
  const loadingOverride = Boolean(brandId) && overrideEntry?.brandId !== brandId;

  const config = useMemo(() => {
    if (!effectiveCategoryId) return null;
    const sysCfg = systemConfigs[effectiveCategoryId];
    if (!sysCfg) return null;
    return mergeIndustryConfig(sysCfg, brandOverride);
  }, [brandOverride, effectiveCategoryId, systemConfigs]);

  const primaryTypeField = useMemo(
    () => config?.fields.find((f) => f.fieldKey === config.primaryTypeFieldKey) || null,
    [config]
  );

  const primaryValueField = useMemo(
    () =>
      config?.primaryValueFieldKey
        ? config.fields.find((f) => f.fieldKey === config.primaryValueFieldKey) || null
        : null,
    [config]
  );

  return {
    brand: resolvedBrand,
    brandId,
    brandCategory,
    hasBrandCategory: Boolean(brandCategory),
    categoryLabel: effectiveCategoryId ? getBrandCategoryLabel(effectiveCategoryId) : '',
    config,
    systemConfigs,
    brandOverride,
    primaryTypeField,
    primaryValueField,
    loading: loadingSystem || loadingOverride,
  };
}
