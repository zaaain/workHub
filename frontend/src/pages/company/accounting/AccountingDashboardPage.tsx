import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Landmark,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { DonutChart } from '@/components/common/charts/DonutChart';
import { GroupedBarChart } from '@/components/common/charts/GroupedBarChart';
import { LineChart } from '@/components/common/charts/LineChart';
import { compactNumber } from '@/components/common/charts/scale';
import { PageHeader } from '@/components/common/PageHeader';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { StatCard } from '@/components/common/StatCard';
import { useGetAccountingDashboardQuery } from '@/redux/containers/accounting/accountingApi';
import type { StatementLineDto } from '@/types/contracts';
import { formatDayShort, formatMoney, formatPeriod } from '@/utils/format';

function PositionTable({ title, lines }: { title: string; lines: readonly StatementLineDto[] }) {
  const { t } = useTranslation();
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{title}</caption>
      <thead>
        <tr className="border-b text-xs text-muted-foreground uppercase">
          <th scope="col" className="py-2 text-start font-medium">
            {title}
          </th>
          <th scope="col" className="py-2 text-end font-medium">
            {t('accounting.balance')}
          </th>
        </tr>
      </thead>
      <tbody>
        {lines.map((l) => (
          <tr key={l.accountId} className="border-b last:border-0">
            <td className="py-1.5">{l.name}</td>
            <td className="py-1.5 text-end tabular-nums" dir="ltr">
              {formatMoney(l.amount)}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="font-semibold">
          <td className="pt-2">{t('common.total')}</td>
          <td className="pt-2 text-end tabular-nums" dir="ltr">
            {formatMoney(total)}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

export default function AccountingDashboardPage() {
  const { t } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useGetAccountingDashboardQuery();
  if (isError) return <QueryError error={error} onRetry={() => void refetch()} />;
  const money = (v: number) => formatMoney(v);
  return (
    <div className="grid gap-6">
      <PageHeader title={t('nav.accounting')} description={t('accounting.dashboardSubtitle')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          loading={isLoading}
          label={t('accounting.debtors')}
          value={data ? money(data.debtors) : ''}
          icon={ArrowDownLeft}
          hint={t('accounting.debtorsHint')}
        />
        <StatCard
          loading={isLoading}
          label={t('accounting.creditors')}
          value={data ? money(data.creditors) : ''}
          icon={ArrowUpRight}
          tone="warning"
          hint={t('accounting.creditorsHint')}
        />
        <StatCard
          loading={isLoading}
          label={t('accounting.cashInHand')}
          value={data ? money(data.cashInHand) : ''}
          icon={Banknote}
          tone="success"
        />
        <StatCard
          loading={isLoading}
          label={t('accounting.cashAtBank')}
          value={data ? money(data.cashAtBank) : ''}
          icon={Landmark}
          tone="success"
        />
        <StatCard
          loading={isLoading}
          label={t('accounting.incomeMonth')}
          value={data ? money(data.income) : ''}
          icon={TrendingUp}
        />
        <StatCard
          loading={isLoading}
          label={t('accounting.expensesMonth')}
          value={data ? money(data.expenses) : ''}
          icon={TrendingDown}
          tone="destructive"
        />
        <StatCard
          loading={isLoading}
          label={t('accounting.profitMonth')}
          value={data ? money(data.income - data.expenses) : ''}
          icon={data && data.income - data.expenses < 0 ? TrendingDown : TrendingUp}
          tone={data && data.income - data.expenses < 0 ? 'destructive' : 'success'}
          className="sm:col-span-2"
        />
      </div>
      {isLoading || !data ? (
        <Skeleton className="h-80" />
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t('accounting.cashFlow')}</CardTitle>
                <CardDescription>{t('accounting.cashFlowHint')}</CardDescription>
              </CardHeader>
              <CardContent>
                <LineChart
                  title={t('accounting.cashFlow')}
                  data={data.cashFlow.map((p) => ({
                    label: formatDayShort(p.date),
                    value: p.balance,
                  }))}
                  formatValue={money}
                  formatTick={compactNumber}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t('accounting.incomeVsExpense')}</CardTitle>
                <CardDescription>{t('accounting.last12')}</CardDescription>
              </CardHeader>
              <CardContent>
                <GroupedBarChart
                  title={t('accounting.incomeVsExpense')}
                  series={[t('accounting.income'), t('accounting.expense')]}
                  data={data.incomeExpense.map((m) => ({
                    label: formatPeriod(m.period).split(' ')[0] ?? m.period,
                    values: [m.income, m.expense],
                  }))}
                  formatValue={money}
                  formatTick={compactNumber}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t('accounting.netProfit')}</CardTitle>
                <CardDescription>{t('accounting.netProfitHint')}</CardDescription>
              </CardHeader>
              <CardContent>
                <GroupedBarChart
                  title={t('accounting.netProfit')}
                  series={[t('accounting.netProfit')]}
                  data={data.incomeExpense.map((m) => ({
                    label: formatPeriod(m.period).split(' ')[0] ?? m.period,
                    values: [m.income - m.expense],
                  }))}
                  formatValue={money}
                  formatTick={compactNumber}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t('accounting.expenseSummary')}</CardTitle>
                <CardDescription>{t('accounting.thisYear')}</CardDescription>
              </CardHeader>
              <CardContent>
                <DonutChart
                  title={t('accounting.expenseSummary')}
                  data={data.expenseBreakdown.map((e) => ({ label: e.name, value: e.amount }))}
                  formatValue={money}
                  centerLabel={compactNumber(
                    data.expenseBreakdown.reduce((s, e) => s + e.amount, 0),
                  )}
                  otherLabel={t('accounting.other')}
                />
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>{t('accounting.position')}</CardTitle>
              <CardDescription>{t('accounting.positionHint')}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 lg:grid-cols-3 lg:items-start">
              <PositionTable title={t('accounting.types.asset')} lines={data.position.assets} />
              <PositionTable
                title={t('accounting.types.liability')}
                lines={data.position.liabilities}
              />
              <PositionTable title={t('accounting.types.equity')} lines={data.position.equity} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
