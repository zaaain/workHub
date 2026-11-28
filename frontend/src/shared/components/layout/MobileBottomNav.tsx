import { Ellipsis } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { cn } from '@shared/lib/cn';
import type { NavItem } from '@shared/types/routes';

const MAX_ITEMS = 4;

/** Mobile only (<640px): up to 4 primary destinations + "More" (opens the drawer). */
export function MobileBottomNav({ items, onMore }: { items: NavItem[]; onMore: () => void }) {
  const { t } = useTranslation();
  const primary = items.filter((i) => i.primary).slice(0, MAX_ITEMS);
  const shown = primary.length > 0 ? primary : items.slice(0, MAX_ITEMS);
  const hasMore = items.length > shown.length;
  const itemClass =
    'flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium';
  return (
    <nav
      aria-label={t('common.menu')}
      data-testid="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-30 flex h-bottom-nav border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
    >
      {shown.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.id}
            to={item.to}
            end={item.children.length === 0}
            className={({ isActive }) =>
              cn(itemClass, isActive ? 'text-primary' : 'text-muted-foreground')
            }
          >
            <Icon className="size-5" aria-hidden />
            <span className="max-w-full truncate px-1">{t(item.label)}</span>
          </NavLink>
        );
      })}
      {hasMore && (
        <button type="button" onClick={onMore} className={cn(itemClass, 'text-muted-foreground')}>
          <Ellipsis className="size-5" aria-hidden />
          <span>{t('common.more')}</span>
        </button>
      )}
    </nav>
  );
}
