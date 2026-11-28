import { useSessionSummary } from '@features/auth/useSession';
import { DashboardSummary } from '@shared/components/feedback/DashboardSummary';
import { useNavMenu } from '@shared/components/layout/NavMenuContext';

export default function DashboardPage() {
  const summary = useSessionSummary();
  const menu = useNavMenu();
  return <DashboardSummary {...summary} menu={menu} />;
}
