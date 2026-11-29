import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  MODULE_PRICES,
  missingModuleDependencies,
  monthlyFee,
  SELLABLE_MODULE_KEYS,
  type ModuleKey,
} from '@/types/contracts';
import { cn } from '@/utils/cn';
import { formatMoney } from '@/utils/format';

import { Checkbox } from './Checkbox';

import type { UseFormRegisterReturn } from 'react-hook-form';

interface ModulePickerProps {
  /** `register('enabledModules')` — the checkboxes stay uncontrolled. */
  registration: UseFormRegisterReturn;
  /** Current catalog prices (default: list prices). */
  prices?: Readonly<Partial<Record<string, number>>>;
  /** With the suite plan every module is included at one price. */
  suite?: { price: number } | null;
  /** Current selection (from `useWatch`), used only for the warnings and the total. */
  selected: readonly string[];
  error?: string | undefined;
  disabled?: boolean;
}

/**
 * Checkbox list of sellable modules with their monthly price. Warns when a module's
 * dependencies are not selected (e.g. Payroll needs Team + Attendance) and shows the bill.
 */
export function ModulePicker({
  registration,
  selected,
  error,
  disabled,
  prices = MODULE_PRICES,
  suite = null,
}: ModulePickerProps) {
  const { t } = useTranslation();
  const enabled = ['core', ...selected] as ModuleKey[];

  return (
    <fieldset className="grid gap-3" aria-describedby={error ? 'modules-error' : undefined}>
      <legend className="sr-only">{t('admin.modules.title')}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {SELLABLE_MODULE_KEYS.map((key) => {
          const checked = selected.includes(key);
          const missing = checked ? missingModuleDependencies(key, enabled) : [];
          return (
            <label
              key={key}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/40',
                checked && 'border-primary/50 bg-primary/5',
                missing.length > 0 && 'border-warning',
              )}
              data-testid={`module-${key}`}
            >
              <Checkbox
                value={key}
                disabled={Boolean(disabled) || Boolean(suite)}
                className="mt-0.5"
                {...registration}
              />
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-medium">{t(`nav.${key}`)}</span>
                  <span className="text-xs text-muted-foreground tabular-nums" dir="ltr">
                    {formatMoney(prices[key] ?? MODULE_PRICES[key])}
                  </span>
                </span>
                {missing.length > 0 ? (
                  <span className="flex items-center gap-1 text-xs text-warning-foreground dark:text-warning">
                    <AlertTriangle className="size-3" aria-hidden />
                    {t('admin.modules.needs', {
                      modules: missing.map((m) => t(`nav.${m}`)).join(', '),
                    })}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    {t(`admin.modules.describe.${key}`)}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
      <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm">
        <span>{suite ? t('catalog.suiteIncluded') : t('admin.modules.total')}</span>
        <strong className="tabular-nums" dir="ltr" data-testid="modules-total">
          {formatMoney(suite ? suite.price : monthlyFee(enabled, prices))}
        </strong>
      </div>
      {error && (
        <p id="modules-error" role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
