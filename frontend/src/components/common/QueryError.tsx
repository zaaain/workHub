import { RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { toApiError } from '@/redux/api/errors';

import { Button } from './Button';
import { EmptyState } from './EmptyState';

/** Error state for a failed query, with a Retry button. */
export function QueryError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  const err = toApiError(error);
  return (
    <EmptyState
      title={err.message}
      description={t('common.errorCode', { status: err.status })}
      action={
        <Button variant="outline" onClick={onRetry}>
          <RotateCcw aria-hidden /> {t('common.retry')}
        </Button>
      }
    />
  );
}
