import { Direction } from 'radix-ui';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Provider } from 'react-redux';

import { ThemeProvider } from '@shared/hooks/useTheme';
import { Toaster } from '@shared/ui/toast';
import { TooltipProvider } from '@shared/ui/tooltip';

import { store as defaultStore, type AppStore } from '../store';

function DirectionBridge({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  return <Direction.Provider dir={i18n.dir()}>{children}</Direction.Provider>;
}

export function AppProviders({
  children,
  store = defaultStore,
}: {
  children: ReactNode;
  store?: AppStore;
}) {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <DirectionBridge>
          <TooltipProvider delayDuration={300}>
            {children}
            <Toaster />
          </TooltipProvider>
        </DirectionBridge>
      </ThemeProvider>
    </Provider>
  );
}
