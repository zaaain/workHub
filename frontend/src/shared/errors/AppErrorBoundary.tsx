import { AlertTriangle } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

import { logger } from '@shared/lib/logger';

import { ErrorLayout } from './ErrorLayout';

interface Props {
  children: ReactNode;
}
interface State {
  error: Error | null;
}

/**
 * Last-resort boundary around the whole app. Deliberately does not depend on i18n, the router
 * or the store, since any of those could be what crashed.
 */
export class AppErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    logger.error(error, { boundary: 'app', componentStack: info.componentStack });
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <ErrorLayout
        fullScreen
        icon={AlertTriangle}
        tone="destructive"
        title="Something went wrong"
        body="An unexpected error occurred. The team has been notified. Try reloading the page."
        actions={
          <>
            <button
              type="button"
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
              onClick={() => {
                window.location.reload();
              }}
            >
              Reload
            </button>
            <a
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-md border px-4 text-sm font-medium"
            >
              Go to home
            </a>
          </>
        }
      >
        {import.meta.env.DEV && (
          <pre className="mt-8 max-w-2xl overflow-auto rounded-md bg-muted p-4 text-start text-xs">
            {error.message}
          </pre>
        )}
      </ErrorLayout>
    );
  }
}
