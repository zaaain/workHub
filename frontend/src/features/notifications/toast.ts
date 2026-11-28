import { toApiError } from '@shared/api/errors';
import { toast } from '@shared/ui/toast';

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
