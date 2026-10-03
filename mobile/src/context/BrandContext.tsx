import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { getBrand, Brand } from '../api/brand';

export const FALLBACK_BRAND_NAME = 'Dinoko Pirates';

type BrandContextType = {
  brand: Brand | null;
  name: string;
  setBrand: (brand: Brand) => void;
  refreshBrand: () => Promise<void>;
};

const BrandContext = createContext<BrandContextType | undefined>(undefined);

export function BrandProvider({ children }: { children: ReactNode }) {
  const [brand, setBrand] = useState<Brand | null>(null);

  const refreshBrand = useCallback(async () => {
    try {
      setBrand(await getBrand());
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    refreshBrand();
  }, [refreshBrand]);

  const value = useMemo(
    () => ({
      brand,
      name: brand?.display_name?.trim() || FALLBACK_BRAND_NAME,
      setBrand,
      refreshBrand,
    }),
    [brand, refreshBrand]
  );

  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>;
}

export function useBrand() {
  const context = useContext(BrandContext);
  if (!context) throw new Error('useBrand must be used inside BrandProvider');
  return context;
}
