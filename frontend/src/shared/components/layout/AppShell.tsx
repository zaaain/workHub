import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useViewport } from '@shared/hooks/useMediaQuery';
import { cn } from '@shared/lib/cn';
import { prefs } from '@shared/lib/storage';

import { MobileBottomNav } from './MobileBottomNav';
import { NavDrawer } from './NavDrawer';
import { useNavMenu } from './NavMenuContext';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

import type { ShellBrand, ShellUser } from './types';

interface AppShellProps {
  brand: ShellBrand;
  user: ShellUser;
  onLogout: () => void;
  children: ReactNode;
}

function readCollapsed(viewport: 'tablet' | 'desktop'): boolean {
  const stored = prefs.get(`sidebar.${viewport}.collapsed`);
  if (stored === null) return viewport === 'tablet';
  return stored === 'true';
}

/**
 * Responsive portal shell.
 * - mobile  (<640):     top bar + bottom nav + drawer
 * - tablet  (640-1023): collapsible icon sidebar (collapsed by default)
 * - desktop (>=1024):   full sidebar + top bar
 */
export function AppShell({ brand, user, onLogout, children }: AppShellProps) {
  const { t } = useTranslation();
  const menu = useNavMenu();
  const viewport = useViewport();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsedByViewport, setCollapsedByViewport] = useState(() => ({
    tablet: readCollapsed('tablet'),
    desktop: readCollapsed('desktop'),
  }));

  const collapsed = viewport === 'mobile' ? false : collapsedByViewport[viewport];
  const toggle = () => {
    if (viewport === 'mobile') return;
    setCollapsedByViewport((prev) => {
      const next = { ...prev, [viewport]: !prev[viewport] };
      prefs.set(`sidebar.${viewport}.collapsed`, String(next[viewport]));
      return next;
    });
  };

  return (
    <div className="min-h-dvh bg-background" data-viewport={viewport}>
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:start-2 focus:top-2"
      >
        {t('common.skipToContent')}
      </a>
      <Sidebar items={menu} brand={brand} collapsed={collapsed} onToggle={toggle} />
      <div
        className={cn(
          'flex min-h-dvh flex-col transition-[padding] duration-200',
          collapsed ? 'sm:ps-sidebar-collapsed' : 'sm:ps-sidebar',
        )}
      >
        <Topbar
          brand={brand}
          user={user}
          onLogout={onLogout}
          onOpenMenu={() => {
            setDrawerOpen(true);
          }}
        />
        <main
          id="main"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-[calc(var(--bottom-nav-height)+1.5rem)] sm:px-6 sm:pb-8 lg:px-8"
        >
          {children}
        </main>
      </div>
      <MobileBottomNav
        items={menu}
        onMore={() => {
          setDrawerOpen(true);
        }}
      />
      <NavDrawer open={drawerOpen} onOpenChange={setDrawerOpen} items={menu} brand={brand} />
    </div>
  );
}
