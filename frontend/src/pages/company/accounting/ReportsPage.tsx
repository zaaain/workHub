import { BookOpen, FileDown, Scale, TrendingUp, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Button } from '@/components/common/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { Input } from '@/components/common/Input';
import { NativeSelect } from '@/components/common/NativeSelect';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/common/Tabs';
import { notify } from '@/components/common/Toast';
import { useLetterhead } from '@/hooks/usePdfCompany';
import {
  useGetAccountsQuery,
  useGetLedgerQuery,
  useGetOutstandingQuery,
  useGetPartiesQuery,
  useGetStatementsQuery,
  useGetTrialBalanceQuery,
  useLazyGetLedgerQuery,
} from '@/redux/containers/accounting/accountingApi';
import type { PartyDto, PartyKind, StatementLineDto } from '@/types/contracts';
import { todayISO } from '@/utils/date';
import { downloadCsv } from '@/utils/download';
import { formatDate, formatMoney } from '@/utils/format';

import { AccountSelect } from './AccountSelect';

const TABS = ['ledger', 'trial', 'statements', 'outstanding'] as const;
type Tab = (typeof TABS)[number];

const yearStart = () => `${todayISO().slice(0, 4)}-01-01`;
const num = (n: number) => (n === 0 ? '—' : formatMoney(n));

function Range({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Input
        type="date"
        dir="ltr"
        className="w-full sm:w-40"
        aria-label={t('common.from')}
        value={from}
        max={to}
        onChange={(e) => {
          onChange(e.target.value, to);
        }}
      />
      <Input
        type="date"
        dir="ltr"
        className="w-full sm:w-40"
        aria-label={t('common.to')}
        value={to}
        min={from}
        onChange={(e) => {
          onChange(from, e.target.value);
        }}
      />
    </>
  );
}

function PdfButton({ make }: { make: () => Promise<void> }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      loading={busy}
      onClick={() => {
        setBusy(true);
        make()
          .catch(() => {
            notify.error(t('errors.server'));
          })
          .finally(() => {
            setBusy(false);
          });
      }}
    >
      <FileDown aria-hidden /> {t('common.downloadPdf')}
    </Button>
  );
}

function Table({
  head,
  children,
  foot,
}: {
  head: ReactNode;
  children: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <Card className="overflow-x-auto py-0">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="border-b bg-muted/50 text-xs text-muted-foreground uppercase">
          {head}
        </thead>
        <tbody>{children}</tbody>
        {foot && <tfoot className="border-t bg-muted/30 font-semibold">{foot}</tfoot>}
      </table>
    </Card>
  );
}

const th = 'px-3 py-2 font-medium';
const td = 'px-3 py-1.5';

