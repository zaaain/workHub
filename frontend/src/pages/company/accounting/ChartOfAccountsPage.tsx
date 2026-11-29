import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, ChevronRight, FolderPlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { Card } from '@/components/common/Card';
import { Checkbox } from '@/components/common/Checkbox';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { notify } from '@/components/common/Toast';
import { useHasPermission } from '@/hooks/useAuth';
import { useFieldError } from '@/hooks/useFieldError';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useCreateAccountMutation,
  useDeleteAccountMutation,
  useGetAccountsQuery,
  useUpdateAccountMutation,
} from '@/redux/containers/accounting/accountingApi';
import { accountSchema, type AccountValues } from '@/schemas/accounting';
import type { AccountDto } from '@/types/contracts';
import { cn } from '@/utils/cn';
import { formatMoney } from '@/utils/format';

import { AccountSelect } from './AccountSelect';

const depthOf = (code: string) => (code.length <= 6 ? code.length / 2 - 1 : 3);

function AccountForm({
  accounts,
  editing,
  parentId,
  onDone,
}: {
  accounts: readonly AccountDto[];
  editing: AccountDto | null;
  parentId: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [create, createState] = useCreateAccountMutation();
  const [update, updateState] = useUpdateAccountMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: editing
      ? {
          parentId: editing.parentId ?? editing.id,
          name: editing.name,
          isGroup: editing.isGroup,
          description: editing.description,
        }
      : { parentId, name: '', isGroup: false, description: '' },
  });
  const onSubmit = handleSubmit(async (v) => {
    try {
      if (editing) {
        await update({
          id: editing.id,
          body: { name: v.name, description: v.description },
        }).unwrap();
        notify.success(t('common.saved'));
      } else {
        const a = await create(v).unwrap();
        notify.success(t('accounting.accountCreated', { code: a.code, name: a.name }));
      }
      onDone();
    } catch (e) {
      applyServerErrors(e, setError, ['parentId', 'name', 'description']);
    }
  });
  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      {!editing && (
        <FormField label={t('accounting.parent')} error={fieldError(errors.parentId?.message)}>
          <AccountSelect
            accounts={accounts.filter((a) => a.code.length < 10)}
            kind="group"
            {...register('parentId')}
          />
        </FormField>
      )}
      <FormField label={t('accounting.accountName')} error={fieldError(errors.name?.message)}>
        <Input disabled={editing?.system} {...register('name')} />
      </FormField>
      <FormField
        label={t('accounting.description')}
        error={fieldError(errors.description?.message)}
      >
        <Input {...register('description')} />
      </FormField>
      {!editing && (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox {...register('isGroup')} />
          {t('accounting.isGroup')}
        </label>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={createState.isLoading || updateState.isLoading}>
          {editing ? t('common.save') : t('accounting.addAccount')}
        </Button>
      </div>
    </form>
  );
}

