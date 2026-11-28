import { Toaster as SonnerToaster, toast } from 'sonner';

import { useTheme } from '@/hooks/useTheme';
import { toApiError } from '@/redux/api/errors';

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

/** App-level notification helpers. Real-time notifications (socket) arrive in a later phase. */
export const notify = {
  success: (message: string) => toast.success(message),
  info: (message: string) => toast.info(message),
  warning: (message: string) => toast.warning(message),
  error: (message: string) => toast.error(message),
  /** Show any API error in a consistent way. */
  apiError: (error: unknown) => {
    const { message, status } = toApiError(error);
    return toast.error(message, status ? { description: `Error ${status}` } : undefined);
  },
};
