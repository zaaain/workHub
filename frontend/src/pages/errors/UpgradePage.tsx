import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/components/common/Button';
import { ErrorLayout } from '@/components/errors/ErrorLayout';
import type { ModuleKey } from '@/types/contracts';

export function UpgradePage({
  module,
  missingDependencies = [],
  homeHref = '/',
}: {
  module: ModuleKey;
  /** Other modules that must be enabled too (shown as a hint). */
  missingDependencies?: readonly ModuleKey[];
  homeHref?: string;
}) {
  const { t } = useTranslation();
  const moduleName = t(`nav.${module}`);
  const requires = missingDependencies.map((m) => t(`nav.${m}`)).join(', ');
  return (
    <ErrorLayout
      icon={Sparkles}
      tone="primary"
      title={t('errors.upgradeTitle', { module: moduleName })}
      body={
        requires
          ? `${t('errors.upgradeBody')} ${t('errors.upgradeRequires', { modules: requires })}`
          : t('errors.upgradeBody')
      }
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
