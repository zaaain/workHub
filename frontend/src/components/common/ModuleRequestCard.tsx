import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { ModuleRequestDto } from '@/types/contracts';
import { formatDate, formatMoney } from '@/utils/format';

import { Badge } from './Badge';
import { Card, CardContent } from './Card';
import { StatusBadge } from './StatusBadge';

/** One module/plan change request (Super Admin inbox and the company's own history). */
export function ModuleRequestCard({
  request,
  title,
  actions,
}: {
  request: ModuleRequestDto;
  /** Heading (e.g. a link to the company). Defaults to the plan name. */
  title?: ReactNode;
  actions?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Card data-testid={`request-${request.id}`}>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="grid gap-0.5">
            <span className="font-semibold">{title ?? t(`catalog.plans.${request.plan}`)}</span>
            <span className="text-xs text-muted-foreground">
              {t('catalog.requestedBy', {
                name: request.requestedBy,
                date: formatDate(request.createdAt.slice(0, 10)),
              })}
            </span>
          </div>
          <StatusBadge status={request.status} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="default">{t(`catalog.plans.${request.plan}`)}</Badge>
          {request.modules.map((m) => (
            <Badge key={m} variant="secondary">
              {t(`nav.${m}`)}
            </Badge>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>
            {t('catalog.newFee')}{' '}
            <strong className="tabular-nums" dir="ltr">
              {formatMoney(request.monthlyFee)}
            </strong>
          </span>
          {actions}
        </div>
        {request.note && <p className="rounded-md bg-muted p-2 text-sm">“{request.note}”</p>}
        {request.decisionNote && (
          <p className="text-sm text-muted-foreground">
            {t('catalog.decisionNote')}: {request.decisionNote}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
