import { ShieldX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/components/common/Button';
import { ErrorLayout } from '@/components/errors/ErrorLayout';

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
