import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/common/PageHeader';
import { DocumentsPanel } from '@/pages/common/hr/DocumentsPanel';

export default function DocumentsPage() {
  const { t } = useTranslation();
  return (
    <div className="grid max-w-4xl gap-6">
      <PageHeader title={t('nav.documents')} description={t('documents.subtitle')} />
      <DocumentsPanel />
    </div>
  );
}
