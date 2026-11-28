import { Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';

import { BrandMark } from './BrandMark';
import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

import type { ShellBrand, ShellUser } from './types';

interface TopbarProps {
  brand: ShellBrand;
  user: ShellUser;
  onOpenMenu: () => void;
  onLogout: () => void;
}

export function Topbar({ brand, user, onOpenMenu, onLogout }: TopbarProps) {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-20 flex h-topbar items-center gap-2 border-b bg-background/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="-ms-2 sm:hidden"
        onClick={onOpenMenu}
        aria-label={t('common.openMenu')}
      >
        <Menu aria-hidden />
      </Button>
      {/* Company logo + name: in the top bar on mobile; on larger screens the sidebar shows it. */}
      <BrandMark brand={brand} className="sm:hidden" />
      <div className="hidden min-w-0 items-center gap-2 sm:flex">
        <span className="truncate text-sm font-medium" data-testid="topbar-company">
          {brand.name}
        </span>
      </div>
      <div className="ms-auto flex items-center gap-1">
        <LanguageToggle />
        <ThemeToggle />
        <div className="ms-1">
          <UserMenu user={user} onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
}
