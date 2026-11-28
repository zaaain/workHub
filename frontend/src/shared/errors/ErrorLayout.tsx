import { type LucideIcon } from 'lucide-react';
import { type ReactNode } from 'react';

import { cn } from '@shared/lib/cn';

interface ErrorLayoutProps {
  icon: LucideIcon;
  code?: string;
  title: string;
  body: string;
  actions?: ReactNode;
  fullScreen?: boolean;
  tone?: 'default' | 'destructive' | 'primary';
  children?: ReactNode;
}

const tones = {
  default: 'bg-muted text-muted-foreground',
  destructive: 'bg-destructive/10 text-destructive',
  primary: 'bg-primary/10 text-primary',
} as const;

export function ErrorLayout({
  icon: Icon,
  code,
  title,
  body,
  actions,
  fullScreen = false,
  tone = 'default',
  children,
}: ErrorLayoutProps) {
  return (
    <main
      className={cn(
        'flex w-full flex-col items-center justify-center px-4 py-16 text-center',
        fullScreen ? 'min-h-dvh' : 'min-h-[60dvh]',
      )}
    >
      <div className={cn('mb-6 flex size-16 items-center justify-center rounded-2xl', tones[tone])}>
        <Icon className="size-8" aria-hidden />
      </div>
      {code && (
        <p className="mb-2 text-sm font-semibold tracking-widest text-muted-foreground">{code}</p>
      )}
      <h1 className="mb-3 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mb-8 max-w-md text-muted-foreground">{body}</p>
      {actions && <div className="flex flex-col gap-2 sm:flex-row">{actions}</div>}
      {children}
    </main>
  );
}