function LedgerTab({
  accountId,
  setAccountId,
}: {
  accountId: string;
  setAccountId: (id: string) => void;
}) {
  const { t } = useTranslation();
  const letterhead = useLetterhead();
  const { data: accounts = [] } = useGetAccountsQuery();
  const [range, setRange] = useState({ from: yearStart(), to: todayISO() });
  const { data, isFetching, isError, error, refetch } = useGetLedgerQuery(
    { accountId, ...range },
    { skip: !accountId },
  );
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-80">
          <AccountSelect
            accounts={accounts}
            kind="all"
            aria-label={t('accounting.account')}
            value={accountId}
            onChange={(e) => {
              setAccountId(e.target.value);
            }}
          />
        </div>
        <Range
          from={range.from}
          to={range.to}
          onChange={(from, to) => {
            setRange({ from, to });
          }}
        />
        {data && (
          <>
            <PdfButton
              make={async () => {
                const m = await import('@/utils/pdf/documents');
                await m.ledgerPdf(await letterhead(), data);
              }}
            />
            <Button
              variant="outline"
              onClick={() => {
                downloadCsv(`ledger-${data.account.code}.csv`, [
                  ['Date', 'Voucher', 'Narration', 'Debit', 'Credit', 'Balance'],
                  ['', '', 'Opening balance', '', '', data.opening],
                  ...data.entries.map((e) => [
                    e.date,
                    e.voucherNumber,
                    e.narration,
                    e.debit,
                    e.credit,
                    e.balance,
                  ]),
                ]);
              }}
            >
              {t('common.exportCsv')}
            </Button>
          </>
        )}
      </div>
      {!accountId ? (
        <EmptyState icon={BookOpen} title={t('accounting.pickLedger')} />
      ) : isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : !data || isFetching ? (
        <Skeleton className="h-64" />
      ) : (
        <Table
          head={
            <tr>
              <th scope="col" className={`${th} text-start`}>
                {t('common.date')}
              </th>
              <th scope="col" className={`${th} text-start`}>
                {t('accounting.number')}
              </th>
              <th scope="col" className={`${th} text-start`}>
                {t('accounting.narration')}
              </th>
              <th scope="col" className={`${th} text-end`}>
                {t('accounting.debit')}
              </th>
              <th scope="col" className={`${th} text-end`}>
                {t('accounting.credit')}
              </th>
              <th scope="col" className={`${th} text-end`}>
                {t('accounting.balance')}
              </th>
            </tr>
          }
          foot={
            <tr>
              <td className={td} colSpan={3}>
                {t('accounting.closing')}
              </td>
              <td className={`${td} text-end tabular-nums`} dir="ltr">
                {num(data.totalDebit)}
              </td>
              <td className={`${td} text-end tabular-nums`} dir="ltr">
                {num(data.totalCredit)}
              </td>
              <td className={`${td} text-end tabular-nums`} dir="ltr" data-testid="ledger-closing">
                {formatMoney(data.closing)}
              </td>
            </tr>
          }
        >
          <tr className="border-b bg-muted/20">
            <td className={td} colSpan={5}>
              {t('accounting.opening')}
            </td>
            <td className={`${td} text-end tabular-nums`} dir="ltr">
              {formatMoney(data.opening)}
            </td>
          </tr>
          {data.entries.map((e, i) => (
            <tr key={`${e.voucherId}${i}`} className="border-b last:border-0">
              <td className={`${td} whitespace-nowrap`}>{formatDate(e.date)}</td>
              <td className={`${td} tabular-nums`} dir="ltr">
                {e.voucherNumber}
              </td>
              <td className={td}>{e.narration}</td>
              <td className={`${td} text-end tabular-nums`} dir="ltr">
                {num(e.debit)}
              </td>
              <td className={`${td} text-end tabular-nums`} dir="ltr">
                {num(e.credit)}
              </td>
              <td className={`${td} text-end tabular-nums`} dir="ltr">
                {formatMoney(e.balance)}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

function TrialTab() {
  const { t } = useTranslation();
  const [asOf, setAsOf] = useState(todayISO());
  const { data, isFetching, isError, error, refetch } = useGetTrialBalanceQuery(asOf);
  const ok = data && Math.round(data.totalDebit * 100) === Math.round(data.totalCredit * 100);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="date"
          dir="ltr"
          className="w-full sm:w-40"
          aria-label={t('accounting.asOf')}
          value={asOf}
          onChange={(e) => {
            setAsOf(e.target.value);
          }}
        />
        {data && (
          <span className={ok ? 'text-sm text-success' : 'text-sm text-destructive'}>
            {ok ? t('accounting.tbBalanced') : t('accounting.tbOff')}
          </span>
        )}
        {data && (
          <Button
            variant="outline"
            onClick={() => {
              downloadCsv(`trial-balance-${asOf}.csv`, [
                ['Code', 'Account', 'Debit', 'Credit'],
                ...data.rows.map((r) => [r.code, r.name, r.debit, r.credit]),
                ['', 'Total', data.totalDebit, data.totalCredit],
              ]);
            }}
          >
            {t('common.exportCsv')}
          </Button>
        )}
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : !data || isFetching ? (
        <Skeleton className="h-64" />
      ) : (
        <Table
          head={
            <tr>
              <th scope="col" className={`${th} text-start`}>
                {t('accounting.code')}
              </th>
              <th scope="col" className={`${th} text-start`}>
                {t('accounting.account')}
              </th>
              <th scope="col" className={`${th} text-end`}>
                {t('accounting.debit')}
              </th>
              <th scope="col" className={`${th} text-end`}>
                {t('accounting.credit')}
              </th>
            </tr>
          }
          foot={
            <tr>
              <td className={td} colSpan={2}>
                {t('common.total')}
              </td>
              <td className={`${td} text-end tabular-nums`} dir="ltr">
                {formatMoney(data.totalDebit)}
              </td>
              <td className={`${td} text-end tabular-nums`} dir="ltr">
                {formatMoney(data.totalCredit)}
              </td>
            </tr>
          }
        >
          {data.rows.map((r) => (
            <tr key={r.accountId} className="border-b last:border-0">
              <td className={`${td} tabular-nums`} dir="ltr">
                {r.code}
              </td>
              <td className={td}>{r.name}</td>
              <td className={`${td} text-end tabular-nums`} dir="ltr">
                {num(r.debit)}
              </td>
              <td className={`${td} text-end tabular-nums`} dir="ltr">
                {num(r.credit)}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

function Section({
  title,
  lines,
  total,
}: {
  title: string;
  lines: readonly StatementLineDto[];
  total: number;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-1">
      <h3 className="text-sm font-semibold">{title}</h3>
      {lines.length === 0 && <p className="text-sm text-muted-foreground">{t('common.none')}</p>}
      {lines.map((l) => (
        <div key={l.accountId} className="flex justify-between gap-3 text-sm">
          <span className="text-muted-foreground">{l.name}</span>
          <span className="tabular-nums" dir="ltr">
            {formatMoney(l.amount)}
          </span>
        </div>
      ))}
      <div className="mt-1 flex justify-between gap-3 border-t pt-1 text-sm font-semibold">
        <span>{t('common.total')}</span>
        <span className="tabular-nums" dir="ltr">
          {formatMoney(total)}
        </span>
      </div>
    </div>
  );
}

function StatementsTab() {
  const { t } = useTranslation();
  const [range, setRange] = useState({ from: yearStart(), to: todayISO() });
  const { data, isFetching, isError, error, refetch } = useGetStatementsQuery(range);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <Range
          from={range.from}
          to={range.to}
          onChange={(from, to) => {
            setRange({ from, to });
          }}
        />
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : !data || isFetching ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t('accounting.incomeStatement')}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Section
                title={t('accounting.types.income')}
                lines={data.income}
                total={data.totalIncome}
              />
              <Section
                title={t('accounting.types.expense')}
                lines={data.expenses}
                total={data.totalExpenses}
              />
              <div
                className={`flex justify-between rounded-lg p-3 font-semibold ${data.netProfit >= 0 ? 'bg-success/10' : 'bg-destructive/10'}`}
              >
                <span>
                  {data.netProfit >= 0 ? t('accounting.netProfit') : t('accounting.netLoss')}
                </span>
                <span className="tabular-nums" dir="ltr" data-testid="net-profit">
                  {formatMoney(data.netProfit)}
                </span>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t('accounting.balanceSheet', { date: formatDate(data.to) })}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Section
                title={t('accounting.types.asset')}
                lines={data.assets}
                total={data.totalAssets}
              />
              <Section
                title={t('accounting.types.liability')}
                lines={data.liabilities}
                total={data.totalLiabilities}
              />
              <Section
                title={t('accounting.types.equity')}
                lines={data.equity}
                total={data.totalEquity}
              />
              <p className="text-xs text-muted-foreground">
                {t('accounting.equation', {
                  assets: formatMoney(data.totalAssets),
                  le: formatMoney(data.totalLiabilities + data.totalEquity),
                })}
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function OutstandingTab() {
  const { t } = useTranslation();
  const letterhead = useLetterhead();
  const [kind, setKind] = useState<PartyKind>('customer');
  const { data, isFetching, isError, error, refetch } = useGetOutstandingQuery(kind);
  const { data: parties = [] } = useGetPartiesQuery(kind);
  const sum = (k: 'balance' | 'current' | 'days31to60' | 'days61to90' | 'over90') =>
    (data ?? []).reduce((s, r) => s + r[k], 0);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-48">
          <NativeSelect
            aria-label={t('accounting.outstandingFor')}
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as PartyKind);
            }}
          >
            <option value="customer">{t('accounting.receivables')}</option>
            <option value="supplier">{t('accounting.payables')}</option>
          </NativeSelect>
        </div>
        {data && (
          <PdfButton
            make={async () => {
              const m = await import('@/utils/pdf/documents');
              await m.outstandingPdf(await letterhead(), kind, data, todayISO());
            }}
          />
        )}
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : !data || isFetching ? (
        <Skeleton className="h-64" />
      ) : data.length === 0 ? (
        <EmptyState icon={Users} title={t('accounting.nothingOutstanding')} />
      ) : (
        <Table
          head={
            <tr>
              {[
                t('accounting.partyName'),
                '0–30',
                '31–60',
                '61–90',
                '90+',
                t('accounting.balance'),
                '',
              ].map((h, i) => (
                <th key={i} scope="col" className={`${th} ${i ? 'text-end' : 'text-start'}`}>
                  {h}
                </th>
              ))}
            </tr>
          }
          foot={
            <tr>
              <td className={td}>{t('common.total')}</td>
              {(['current', 'days31to60', 'days61to90', 'over90', 'balance'] as const).map((k) => (
                <td key={k} className={`${td} text-end tabular-nums`} dir="ltr">
                  {formatMoney(sum(k))}
                </td>
              ))}
              <td />
            </tr>
          }
        >
          {data.map((r) => {
            const party = parties.find((p) => p.id === r.partyId);
            return (
              <tr key={r.partyId} className="border-b last:border-0">
                <td className={td}>
                  <span className="font-medium">{r.name}</span>
                  <div className="text-xs text-muted-foreground" dir="ltr">
                    {r.code} · {r.phone}
                  </div>
                </td>
                <td className={`${td} text-end tabular-nums`} dir="ltr">
                  {num(r.current)}
                </td>
                <td className={`${td} text-end tabular-nums`} dir="ltr">
                  {num(r.days31to60)}
                </td>
                <td className={`${td} text-end tabular-nums`} dir="ltr">
                  {num(r.days61to90)}
                </td>
                <td
                  className={`${td} text-end tabular-nums ${r.over90 > 0 ? 'text-destructive' : ''}`}
                  dir="ltr"
                >
                  {num(r.over90)}
                </td>
                <td className={`${td} text-end font-semibold tabular-nums`} dir="ltr">
                  {formatMoney(r.balance)}
                </td>
                <td className={`${td} text-end`}>{party && <StatementButton party={party} />}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}

function StatementButton({ party }: { party: PartyDto }) {
  const { t } = useTranslation();
  const letterhead = useLetterhead();
  const [getLedger] = useLazyGetLedgerQuery();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="ghost"
      loading={busy}
      aria-label={t('accounting.statementFor', { name: party.name })}
      onClick={() => {
        setBusy(true);
        const today = todayISO();
        void getLedger({
          accountId: party.accountId,
          from: `${String(Number(today.slice(0, 4)) - 1)}-01-01`,
          to: today,
        })
          .unwrap()
          .then(async (ledger) => {
            const m = await import('@/utils/pdf/documents');
            await m.ledgerPdf(await letterhead(), ledger, party);
          })
          .catch((e: unknown) => {
            notify.apiError(e);
          })
          .finally(() => {
            setBusy(false);
          });
      }}
    >
      <FileDown aria-hidden />
    </Button>
  );
}

export default function ReportsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = (TABS as readonly string[]).includes(params.get('tab') ?? '')
    ? (params.get('tab') as Tab)
    : 'ledger';
  const accountId = params.get('account') ?? '';
  const set = (next: Record<string, string>) => {
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        for (const [k, v] of Object.entries(next)) {
          if (v) n.set(k, v);
          else n.delete(k);
        }
        return n;
      },
      { replace: true },
    );
  };
  return (
    <div className="grid gap-6">
      <PageHeader title={t('nav.reports')} description={t('accounting.reportsSubtitle')} />
      <Tabs
        value={tab}
        onValueChange={(v) => {
          set({ tab: v });
        }}
      >
        <TabsList>
          <TabsTrigger value="ledger">
            <BookOpen aria-hidden /> {t('accounting.ledger')}
          </TabsTrigger>
          <TabsTrigger value="trial">
            <Scale aria-hidden /> {t('accounting.trialBalance')}
          </TabsTrigger>
          <TabsTrigger value="statements">
            <TrendingUp aria-hidden /> {t('accounting.statements')}
          </TabsTrigger>
          <TabsTrigger value="outstanding">
            <Users aria-hidden /> {t('accounting.outstanding')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="ledger">
          <LedgerTab
            accountId={accountId}
            setAccountId={(id) => {
              set({ account: id });
            }}
          />
        </TabsContent>
        <TabsContent value="trial">
          <TrialTab />
        </TabsContent>
        <TabsContent value="statements">
          <StatementsTab />
        </TabsContent>
        <TabsContent value="outstanding">
          <OutstandingTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
