import { type ReactNode } from 'react';

import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle } from './ThemeToggle';

/** Split layout for login / forgot / reset. Brand panel is hidden on mobile. */
export function AuthLayout({
  title,
  subtitle,
  children,
  aside,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative flex flex-col px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              W
            </div>
            WorkHub
          </div>
          <div className="flex gap-1">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <div className="mb-8 grid gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {children}
        </main>
      </div>
      <aside className="hidden flex-col justify-end bg-primary p-12 text-primary-foreground lg:flex">
        {aside ?? (
          <blockquote className="grid max-w-md gap-4">
            <p className="text-2xl leading-snug font-medium">
              One workspace for your people, payroll, tasks and books.
            </p>
            <footer className="text-sm opacity-80">WorkHub · Company management, simplified</footer>
          </blockquote>
        )}
      </aside>
    </div>
  );
}
