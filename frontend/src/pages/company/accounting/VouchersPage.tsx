import { FileDown, Plus, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Can } from '@/components/common/Can';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { notify } from '@/components/common/Toast';
import { useLetterhead } from '@/hooks/usePdfCompany';
import {
  useGetAccountsQuery,
  useGetVouchersQuery,
  useReverseVoucherMutation,
} from '@/redux/containers/accounting/accountingApi';
import { VOUCHER_TYPES, type VoucherDto, type VoucherType } from '@/types/contracts';
import { addMonths, monthOf, todayISO } from '@/utils/date';
import { formatDate, formatMoney } from '@/utils/format';

import { VoucherForm } from './VoucherForm';

function VoucherDetail({ voucher, onReversed }: { voucher: VoucherDto; onReversed: () => void }) {
  const { t } = useTranslation();
  const letterhead = useLetterhead();
  const [reverse, { isLoading }] = useReverseVoucherMutation();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2 text-sm">
        <Badge>{t(`accounting.voucherTypes.${voucher.type}`)}</Badge>
        <Badge variant="secondary">{t(`accounting.sources.${voucher.source}`)}</Badge>
        {voucher.reversedBy && <Badge variant="destructive">{t('accounting.reversed')}</Badge>}
        <span className="text-muted-foreground">
          {formatDate(voucher.date)} · {voucher.createdBy}
          {voucher.reference ? ` · ${voucher.reference}` : ''}
        </span>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground uppercase">
            <tr>
              <th scope="col" className="px-3 py-2 text-start font-medium">
                {t('accounting.account')}
              </th>
              <th scope="col" className="px-3 py-2 text-end font-medium">
                {t('accounting.debit')}
              </th>
              <th scope="col" className="px-3 py-2 text-end font-medium">
                {t('accounting.credit')}
              </th>
            </tr>
          </thead>
          <tbody>
            {voucher.lines.map((l, i) => (
              <tr key={`${l.accountId}${i}`} className="border-t">
                <td className="px-3 py-2">
                  <span className="text-muted-foreground tabular-nums" dir="ltr">
                    {l.accountCode}
                  </span>{' '}
                  {l.accountName}
                  {l.memo && <div className="text-xs text-muted-foreground">{l.memo}</div>}
                </td>
                <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                  {l.debit ? formatMoney(l.debit) : ''}
                </td>
                <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                  {l.credit ? formatMoney(l.credit) : ''}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t font-semibold">
            <tr>
              <td className="px-3 py-2">{t('common.total')}</td>
              <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                {formatMoney(voucher.total)}
              </td>
              <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                {formatMoney(voucher.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {!voucher.reversedBy && !voucher.reversalOf && (
          <Can permission="accounting:write">
            <Button
              variant="outline"
              onClick={() => {
                setConfirm(true);
              }}
            >
              <RotateCcw aria-hidden /> {t('accounting.reverse')}
            </Button>
          </Can>
        )}
        <Button
          loading={busy}
          onClick={() => {
            setBusy(true);
            void import('@/utils/pdf/documents')
              .then(async (m) => m.voucherPdf(await letterhead(), voucher))
              .finally(() => {
                setBusy(false);
              });
          }}
        >
          <FileDown aria-hidden /> {t('common.downloadPdf')}
        </Button>
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t('accounting.reverseTitle', { number: voucher.number })}
        description={t('accounting.reverseBody')}
        confirmLabel={t('accounting.reverse')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={isLoading}
        onConfirm={async () => {
          try {
            const r = await reverse(voucher.id).unwrap();
            notify.success(t('accounting.reversedAs', { number: r.number }));
            onReversed();
          } catch (e) {
            notify.apiError(e);
          }
        }}
      />
    </div>
  );
}

export default function VouchersPage() {
  const { t } = useTranslation();
  const [type, setType] = useState<VoucherType | ''>('');
  const [from, setFrom] = useState(`${addMonths(monthOf(), -2)}-01`);
  const [to, setTo] = useState(todayISO());
  const [q, setQ] = useState('');
  const filter = { from, to, ...(type ? { type } : {}), ...(q.trim() ? { q: q.trim() } : {}) };
  const { data = [], isLoading, isFetching, isError, error, refetch } = useGetVouchersQuery(filter);
  const { data: accounts = [] } = useGetAccountsQuery();
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<VoucherDto | null>(null);

  const columns = useMemo<DataTableColumn<VoucherDto>[]>(
    () => [
      {
        id: 'number',
        header: t('accounting.number'),
        accessor: (v) => v.number,
        sortable: true,
        mobile: 'title',
        cell: (v) => (
          <span className="font-medium tabular-nums" dir="ltr">
            {v.number}
          </span>
        ),
      },
      {
        id: 'date',
        header: t('common.date'),
        accessor: (v) => v.date,
        sortable: true,
        cell: (v) => formatDate(v.date),
      },
      {
        id: 'narration',
        header: t('accounting.narration'),
        accessor: (v) => v.narration,
        mobile: 'subtitle',
        cell: (v) => (
          <span className="line-clamp-1 max-w-sm">
            {v.narration}
            {v.reversedBy && (
              <Badge variant="destructive" className="ms-2">
                {t('accounting.reversed')}
              </Badge>
            )}
          </span>
        ),
      },
      {
        id: 'accounts',
        header: t('accounting.accounts'),
        accessor: (v) => v.lines.map((l) => l.accountName).join(', '),
        mobile: 'hidden',
        cell: (v) => (
          <span className="line-clamp-1 max-w-xs text-muted-foreground">
            {v.lines.map((l) => l.accountName).join(' · ')}
          </span>
        ),
      },
      {
        id: 'total',
        header: t('common.amount'),
        accessor: (v) => v.total,
        sortable: true,
        align: 'end',
        cell: (v) => (
          <span className="tabular-nums" dir="ltr">
            {formatMoney(v.total)}
          </span>
        ),
      },
    ],
    [t],
  );

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('nav.vouchers')}
        description={t('accounting.vouchersSubtitle')}
        actions={
          <Can permission="accounting:write">
            <Button
              onClick={() => {
                setCreating(true);
              }}
            >
              <Plus aria-hidden /> {t('accounting.newVoucher')}
            </Button>
          </Can>
        }
      />
      <div className="flex flex-wrap items-end gap-2">
        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            className="ps-9"
            placeholder={t('accounting.searchVouchers')}
            aria-label={t('accounting.searchVouchers')}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
            }}
          />
        </div>
        <div className="w-full sm:w-40">
          <NativeSelect
            aria-label={t('accounting.voucherType')}
            value={type}
            onChange={(e) => {
              setType(e.target.value as VoucherType | '');
            }}
          >
            <option value="">{t('common.all')}</option>
            {VOUCHER_TYPES.map((v) => (
              <option key={v} value={v}>
                {t(`accounting.voucherTypes.${v}`)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Input
          type="date"
          dir="ltr"
          className="w-full sm:w-40"
          aria-label={t('common.from')}
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
          }}
        />
        <Input
          type="date"
          dir="ltr"
          className="w-full sm:w-40"
          aria-label={t('common.to')}
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
          }}
        />
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          data={data}
          columns={columns}
          getRowId={(v) => v.id}
          loading={isLoading || isFetching}
          caption={t('nav.vouchers')}
          emptyTitle={t('accounting.noVouchers')}
          onRowClick={setOpen}
        />
      )}
      <Modal
        open={creating}
        onOpenChange={setCreating}
        title={t('accounting.newVoucher')}
        description={t('accounting.newVoucherHint')}
        closeLabel={t('common.close')}
        size="lg"
      >
        {creating && (
          <VoucherForm
            accounts={accounts}
            onDone={() => {
              setCreating(false);
            }}
          />
        )}
      </Modal>
      <Modal
        open={open !== null}
        onOpenChange={(o) => {
          if (!o) setOpen(null);
        }}
        title={open ? `${open.number} · ${open.narration}` : ''}
        closeLabel={t('common.close')}
        size="lg"
      >
        {open && (
          <VoucherDetail
            voucher={open}
            onReversed={() => {
              setOpen(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
