import { LogIn, LogOut, TimerReset } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/common/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { Skeleton } from '@/components/common/Skeleton';
import { StatusBadge } from '@/components/common/StatusBadge';
import { notify } from '@/components/common/Toast';
import {
  useCheckInMutation,
  useCheckOutMutation,
} from '@/redux/containers/attendance/attendanceApi';
import type { AttendanceRecordDto } from '@/types/contracts';
import { todayISO } from '@/utils/date';
import { formatDate, formatMinutes, formatTime } from '@/utils/format';

/** Today's attendance with the Check in / Check out button. */
export function CheckInCard({
  today,
  loading,
}: {
  today: AttendanceRecordDto | null | undefined;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const [checkIn, { isLoading: checkingIn }] = useCheckInMutation();
  const [checkOut, { isLoading: checkingOut }] = useCheckOutMutation();

  const run = async (action: 'in' | 'out') => {
    try {
      const record = await (action === 'in' ? checkIn() : checkOut()).unwrap();
      notify.success(
        t(action === 'in' ? 'attendance.checkedIn' : 'attendance.checkedOut', {
          time: formatTime(action === 'in' ? record.checkIn : record.checkOut),
        }),
      );
    } catch (e) {
      notify.apiError(e);
    }
  };

  const done = Boolean(today?.checkOut);

  return (
    <Card data-testid="check-in-card">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="grid gap-1">
          <CardTitle>{t('attendance.today')}</CardTitle>
          <CardDescription>{formatDate(todayISO())}</CardDescription>
        </div>
        {today && <StatusBadge status={today.status} />}
      </CardHeader>
      <CardContent className="grid gap-4">
        {loading ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <>
            <p className="text-sm text-muted-foreground" data-testid="check-in-status">
              {!today?.checkIn
                ? t('attendance.notCheckedIn')
                : done
                  ? t('attendance.doneToday', {
                      from: formatTime(today.checkIn),
                      to: formatTime(today.checkOut),
                      worked: formatMinutes(today.minutesWorked),
                    })
                  : t('attendance.checkedInSince', { time: formatTime(today.checkIn) })}
            </p>
            {!today?.checkIn ? (
              <Button size="lg" loading={checkingIn} onClick={() => void run('in')}>
                <LogIn aria-hidden /> {t('attendance.checkIn')}
              </Button>
            ) : !done ? (
              <Button
                size="lg"
                variant="outline"
                loading={checkingOut}
                onClick={() => void run('out')}
              >
                <LogOut aria-hidden /> {t('attendance.checkOut')}
              </Button>
            ) : (
              <p className="flex items-center gap-2 text-sm font-medium text-success">
                <TimerReset className="size-4" aria-hidden /> {t('attendance.seeYouTomorrow')}
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
