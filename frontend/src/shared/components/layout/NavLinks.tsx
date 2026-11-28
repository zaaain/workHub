import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { cn } from '@shared/lib/cn';
import type { NavItem } from '@shared/types/routes';
import { Tooltip } from '@shared/ui/tooltip';

interface NavLinksProps {
  items: NavItem[];
  collapsed?: boolean;
  onNavigate?: () => void;
}

/** Vertical nav list used by the sidebar and the mobile drawer. */
export function NavLinks({ items, collapsed = false, onNavigate }: NavLinksProps) {
  const { t, i18n } = useTranslation();
  const side = i18n.dir() === 'rtl' ? 'left' : 'right';
  return (
    <ul className="grid gap-1">
      {items.map((item) => {
        const Icon = item.icon;
        const label = t(item.label);
        return (
          <li key={item.id}>
            {/* Tooltip triggers via a wrapper: Radix Slot would stringify NavLink's function className. */}
            <Tooltip content={label} side={side} disabled={!collapsed}>
              <span className="block">
                <NavLink
                  to={item.to}
                  end={item.children.length === 0}
                  onClick={onNavigate}
                  aria-label={collapsed ? label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground',
                      collapsed && 'justify-center px-0',
                      isActive &&
                        'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary',
                    )
                  }
                >
                  <Icon className="size-5 shrink-0" aria-hidden />
                  {!collapsed && <span className="truncate">{label}</span>}
                </NavLink>
              </span>
            </Tooltip>
            {!collapsed && item.children.length > 0 && (
              <div className="ms-6 mt-1 border-s ps-2">
                <NavLinks items={item.children} {...(onNavigate ? { onNavigate } : {})} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
