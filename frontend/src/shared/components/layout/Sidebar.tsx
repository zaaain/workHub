import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@shared/lib/cn';
import type { NavItem } from '@shared/types/routes';
import { Button } from '@shared/ui/button';

import { BrandMark } from './BrandMark';
import { NavLinks } from './NavLinks';

import type { ShellBrand } from './types';

interface SidebarProps {
  items: NavItem[];
  brand: ShellBrand;
  collapsed: boolean;
  onToggle: () => void;
}

/** Tablet (>=640px): icon rail by default. Desktop (>=1024px): full sidebar. Hidden on mobile. */
export function Sidebar({ items, brand, collapsed, onToggle }: SidebarProps) {
  const { t, i18n } = useTranslation();
  const rtl = i18n.dir() === 'rtl';
  const CollapseIcon = collapsed !== rtl ? ChevronsRight : ChevronsLeft;
  return (
    <aside
      data-testid="sidebar"
      data-collapsed={collapsed}
      className={cn(
        'fixed inset-y-0 start-0 z-30 hidden flex-col border-e bg-sidebar text-sidebar-foreground transition-[width] duration-200 sm:flex',
        collapsed ? 'w-sidebar-collapsed' : 'w-sidebar',
      )}
    >
      <div
        className={cn(
          'flex h-topbar items-center border-b px-4',
          collapsed && 'justify-center px-2',
        )}
      >
        <BrandMark brand={brand} compact={collapsed} />
      </div>
      <nav
        aria-label={t('common.menu')}
        className={cn('flex-1 overflow-y-auto p-3', collapsed && 'px-2')}
      >
        <NavLinks items={items} collapsed={collapsed} />
      </nav>
      <div className={cn('border-t p-3', collapsed && 'flex justify-center px-2')}>
        <Button
          variant="ghost"
          size={collapsed ? 'icon' : 'sm'}
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? t('common.expandSidebar') : t('common.collapseSidebar')}
          className={cn(!collapsed && 'w-full justify-start')}
        >
          <CollapseIcon aria-hidden />
          {!collapsed && <span>{t('common.collapse')}</span>}
        </Button>
      </div>
    </aside>
  );
}
