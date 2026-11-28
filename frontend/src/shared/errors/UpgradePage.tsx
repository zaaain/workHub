import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import type { ModuleKey } from '@workhub/shared-types';

import { Button } from '@shared/ui/button';

import { ErrorLayout } from './ErrorLayout';

export function UpgradePage({ module, homeHref = '/' }: { module: ModuleKey; homeHref?: string }) {
  const { t } = useTranslation();
  const moduleName = t(`nav.${module}`);
  return (
    <ErrorLayout
      icon={Sparkles}
      tone="primary"
      title={t('errors.upgradeTitle', { module: moduleName })}
      body={t('errors.upgradeBody')}
      actions={
        <>
          <Button asChild>
            <a href="mailto:?subject=WorkHub%20plan%20upgrade">{t('errors.upgradeCta')}</a>
          </Button>
          <Button asChild variant="outline">
            <Link to={homeHref}>{t('common.goHome')}</Link>
          </Button>
        </>
      }
    >
      <span data-testid="upgrade-module" className="sr-only">
        {module}
      </span>
    </ErrorLayout>
  );
}

export default UpgradePage;
