import { useEffect } from 'react';

import { applyBranding } from '@features/tenant/applyBranding';
import { useTenant } from '@features/tenant/hooks';

/** Keeps the --primary CSS variable in sync with the signed-in company's brand colour. */
export function BrandingSync() {
  const { branding } = useTenant();
  useEffect(() => {
    applyBranding(branding);
  }, [branding]);
  return null;
}
