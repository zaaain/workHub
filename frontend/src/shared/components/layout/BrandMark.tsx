import { cn } from '@shared/lib/cn';

import type { ShellBrand } from './types';

export function BrandMark({
  brand,
  compact = false,
  className,
}: {
  brand: ShellBrand;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)}>
      {brand.logoUrl ? (
        <img src={brand.logoUrl} alt="" className="size-8 shrink-0 rounded-lg" />
      ) : (
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
          {brand.name.charAt(0)}
        </div>
      )}
      {!compact && (
        <div className="grid min-w-0 leading-tight">
          <span className="truncate text-sm font-semibold" data-testid="brand-name">
            {brand.name}
          </span>
          <span className="truncate text-xs text-muted-foreground">{brand.subtitle}</span>
        </div>
      )}
    </div>
  );
}
