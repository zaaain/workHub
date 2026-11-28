import { DashboardSummary } from '@/components/common/DashboardSummary';
import { useNavMenu } from '@/components/layout/NavMenuContext';
import { useSessionSummary } from '@/hooks/useSession';

export default function DashboardPage() {
  const summary = useSessionSummary();
  const menu = useNavMenu();
  return <DashboardSummary {...summary} menu={menu} />;
}
