import { useTranslation } from 'react-i18next';

import { Drawer } from '@/components/common/Drawer';
import type { NavItem } from '@/types/routes';

import { BrandMark } from './BrandMark';
import { NavLinks } from './NavLinks';

import type { ShellBrand } from './types';

interface NavDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: NavItem[];
  brand: ShellBrand;
}

/** Mobile full navigation (from the hamburger or the bottom nav "More"). */
export function NavDrawer({ open, onOpenChange, items, brand }: NavDrawerProps) {
  const { t } = useTranslation();
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="start"
      title={brand.name}
      closeLabel={t('common.close')}
    >
      <div className="mb-4">
        <BrandMark brand={brand} />
      </div>
      <nav aria-label={t('common.menu')}>
        <NavLinks
          items={items}
          onNavigate={() => {
            onOpenChange(false);
          }}
        />
      </nav>
    </Drawer>
  );
}
