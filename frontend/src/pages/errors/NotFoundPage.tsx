import { FileQuestion } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/components/common/Button';
import { ErrorLayout } from '@/components/errors/ErrorLayout';

export function NotFoundPage({ homeHref = '/' }: { homeHref?: string }) {
  const { t } = useTranslation();
  return (
    <ErrorLayout
      icon={FileQuestion}
      code="404"
      title={t('errors.notFoundTitle')}
      body={t('errors.notFoundBody')}
      actions={
        <Button asChild>
          <Link to={homeHref}>{t('common.goHome')}</Link>
        </Button>
      }
    />
  );
}

export default NotFoundPage;
