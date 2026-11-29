import { useMemo } from 'react';

import { useGetCatalogQuery } from '@/redux/containers/catalog/catalogApi';

/** Current catalog prices and suite price (Super Admin screens). */
export function useCatalogPricing() {
  const { data } = useGetCatalogQuery();
  return useMemo(
    () => ({
      prices: Object.fromEntries((data?.modules ?? []).map((m) => [m.key, m.price])),
      suite: data?.suite ?? null,
    }),
    [data],
  );
}
