import { Award, CalendarCheck, CheckCircle2, Clock, FileDown, ListChecks } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { DonutChart } from '@/components/common/charts/DonutChart';
import { NativeSelect } from '@/components/common/NativeSelect';
import { QueryError } from '@/components/common/QueryError';
import { Skeleton } from '@/components/common/Skeleton';
import { StatCard } from '@/components/common/StatCard';
import { notify } from '@/components/common/Toast';
import { useLetterhead } from '@/hooks/usePdfCompany';
import { useGetEmployeeReportQuery, useGetMyReportQuery } from '@/redux/containers/hr/hrApi';
import type { EmployeeReportDto } from '@/types/contracts';
import { addDays, addMonths, monthOf, todayISO } from '@/utils/date';
import { formatDate, formatMinutes } from '@/utils/format';

const PRESETS = ['thisMonth', 'lastMonth', 'last3Months', 'thisYear'] as const;
type Preset = (typeof PRESETS)[number];

function rangeFor(preset: Preset, today: string = todayISO()) {
  const month = monthOf(today);
  switch (preset) {
    case 'thisMonth':
      return { from: `${month}-01`, to: today };
    case 'lastMonth': {
      const last = addMonths(month, -1);
      return { from: `${last}-01`, to: addDays(`${month}-01`, -1) };
    }
    case 'last3Months':
      return { from: `${addMonths(month, -2)}-01`, to: today };
    case 'thisYear':
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}

const RATING_VARIANT = {
  outstanding: 'success',
  good: 'default',
  average: 'warning',
  needs_improvement: 'destructive',
} as const;

function ReportView({ report }: { report: EmployeeReportDto }) {
  const { t } = useTranslation();
  const letterhead = useLetterhead();
  const [busy, setBusy] = useState(false);
  const a = report.attendance;
  const k = report.tasks;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={RATING_VARIANT[report.rating]} data-testid="report-rating">
            {t(`report.ratings.${report.rating}`)}
          </Badge>
          <span className="text-sm text-muted-foreground">
            {formatDate(report.from)} – {formatDate(report.to)}
          </span>
        </div>
        <Button
          variant="outline"
          loading={busy}
          onClick={() => {
            setBusy(true);
            void import('@/utils/pdf/documents')
              .then(async (m) => m.progressReportPdf(await letterhead(), report))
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
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('report.score')}
          value={`${report.score}/100`}
          icon={Award}
          hint={t('report.scoreHint')}
        />
        <StatCard
          label={t('report.attendanceRate')}
          value={`${a.attendanceRate}%`}
          icon={CalendarCheck}
          tone="success"
          hint={t('report.workingDays', { count: a.workingDays })}
        />
        <StatCard
          label={t('report.punctuality')}
          value={`${a.punctuality}%`}
          icon={Clock}
          tone="warning"
          hint={t('report.avgDay', { time: formatMinutes(a.averageMinutes) })}
        />
        <StatCard
          label={t('report.tasksDone')}
          value={`${k.completed}/${k.assigned}`}
          icon={ListChecks}
          tone="primary"
          hint={t('report.onTime', { rate: k.onTimeRate })}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('report.attendanceBreakdown')}</CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart
              title={t('report.attendanceBreakdown')}
              formatValue={(v) => t('report.days', { count: v })}
              centerLabel={`${a.attendanceRate}%`}
              data={[
                { label: t('status.present'), value: a.present },
                { label: t('status.late'), value: a.late },
                { label: t('status.leave'), value: a.leave },
                { label: t('status.absent'), value: a.absent },
              ]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="size-4" aria-hidden /> {t('report.tasks')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              {(
                [
                  [t('report.assigned'), k.assigned],
                  [t('report.completed'), k.completed],
                  [t('report.overdue'), k.overdue],
                  [t('report.onTimeRate'), `${k.onTimeRate}%`],
                  [t('report.points'), k.points],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b pb-2 last:border-0">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/** Progress report for an employee (HR, `userId`) or for the signed-in user. */
export function ReportPanel({ userId }: { userId?: string }) {
  const { t } = useTranslation();
  const [preset, setPreset] = useState<Preset>('thisMonth');
  const range = rangeFor(preset);
  const theirs = useGetEmployeeReportQuery({ id: userId ?? '', ...range }, { skip: !userId });
  const mine = useGetMyReportQuery(range, { skip: Boolean(userId) });
  const { data, isFetching, isError, error, refetch } = userId ? theirs : mine;
  return (
    <div className="grid gap-4">
      <div className="max-w-xs">
        <NativeSelect
          aria-label={t('report.period')}
          value={preset}
          onChange={(e) => {
            setPreset(e.target.value as Preset);
          }}
        >
          {PRESETS.map((p) => (
            <option key={p} value={p}>
              {t(`report.presets.${p}`)}
            </option>
          ))}
        </NativeSelect>
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : !data || isFetching ? (
        <Skeleton className="h-72" />
      ) : (
        <ReportView report={data} />
      )}
    </div>
  );
}
