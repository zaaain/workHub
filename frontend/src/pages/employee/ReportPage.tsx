import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/common/PageHeader';
import { ReportPanel } from '@/pages/common/hr/ReportPanel';

export default function ReportPage() {
  const { t } = useTranslation();
  return (
    <div className="grid gap-6">
      <PageHeader title={t('nav.report')} description={t('report.subtitle')} />
      <ReportPanel />
    </div>
  );
}
