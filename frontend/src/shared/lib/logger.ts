/**
 * Thin logging facade. Swap the transport for Sentry in the next phase:
 *   setLogTransport({ captureException: Sentry.captureException, ... })
 * Call sites stay unchanged.
 */
export type LogContext = Record<string, unknown>;

export interface LogTransport {
  captureException(error: unknown, context?: LogContext): void;
  captureMessage(message: string, level: 'info' | 'warn' | 'error', context?: LogContext): void;
}

const consoleTransport: LogTransport = {
  captureException(error, context) {
    console.error('[workhub]', error, context ?? '');
  },
  captureMessage(message, level, context) {
    const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.info;
    fn('[workhub]', message, context ?? '');
  },
};

let transport: LogTransport = consoleTransport;

export function setLogTransport(next: LogTransport) {
  transport = next;
}

export const logger = {
  info: (message: string, context?: LogContext) => {
    transport.captureMessage(message, 'info', context);
  },
  warn: (message: string, context?: LogContext) => {
    transport.captureMessage(message, 'warn', context);
  },
  error: (error: unknown, context?: LogContext) => {
    transport.captureException(error, context);
  },
};
