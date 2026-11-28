import { Toaster as SonnerToaster, toast } from 'sonner';

import { useTheme } from '@shared/hooks/useTheme';

/** Mount once at the app root. Use `toast.success(...)` etc. anywhere. */
export function Toaster() {
  const { resolvedTheme } = useTheme();
  const dir =
    typeof document !== 'undefined' && document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
  return (
    <SonnerToaster
      theme={resolvedTheme}
      dir={dir}
      position="top-center"
      richColors
      closeButton
      toastOptions={{ className: 'font-sans' }}
    />
  );
}

export { toast };
