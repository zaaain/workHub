import { useEffect } from 'react';

import { useTenant } from '@/hooks/useTenant';
import { applyBranding } from '@/utils/applyBranding';

/** Keeps the --primary CSS variable in sync with the signed-in company's brand colour. */
export function BrandingSync() {
  const { branding } = useTenant();
  useEffect(() => {
    applyBranding(branding);
  }, [branding]);
  return null;
}
