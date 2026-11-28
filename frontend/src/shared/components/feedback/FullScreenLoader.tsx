import { Spinner } from '@shared/ui/spinner';

/** Shown while the session is being restored (auth status === 'checking'). No i18n dependency on purpose. */
export function FullScreenLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background"
      data-testid="full-screen-loader"
    >
      <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
        W
      </div>
      <Spinner label={label} />
    </div>
  );
}
