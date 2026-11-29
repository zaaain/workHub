import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';

import { NativeSelect, type NativeSelectProps } from '@/components/common/NativeSelect';
import { ACCOUNT_TYPES, type AccountDto } from '@/types/contracts';

interface AccountSelectProps extends NativeSelectProps {
  accounts: readonly AccountDto[];
  /** `posting` (default): ledger accounts only; `group`: group accounts only; `all`. */
  kind?: 'posting' | 'group' | 'all';
  placeholder?: string;
}

/** Account picker grouped by type; works with `register()` (uncontrolled). */
export const AccountSelect = forwardRef<HTMLSelectElement, AccountSelectProps>(
  ({ accounts, kind = 'posting', placeholder, ...props }, ref) => {
    const { t } = useTranslation();
    const list = accounts.filter(
      (a) => kind === 'all' || (kind === 'group' ? a.isGroup : !a.isGroup),
    );
    return (
      <NativeSelect ref={ref} {...props}>
        <option value="">{placeholder ?? t('accounting.pickAccount')}</option>
        {ACCOUNT_TYPES.map((type) => {
          const items = list.filter((a) => a.type === type);
          if (items.length === 0) return null;
          return (
            <optgroup key={type} label={t(`accounting.types.${type}`)}>
              {items.map((a) => (
                <option key={a.id} value={a.id}>
                  {`${a.code} · ${a.name}`}
                </option>
              ))}
            </optgroup>
          );
        })}
      </NativeSelect>
    );
  },
);
AccountSelect.displayName = 'AccountSelect';
