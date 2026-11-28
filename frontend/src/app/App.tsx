import { AppErrorBoundary } from '@shared/errors/AppErrorBoundary';

import { AppProviders } from './providers/AppProviders';
import { AuthBootstrap } from './providers/AuthBootstrap';
import { BrandingSync } from './providers/BrandingSync';
import { AppRouter } from './router/AppRouter';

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
