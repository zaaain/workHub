import { zodResolver } from '@hookform/resolvers/zod';
import { FileDown, Pencil, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { FormAlert } from '@/components/common/FormAlert';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { StatusBadge } from '@/components/common/StatusBadge';
import { notify } from '@/components/common/Toast';
import { useHasPermission } from '@/hooks/useAuth';
import { useFieldError } from '@/hooks/useFieldError';
import { useLetterhead } from '@/hooks/usePdfCompany';
import { applyServerErrors } from '@/hooks/useServerErrors';
import {
  useCreatePartyMutation,
  useGetPartiesQuery,
  useLazyGetLedgerQuery,
  useUpdatePartyMutation,
} from '@/redux/containers/accounting/accountingApi';
import { partySchema, type PartyValues } from '@/schemas/accounting';
import type { PartyDto, PartyKind } from '@/types/contracts';
import { todayISO } from '@/utils/date';
import { downloadCsv } from '@/utils/download';
import { formatDate, formatMoney } from '@/utils/format';

function PartyForm({
  kind,
  party,
  onDone,
}: {
  kind: PartyKind;
  party: PartyDto | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const fieldError = useFieldError();
  const [create, createState] = useCreatePartyMutation();
  const [update, updateState] = useUpdatePartyMutation();
  const [status, setStatus] = useState(party?.status ?? 'active');
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PartyValues>({
    resolver: zodResolver(partySchema),
    defaultValues: {
      name: party?.name ?? '',
      contactPerson: party?.contactPerson ?? '',
      phone: party?.phone ?? '',
      email: party?.email ?? '',
      city: party?.city ?? '',
      address: party?.address ?? '',
      cnic: party?.cnic ?? '',
      ntn: party?.ntn ?? '',
      openingBalance: 0,
    },
  });
  const onSubmit = handleSubmit(async (raw) => {
    const v = partySchema.parse(raw);
    try {
      if (party) {
        const { openingBalance: _o, ...fields } = v;
        await update({ id: party.id, body: { ...fields, status } }).unwrap();
        notify.success(t('common.saved'));
      } else {
        const p = await create({ kind, ...v }).unwrap();
        notify.success(t('accounting.partyCreated', { name: p.name, code: p.code }));
      }
      onDone();
    } catch (e) {
      applyServerErrors(e, setError, ['name', 'phone', 'email', 'cnic']);
    }
  });
  const field = (
    name: Exclude<keyof PartyValues, 'openingBalance'>,
    label: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <FormField label={label} error={fieldError(errors[name]?.message)}>
      <Input {...props} {...register(name)} />
    </FormField>
  );
  return (
    <form className="grid gap-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <FormAlert message={errors.root?.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        {field('name', t('accounting.partyName'))}
        {field('contactPerson', t('accounting.contactPerson'))}
        {field('phone', t('settings.phone'), { type: 'tel', dir: 'ltr' })}
        {field('email', t('settings.email'), { type: 'email', dir: 'ltr' })}
        {field('city', t('accounting.city'))}
        {field('ntn', t('settings.ntn'), { dir: 'ltr' })}
        {field('cnic', t('hr.cnic'), { dir: 'ltr', inputMode: 'numeric' })}
        {party ? (
          <FormField label={t('company.users.status')}>
            <NativeSelect
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as 'active' | 'inactive');
              }}
            >
              <option value="active">{t('status.active')}</option>
              <option value="inactive">{t('status.inactive')}</option>
            </NativeSelect>
          </FormField>
        ) : (
          <FormField
            label={t('accounting.openingBalance')}
            hint={t(`accounting.openingHint.${kind}`)}
            error={fieldError(errors.openingBalance?.message)}
          >
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              dir="ltr"
              {...register('openingBalance', { valueAsNumber: true })}
            />
          </FormField>
        )}
      </div>
      {field('address', t('settings.address'))}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={createState.isLoading || updateState.isLoading}>
          {party ? t('common.save') : t(`accounting.add.${kind}`)}
        </Button>
      </div>
    </form>
  );
}

