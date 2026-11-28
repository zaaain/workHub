import { AlertTriangle } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

import { Button } from '@/components/common/Button';
import { ErrorLayout } from '@/components/errors/ErrorLayout';
import { logger } from '@/utils/logger';

import { NotFoundPage } from './NotFoundPage';

/** `errorElement` for every portal root: render/loader errors and failed lazy chunks. */
export function RouteErrorPage() {
  const error = useRouteError();
  const { t } = useTranslation();

  useEffect(() => {
    if (!isRouteErrorResponse(error) || error.status >= 500) {
      logger.error(error, { boundary: 'route', path: window.location.pathname });
    }
  }, [error]);

  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

  const message = error instanceof Error ? error.message : undefined;
  return (
    <ErrorLayout
      icon={AlertTriangle}
      tone="destructive"
      title={t('errors.routeTitle')}
      body={t('errors.crashBody')}
      actions={
        <>
          <Button
            onClick={() => {
              window.location.reload();
            }}
          >
            {t('common.reload')}
          </Button>
          <Button asChild variant="outline">
            <Link to="/">{t('common.goHome')}</Link>
          </Button>
        </>
      }
    >
      {import.meta.env.DEV && message && (
        <pre className="mt-8 max-w-2xl overflow-auto rounded-md bg-muted p-4 text-start text-xs">
          {message}
        </pre>
      )}
    </ErrorLayout>
  );
}

export default RouteErrorPage;
