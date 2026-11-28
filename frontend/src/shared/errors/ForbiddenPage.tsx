import { ShieldX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@shared/ui/button';

import { ErrorLayout } from './ErrorLayout';

export function ForbiddenPage({ homeHref = '/' }: { homeHref?: string }) {
  const { t } = useTranslation();
  return (
    <ErrorLayout
      icon={ShieldX}
      code="403"
      tone="destructive"
      title={t('errors.forbiddenTitle')}
      body={t('errors.forbiddenBody')}
      actions={
        <Button asChild>
          <Link to={homeHref}>{t('common.goHome')}</Link>
        </Button>
      }
    />
  );
}

export default ForbiddenPage;