/** Customers or suppliers: list, add/edit and a PDF account statement for each. */
export function PartiesPage({ kind }: { kind: PartyKind }) {
  const { t } = useTranslation();
  const canWrite = useHasPermission('accounting:write');
  const letterhead = useLetterhead();
  const { data = [], isLoading, isError, error, refetch } = useGetPartiesQuery(kind);
  const [getLedger] = useLazyGetLedgerQuery();
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<PartyDto | 'new' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const statement = (p: PartyDto) => {
    setBusy(p.id);
    const today = todayISO();
    void getLedger({
      accountId: p.accountId,
      from: `${String(Number(today.slice(0, 4)) - 1)}-01-01`,
      to: today,
    })
      .unwrap()
      .then(async (ledger) => {
        const { ledgerPdf } = await import('@/utils/pdf/documents');
        await ledgerPdf(await letterhead(), ledger, p);
      })
      .catch((e: unknown) => {
        notify.apiError(e);
      })
      .finally(() => {
        setBusy(null);
      });
  };

  const columns = useMemo<DataTableColumn<PartyDto>[]>(
    () => [
      {
        id: 'code',
        header: t('accounting.code'),
        accessor: (p) => p.code,
        sortable: true,
        cell: (p) => (
          <span dir="ltr" className="tabular-nums">
            {p.code}
          </span>
        ),
      },
      {
        id: 'name',
        header: t('accounting.partyName'),
        accessor: (p) => p.name,
        sortable: true,
        mobile: 'title',
      },
      {
        id: 'contact',
        header: t('accounting.contactPerson'),
        accessor: (p) => p.contactPerson,
        mobile: 'hidden',
      },
      {
        id: 'phone',
        header: t('settings.phone'),
        accessor: (p) => p.phone,
        mobile: 'subtitle',
        cell: (p) => <span dir="ltr">{p.phone || '—'}</span>,
      },
      { id: 'city', header: t('accounting.city'), accessor: (p) => p.city },
      {
        id: 'balance',
        header: t(`accounting.balanceLabel.${kind}`),
        accessor: (p) => p.balance,
        sortable: true,
        align: 'end',
        cell: (p) => <strong dir="ltr">{formatMoney(p.balance)}</strong>,
      },
      {
        id: 'last',
        header: t('accounting.lastActivity'),
        accessor: (p) => p.lastActivity ?? '',
        sortable: true,
        cell: (p) => (p.lastActivity ? formatDate(p.lastActivity) : '—'),
      },
      {
        id: 'status',
        header: t('company.users.status'),
        accessor: (p) => p.status,
        cell: (p) => <StatusBadge status={p.status} />,
      },
      {
        id: 'actions',
        header: t('common.actions'),
        accessor: () => '',
        align: 'end',
        cell: (p) => (
          <span className="inline-flex gap-1">
            <Button
              size="sm"
              variant="outline"
              loading={busy === p.id}
              onClick={(e) => {
                e.stopPropagation();
                statement(p);
              }}
              aria-label={t('accounting.statementFor', { name: p.name })}
            >
              <FileDown aria-hidden /> {t('accounting.statement')}
            </Button>
            {canWrite && (
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={t('common.edit')}
                onClick={(e) => {
                  e.stopPropagation();
                  setModal(p);
                }}
              >
                <Pencil aria-hidden />
              </Button>
            )}
          </span>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- statement only needs the latest company letterhead
    [t, kind, canWrite, busy],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? data.filter((p) =>
          [p.name, p.code, p.phone, p.city, p.contactPerson].some((v) =>
            v.toLowerCase().includes(q),
          ),
        )
      : data;
  }, [data, query]);
  const total = rows.reduce((s, p) => s + p.balance, 0);

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t(kind === 'customer' ? 'nav.customers' : 'nav.suppliers')}
        description={t(`accounting.partiesSubtitle.${kind}`)}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => {
                downloadCsv(`${kind}s-${todayISO()}.csv`, [
                  ['Code', 'Name', 'Contact', 'Phone', 'Email', 'City', 'NTN', 'Balance'],
                  ...rows.map((p) => [
                    p.code,
                    p.name,
                    p.contactPerson,
                    p.phone,
                    p.email,
                    p.city,
                    p.ntn,
                    p.balance,
                  ]),
                ]);
              }}
            >
              {t('common.exportCsv')}
            </Button>
            <Can permission="accounting:write">
              <Button
                onClick={() => {
                  setModal('new');
                }}
              >
                <Plus aria-hidden /> {t(`accounting.add.${kind}`)}
              </Button>
            </Can>
          </>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            className="ps-9"
            placeholder={t('accounting.searchParties')}
            aria-label={t('accounting.searchParties')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
          />
        </div>
        <span className="text-sm text-muted-foreground">
          {t('common.total')}:{' '}
          <strong className="text-foreground tabular-nums" dir="ltr">
            {formatMoney(total)}
          </strong>
        </span>
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          getRowId={(p) => p.id}
          loading={isLoading}
          caption={t(kind === 'customer' ? 'nav.customers' : 'nav.suppliers')}
          emptyTitle={t('accounting.noParties')}
          {...(canWrite ? { onRowClick: setModal } : {})}
        />
      )}
      <Modal
        open={modal !== null}
        onOpenChange={(o) => {
          if (!o) setModal(null);
        }}
        title={modal === 'new' ? t(`accounting.add.${kind}`) : modal ? modal.name : ''}
        closeLabel={t('common.close')}
        size="lg"
      >
        {modal && (
          <PartyForm
            key={modal === 'new' ? 'new' : modal.id}
            kind={kind}
            party={modal === 'new' ? null : modal}
            onDone={() => {
              setModal(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
