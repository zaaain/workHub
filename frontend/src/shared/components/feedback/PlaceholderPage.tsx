import { Construction } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMatches } from 'react-router';

import type { NavLabelKey } from '@shared/types/routes';
import { EmptyState } from '@shared/ui/empty-state';
import { PageHeader } from '@shared/ui/page-header';

interface RouteHandle {
  label?: NavLabelKey;
}

/** Generic "coming soon" page; title comes from the route manifest's nav label. */
export function PlaceholderPage() {
  const { t } = useTranslation();
  const matches = useMatches();
  const label = [...matches]
    .reverse()
    .map((m) => (m.handle as RouteHandle | undefined)?.label)
    .find(Boolean);
  return (
    <div className="grid gap-6">
      <PageHeader title={label ? t(label) : t('placeholder.title')} />
      <EmptyState
        icon={Construction}
        title={t('placeholder.title')}
        description={t('placeholder.body')}
      />
    </div>
  );
}

export default PlaceholderPage;
