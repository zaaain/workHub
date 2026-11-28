import { AppErrorBoundary } from '@/components/errors/AppErrorBoundary';
import { AppProviders } from '@/providers/AppProviders';
import { AuthBootstrap } from '@/providers/AuthBootstrap';
import { BrandingSync } from '@/providers/BrandingSync';
import { AppRouter } from '@/routes/AppRouter';

export function App() {
  return (
    <AppErrorBoundary>
      <AppProviders>
        <AuthBootstrap />
        <BrandingSync />
        <AppRouter />
      </AppProviders>
    </AppErrorBoundary>
  );
}
