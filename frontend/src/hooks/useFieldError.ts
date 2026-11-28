import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

/** Zod messages are i18n keys; server messages are plain text. Translate when we can. */
export function useFieldError() {
  const { t, i18n } = useTranslation();
  return useCallback(
    (message: string | undefined): string | undefined => {
      if (!message) return undefined;
      return i18n.exists(message) ? t(message as never) : message;
    },
    [t, i18n],
  );
}
