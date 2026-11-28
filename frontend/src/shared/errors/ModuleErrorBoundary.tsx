import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

import { logger } from '@shared/lib/logger';

interface Props {
  children: ReactNode;
  /** Name for logs, e.g. "payroll.summary-widget". */
  name: string;
  title?: string;
  retryLabel?: string;
  /** Called on Retry before re-rendering (e.g. refetch a query). */
  onRetry?: () => void;
  fallback?: (props: { error: Error; retry: () => void }) => ReactNode;
}

interface State {
  error: Error | null;
}

/** Contains a crash to a single widget/panel so the rest of the page keeps working. */
export class ModuleErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    logger.error(error, {
      boundary: 'module',
      name: this.props.name,
      componentStack: info.componentStack,
    });
  }

  retry = () => {
    this.props.onRetry?.();
    this.setState({ error: null });
  };

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback({ error, retry: this.retry });
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center"
      >
        <AlertTriangle className="size-6 text-destructive" aria-hidden />
        <p className="font-medium">{this.props.title ?? 'This section failed to load'}</p>
        <button
          type="button"
          onClick={this.retry}
          className="inline-flex h-8 items-center gap-2 rounded-md border bg-card px-3 text-xs font-medium hover:bg-accent"
        >
          <RotateCcw className="size-3.5" aria-hidden />
          {this.props.retryLabel ?? 'Retry'}
        </button>
      </div>
    );
  }
}