export default function ChartOfAccountsPage() {
  const { t } = useTranslation();
  const canWrite = useHasPermission('accounting:write');
  const { data = [], isLoading, isError, error, refetch } = useGetAccountsQuery();
  const [remove, removeState] = useDeleteAccountMutation();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<{ editing: AccountDto | null; parentId: string } | null>(null);
  const [toDelete, setToDelete] = useState<AccountDto | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) return data.filter((a) => a.name.toLowerCase().includes(q) || a.code.includes(q));
    const byId = new Map(data.map((a) => [a.id, a]));
    const hidden = (a: AccountDto): boolean => {
      for (
        let p = a.parentId ? byId.get(a.parentId) : undefined;
        p;
        p = p.parentId ? byId.get(p.parentId) : undefined
      ) {
        if (collapsed.has(p.id)) return true;
      }
      return false;
    };
    return data.filter((a) => !hidden(a));
  }, [data, collapsed, query]);
  const hasChildren = useMemo(() => new Set(data.map((a) => a.parentId).filter(Boolean)), [data]);

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.accounts')}
        description={t('accounting.coaSubtitle')}
        actions={
          <Can permission="accounting:write">
            <Button
              onClick={() => {
                setModal({ editing: null, parentId: '' });
              }}
            >
              <Plus aria-hidden /> {t('accounting.addAccount')}
            </Button>
          </Can>
        }
      />
      <div className="relative max-w-sm">
        <Search
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          className="ps-9"
          placeholder={t('accounting.searchAccounts')}
          aria-label={t('accounting.searchAccounts')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <Card className="overflow-x-auto py-0">
          <table className="w-full min-w-[640px] text-sm" data-testid="coa">
            <caption className="sr-only">{t('nav.accounts')}</caption>
            <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
              <tr>
                <th scope="col" className="w-36 px-4 py-2 text-start font-medium">
                  {t('accounting.code')}
                </th>
                <th scope="col" className="px-4 py-2 text-start font-medium">
                  {t('accounting.accountName')}
                </th>
                <th scope="col" className="px-4 py-2 text-end font-medium">
                  {t('accounting.balance')}
                </th>
                <th scope="col" className="w-40 px-4 py-2 text-end font-medium">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const depth = depthOf(a.code);
                const parent = hasChildren.has(a.id);
                const open = !collapsed.has(a.id);
                return (
                  <tr
                    key={a.id}
                    className={cn(
                      'border-b last:border-0 hover:bg-muted/30',
                      depth === 0 && 'bg-muted/20 font-semibold',
                    )}
                  >
                    <td className="px-4 py-2 tabular-nums" dir="ltr">
                      {a.code}
                    </td>
                    <td className="px-4 py-2">
                      <span
                        className="flex items-center gap-1"
                        style={{ paddingInlineStart: `${depth * 1.25}rem` }}
                      >
                        {parent && !query ? (
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-label={open ? t('common.collapse') : t('common.more')}
                            className="rounded p-0.5 hover:bg-muted"
                            onClick={() => {
                              setCollapsed((s) => {
                                const next = new Set(s);
                                if (next.has(a.id)) next.delete(a.id);
                                else next.add(a.id);
                                return next;
                              });
                            }}
                          >
                            <ChevronRight
                              className={cn(
                                'size-4 transition-transform rtl:rotate-180',
                                open && 'rotate-90 rtl:rotate-90',
                              )}
                              aria-hidden
                            />
                          </button>
                        ) : (
                          <span className="w-5" />
                        )}
                        {a.name}
                        {a.isGroup && (
                          <Badge variant="outline" className="ms-1">
                            {t('accounting.group')}
                          </Badge>
                        )}
                      </span>
                    </td>
                    <td
                      className={cn(
                        'px-4 py-2 text-end tabular-nums',
                        a.balance < 0 && 'text-destructive',
                      )}
                      dir="ltr"
                    >
                      {formatMoney(a.balance)}
                    </td>
                    <td className="px-4 py-2">
                      <span className="flex justify-end gap-1">
                        {!a.isGroup && (
                          <Button size="icon-sm" variant="ghost" asChild>
                            <Link
                              to={`/app/accounting/reports?tab=ledger&account=${a.id}`}
                              aria-label={t('accounting.viewLedger', { name: a.name })}
                            >
                              <BookOpen aria-hidden />
                            </Link>
                          </Button>
                        )}
                        {canWrite && a.isGroup && a.code.length < 10 && (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={t('accounting.addUnder', { name: a.name })}
                            onClick={() => {
                              setModal({ editing: null, parentId: a.id });
                            }}
                          >
                            <FolderPlus aria-hidden />
                          </Button>
                        )}
                        {canWrite && (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={t('common.edit')}
                            onClick={() => {
                              setModal({ editing: a, parentId: a.parentId ?? '' });
                            }}
                          >
                            <Pencil aria-hidden />
                          </Button>
                        )}
                        {canWrite && !a.system && (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={t('common.delete')}
                            onClick={() => {
                              setToDelete(a);
                            }}
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
      <Modal
        open={modal !== null}
        onOpenChange={(o) => {
          if (!o) setModal(null);
        }}
        title={
          modal?.editing
            ? t('accounting.editAccount', { code: modal.editing.code })
            : t('accounting.addAccount')
        }
        closeLabel={t('common.close')}
      >
        {modal && (
          <AccountForm
            accounts={data}
            editing={modal.editing}
            parentId={modal.parentId}
            onDone={() => {
              setModal(null);
            }}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => {
          if (!o) setToDelete(null);
        }}
        title={t('accounting.deleteAccount', { name: toDelete?.name ?? '' })}
        description={t('accounting.deleteAccountHint')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={removeState.isLoading}
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await remove(toDelete.id).unwrap();
            notify.success(t('accounting.accountDeleted'));
          } catch (e) {
            notify.apiError(e);
          }
        }}
      />
    </div>
  );
}
